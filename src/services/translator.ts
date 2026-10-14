import { LatencyOptimisedTranslator, TranslatorBacking } from '@mkljczk/bergamot-translator';
import type { SerializedTranslationModel } from '../types/translation';

const SOURCE_LANG = 'en';
const TARGET_LANG = 'pt';
// Bergamot's model registry. Confirmed live and serving an EN→PT entry
// (~17-22MB across model/lex/vocab files). Explicitly pinned (rather
// than relying on the package's own default pointing at this same URL)
// so a future package update changing the default can't silently break
// this. IMPORTANT: this must stay an S3-style registry where each file
// entry's "name" is a full absolute URL — the library's fetch() uses
// `file.name` directly as the request URL with no base-path joining.
// Mozilla's newer GCS-hosted registry (storage.googleapis.com/...)
// stores bare filenames instead (e.g. "model.enpt...bin"), which this
// library version can't resolve — confirmed via a live Electron test
// where that produced `net::ERR_FILE_NOT_FOUND` (resolved as a
// file://-relative path, since there's no http(s) base to join with).
const REGISTRY_URL = 'https://bergamot.s3.amazonaws.com/models/index.json';
const MAX_INIT_ATTEMPTS = 3;
const MAX_CONSECUTIVE_TRANSLATE_FAILURES = 3;
const INIT_RETRY_BASE_DELAY_MS = 500;

export type DownloadProgressCallback = (current: number, total: number) => void;

/**
 * Resolves the translator Worker script relative to wherever the app is
 * actually being served from (works identically for the Vite dev server
 * over http:// and the packaged app loaded over file://, unlike a
 * bundler-relative import.meta.url which the library's own default
 * can't resolve reliably since it isn't a static string literal Vite
 * can detect as a worker asset). Falls back to a plain relative path
 * when `window` doesn't exist (unit tests run in a Node environment;
 * the real library is always mocked away there, so this value is never
 * actually used to load anything).
 */
function resolveWorkerUrl(): string {
  if (typeof window === 'undefined') {
    return 'bergamot-worker/translator-worker.js';
  }
  return new URL('bergamot-worker/translator-worker.js', window.location.href).href;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Builds a Google Translate web URL as the documented offline-translator
 * fallback (Fase M4d). Note: Google's `text` query param has a practical
 * length limit — very long abstracts may be silently truncated by
 * Google's own page, which is an accepted limitation of this fallback
 * (it only ever activates after the offline path has already failed
 * repeatedly).
 */
export function buildGoogleTranslateUrl(text: string): string {
  const params = new URLSearchParams({ sl: SOURCE_LANG, tl: TARGET_LANG, text });
  return `https://translate.google.com/?${params.toString()}`;
}

/**
 * TranslatorBacking subclass that persists downloaded model files to
 * Electron's userData directory via IPC (see electron/main.ts), so the
 * ~17-22MB EN→PT model is only ever downloaded once per machine rather
 * than once per launch. Transparently falls back to the base class's
 * default (re-download every launch, kept only in memory) when
 * `electronAPI.translationModelCache` isn't available — e.g. the web
 * dev-mode fallback that doesn't go through Electron's preload bridge.
 */
export class ElectronCachingBacking extends TranslatorBacking {
  async loadTranslationModel(
    model: { from: string; to: string },
    options?: { signal?: AbortSignal },
  ): Promise<SerializedTranslationModel> {
    const key = `${model.from}-${model.to}`;
    const cache = window.electronAPI?.translationModelCache;

    if (cache) {
      const cached = await cache.read(key).catch(() => null);
      if (cached) return cached;
    }

    const result = (await super.loadTranslationModel(model, options)) as SerializedTranslationModel;

    if (cache) {
      // Best-effort: a failed write just means re-downloading next launch,
      // not a broken translation this session.
      cache.write(key, result).catch(() => undefined);
    }

    return result;
  }
}

/**
 * Wraps @mkljczk/bergamot-translator's LatencyOptimisedTranslator with:
 * - retry-with-backoff on init (covers model download + worker/WASM startup)
 * - a `shouldUseFallback()` signal so the UI can offer the Google
 *   Translate external fallback after repeated failures (init exhausts
 *   its retries, or MAX_CONSECUTIVE_TRANSLATE_FAILURES translate() calls
 *   fail in a row)
 * - an in-memory cache keyed by exact source text, so re-translating
 *   the same string (e.g. re-opening an already-translated article)
 *   never re-invokes the worker
 * - the Electron-backed on-disk *model* cache (see ElectronCachingBacking)
 *
 * Deliberately does not know about Article objects or ids — associating
 * a translation with a particular article/field is the caller's job
 * (see useArticleStore's translationCache), this only transforms text.
 */
export class BergamotTranslatorService {
  private translator: LatencyOptimisedTranslator | null = null;
  private ready = false;
  private initPromise: Promise<void> | null = null;
  private consecutiveFailures = 0;
  private fallbackSuggested = false;
  private textCache = new Map<string, string>();

  /** Whether {@link init} has completed successfully — {@link translate} throws until then. */
  isReady(): boolean {
    return this.ready;
  }

  /**
   * True once init() has exhausted its retries, or after
   * {@link MAX_CONSECUTIVE_TRANSLATE_FAILURES} translate() calls fail in
   * a row. Callers should offer {@link buildGoogleTranslateUrl} as a
   * manual escape hatch when this is true.
   */
  shouldUseFallback(): boolean {
    return this.fallbackSuggested;
  }

  /**
   * Downloads/loads the EN→PT model and confirms the full WASM+Worker
   * pipeline actually works (not just that the translator object was
   * constructed). Safe to call multiple times — a concurrent call
   * while one is already in flight awaits the same attempt rather than
   * starting a second one.
   *
   * @param onProgress - Called with (bytesLoaded, bytesTotal) while the
   *   model downloads. Not called at all on a cache hit (model already
   *   on disk — see {@link ElectronCachingBacking}).
   * @throws After {@link MAX_INIT_ATTEMPTS} failed attempts (with
   *   exponential backoff between them) — check {@link shouldUseFallback}
   *   after a catch to see if the caller should offer the external
   *   fallback.
   */
  async init(onProgress?: DownloadProgressCallback): Promise<void> {
    if (this.ready) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = this.initWithRetry(onProgress);
    try {
      await this.initPromise;
    } finally {
      // Always clear, success or failure, so a later call (e.g. the user
      // clicking "Tentar novamente") starts a fresh attempt sequence
      // instead of being stuck replaying an already-settled promise.
      this.initPromise = null;
    }
  }

  private async initWithRetry(onProgress?: DownloadProgressCallback): Promise<void> {
    let lastError: unknown;

    for (let attempt = 1; attempt <= MAX_INIT_ATTEMPTS; attempt++) {
      try {
        const backing = new ElectronCachingBacking({
          registryUrl: REGISTRY_URL,
          workerUrl: resolveWorkerUrl(),
        });
        const translator = new LatencyOptimisedTranslator(
          { from: SOURCE_LANG, to: TARGET_LANG },
          { onDownloadProgress: onProgress },
          backing,
        );

        // Constructing the translator doesn't itself trigger a download —
        // model + worker/WASM loading happens lazily on first translate().
        // Force it here with a throwaway string so init() actually
        // confirms the whole pipeline (download, WASM init, worker)
        // works before reporting ready, matching the spec's "init():
        // baixa/carrega modelo".
        await translator.translate({ from: SOURCE_LANG, to: TARGET_LANG, text: 'test', html: false });

        this.translator = translator;
        this.ready = true;
        this.fallbackSuggested = false;
        return;
      } catch (err) {
        lastError = err;
        if (attempt < MAX_INIT_ATTEMPTS) {
          await delay(INIT_RETRY_BASE_DELAY_MS * 2 ** (attempt - 1));
        }
      }
    }

    this.fallbackSuggested = true;
    throw lastError instanceof Error ? lastError : new Error('Falha ao inicializar o tradutor offline.');
  }

  /**
   * Translates `text` from English to Portuguese.
   *
   * @param text - Source text (title or abstract). Translating the same
   *   exact string again is served from an in-memory cache, not
   *   re-sent to the worker.
   * @returns The translated text.
   * @throws If {@link init} hasn't completed successfully yet, or if
   *   the underlying translation call fails (check
   *   {@link shouldUseFallback} afterward — this increments a
   *   consecutive-failure counter that can trip it).
   */
  async translate(text: string): Promise<string> {
    if (!this.ready || !this.translator) {
      throw new Error('Tradutor ainda não inicializado — chame init() primeiro.');
    }

    const cached = this.textCache.get(text);
    if (cached !== undefined) {
      return cached;
    }

    try {
      const response = await this.translator.translate({
        from: SOURCE_LANG,
        to: TARGET_LANG,
        text,
        html: false,
      });
      this.consecutiveFailures = 0;
      this.textCache.set(text, response.target.text);
      return response.target.text;
    } catch (err) {
      this.consecutiveFailures += 1;
      if (this.consecutiveFailures >= MAX_CONSECUTIVE_TRANSLATE_FAILURES) {
        this.fallbackSuggested = true;
      }
      throw err;
    }
  }

  /** Test-only reset of internal state between test cases. */
  resetForTesting(): void {
    this.translator?.delete();
    this.translator = null;
    this.ready = false;
    this.initPromise = null;
    this.consecutiveFailures = 0;
    this.fallbackSuggested = false;
    this.textCache.clear();
  }
}

export const translatorService = new BergamotTranslatorService();
