import { LatencyOptimisedTranslator, TranslatorBacking } from '@mkljczk/bergamot-translator';
import type { SerializedTranslationModel } from '../types/translation';

/**
 * Languages covered by Mozilla Bergamot offline models available in the
 * registry below. Any pair among them (directly or through English) can be
 * translated without an internet connection.
 */
export const OFFLINE_LANGUAGES = [
  'en',
  'fr',
  'it',
  'pt',
  'ru',
  'cs',
  'de',
  'es',
  'et',
  'bg',
  'uk',
] as const;

export function canTranslateOffline(from: string, to: string): boolean {
  if (!from || !to || from === to) return false;
  return (
    (OFFLINE_LANGUAGES as readonly string[]).includes(from) &&
    (OFFLINE_LANGUAGES as readonly string[]).includes(to)
  );
}

/**
 * Offline model chain for a language pair. Bergamot only has direct models
 * between English and each other language, so pairs like German → French go
 * through English in two steps.
 */
export function offlineRoute(from: string, to: string): Array<{ from: string; to: string }> {
  if (!canTranslateOffline(from, to)) return [];
  if (from === 'en' || to === 'en') return [{ from, to }];
  return [
    { from, to: 'en' },
    { from: 'en', to },
  ];
}

// Bergamot's model registry (S3-style: each file entry is an absolute URL).
const REGISTRY_URL = 'https://bergamot.s3.amazonaws.com/models/index.json';
const MAX_INIT_ATTEMPTS = 3;
const MAX_CONSECUTIVE_TRANSLATE_FAILURES = 3;
const INIT_RETRY_BASE_DELAY_MS = 500;
const MAX_CHUNK_LENGTH = 1600;

export type DownloadProgressCallback = (current: number, total: number) => void;

/**
 * Resolves the translator worker script relative to wherever the app is
 * served from (works for both the dev server over http:// and the packaged
 * app over file://).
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
 * Builds a Google Translate web URL as a manual fallback when translation
 * fails. `sl` is the detected source language (or `auto`).
 */
export function buildGoogleTranslateUrl(text: string, source = 'auto', target = 'en'): string {
  const params = new URLSearchParams({ sl: source, tl: target, text });
  return `https://translate.google.com/?${params.toString()}`;
}

/**
 * Splits text into chunks below the online endpoint's request limit,
 * preferring sentence boundaries. Used only for the online fallback.
 */
export function splitForTranslation(text: string, maxLength = MAX_CHUNK_LENGTH): string[] {
  if (text.length <= maxLength) return [text];

  const sentences = text.split(/(?<=[.!?。！？])\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    if (sentence.length > maxLength) {
      if (current) {
        chunks.push(current);
        current = '';
      }
      for (let index = 0; index < sentence.length; index += maxLength) {
        chunks.push(sentence.slice(index, index + maxLength));
      }
      continue;
    }
    if (current && current.length + 1 + sentence.length > maxLength) {
      chunks.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

const ONLINE_TRANSLATE_ATTEMPTS = 3;
const ONLINE_RETRY_BASE_DELAY_MS = 350;

async function requestOnlineChunkOnce(chunk: string, target: string, source: string): Promise<string> {
  if (typeof window !== 'undefined' && window.electronAPI?.translateOnline) {
    return window.electronAPI.translateOnline(chunk, target, source);
  }

  const url =
    'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' +
    encodeURIComponent(source) +
    '&dt=t&tl=' +
    encodeURIComponent(target);
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ q: chunk }).toString(),
  });
  if (!response.ok) {
    throw new Error(`Online translation failed with HTTP ${response.status}`);
  }
  const data = (await response.json()) as [Array<[string]>];
  return data[0].map((segment) => segment[0]).join('');
}

async function requestOnlineChunk(chunk: string, target: string, source: string): Promise<string> {
  // The Electron main process already queues and retries requests, so the
  // renderer only retries when it talks to the endpoint directly (browser).
  const viaDesktop = typeof window !== 'undefined' && Boolean(window.electronAPI?.translateOnline);
  const attempts = viaDesktop ? 1 : ONLINE_TRANSLATE_ATTEMPTS;
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await requestOnlineChunkOnce(chunk, target, source);
    } catch (error) {
      lastError = error;
      if (attempt < attempts) {
        await delay(ONLINE_RETRY_BASE_DELAY_MS * 2 ** (attempt - 1));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Online translation failed');
}

/**
 * Online translation into `target`, using the Electron main process when
 * available (no CORS limits) and direct fetch otherwise. Long abstracts are
 * split into chunks and each paragraph is preserved. The detected source
 * language is sent when known, which avoids wrong auto-detection on short
 * titles and single keywords.
 */
export async function translateOnline(
  text: string,
  target: string,
  sourceLanguage?: string | null,
): Promise<string> {
  const source = sourceLanguage && /^[a-z]{2}$/.test(sourceLanguage) ? sourceLanguage : 'auto';
  const paragraphs = text.split(/\n\s*\n/);
  const translatedParagraphs: string[] = [];

  for (const paragraph of paragraphs) {
    const chunks = splitForTranslation(paragraph);
    const parts: string[] = [];
    for (const chunk of chunks) {
      if (!chunk.trim()) {
        parts.push(chunk);
        continue;
      }
      parts.push(await requestOnlineChunk(chunk, target, source));
    }
    translatedParagraphs.push(parts.join(' '));
  }

  return translatedParagraphs.join('\n\n');
}

/**
 * TranslatorBacking subclass that persists downloaded model files to
 * Electron's userData directory via IPC, so each model downloads once per
 * machine instead of once per launch. Falls back to the base class behavior
 * when the Electron cache bridge is not available.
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
      cache.write(key, result).catch(() => undefined);
    }

    return result;
  }
}

interface PairEntry {
  translator: LatencyOptimisedTranslator | null;
  ready: boolean;
  initPromise: Promise<void> | null;
  /** Serializes calls: the engine supersedes a pending call with the next one. */
  queue: Promise<void>;
}

/**
 * Wraps Bergamot's LatencyOptimisedTranslator for one model pair at a time:
 * retry with backoff on init, a fallback signal after repeated failures, an
 * in-memory text cache, and the on-disk model cache.
 */
export class BergamotTranslatorService {
  private entries = new Map<string, PairEntry>();
  private consecutiveFailures = 0;
  private fallbackSuggested = false;
  private textCache = new Map<string, string>();

  private entryFor(from: string, to: string): PairEntry {
    const key = `${from}-${to}`;
    let entry = this.entries.get(key);
    if (!entry) {
      entry = { translator: null, ready: false, initPromise: null, queue: Promise.resolve() };
      this.entries.set(key, entry);
    }
    return entry;
  }

  /** Whether the given pair has finished initialization. */
  isReady(from: string, to: string): boolean {
    return this.entries.get(`${from}-${to}`)?.ready ?? false;
  }

  /**
   * True after init for a pair exhausted its retries, or after
   * MAX_CONSECUTIVE_TRANSLATE_FAILURES translate() calls fail in a row.
   */
  shouldUseFallback(): boolean {
    return this.fallbackSuggested;
  }

  /**
   * Downloads/loads the model for `from` → `to` and confirms the full
   * WASM + worker pipeline works. Concurrent calls for the same pair share
   * one attempt; a failed sequence can be retried by calling init again.
   */
  async init(from: string, to: string, onProgress?: DownloadProgressCallback): Promise<void> {
    const entry = this.entryFor(from, to);
    if (entry.ready) return;
    if (entry.initPromise) return entry.initPromise;

    entry.initPromise = this.initWithRetry(from, to, entry, onProgress);
    try {
      await entry.initPromise;
    } finally {
      entry.initPromise = null;
    }
  }

  private async initWithRetry(
    from: string,
    to: string,
    entry: PairEntry,
    onProgress?: DownloadProgressCallback,
  ): Promise<void> {
    let lastError: unknown;

    for (let attempt = 1; attempt <= MAX_INIT_ATTEMPTS; attempt++) {
      try {
        const backing = new ElectronCachingBacking({
          registryUrl: REGISTRY_URL,
          workerUrl: resolveWorkerUrl(),
        });
        const translator = new LatencyOptimisedTranslator(
          { from, to },
          { onDownloadProgress: onProgress },
          backing,
        );

        // Constructing the translator loads the model lazily; force the full
        // pipeline with a throwaway string before reporting ready.
        await translator.translate({ from, to, text: 'test', html: false });

        entry.translator = translator;
        entry.ready = true;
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
    throw lastError instanceof Error ? lastError : new Error('Could not initialize the offline translator.');
  }

  /**
   * Translates `text` from `from` to `to` using the offline model. Results
   * are cached in memory by pair and exact source text.
   */
  async translate(text: string, from: string, to: string): Promise<string> {
    const entry = this.entries.get(`${from}-${to}`);
    if (!entry?.ready || !entry.translator) {
      throw new Error('Translator is not initialized — call init() first.');
    }

    const cacheKey = `${from}>${to}|${text}`;
    const cached = this.textCache.get(cacheKey);
    if (cached !== undefined) {
      return cached;
    }

    // LatencyOptimisedTranslator keeps a single pending request and rejects
    // it with SupersededError when another call arrives. Run one call at a
    // time per pair so parallel fields (title, abstract, keywords) do not
    // cancel each other.
    const run = entry.queue.then(async () => {
      const queuedCache = this.textCache.get(cacheKey);
      if (queuedCache !== undefined) return queuedCache;

      try {
        const response = await entry.translator!.translate({ from, to, text, html: false });
        this.consecutiveFailures = 0;
        this.textCache.set(cacheKey, response.target.text);
        return response.target.text;
      } catch (err) {
        this.consecutiveFailures += 1;
        if (this.consecutiveFailures >= MAX_CONSECUTIVE_TRANSLATE_FAILURES) {
          this.fallbackSuggested = true;
        }
        throw err;
      }
    });
    entry.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  /** Test-only reset of internal state between test cases. */
  resetForTesting(): void {
    for (const entry of this.entries.values()) {
      entry.translator?.delete();
    }
    this.entries.clear();
    this.consecutiveFailures = 0;
    this.fallbackSuggested = false;
    this.textCache.clear();
  }
}

export const translatorService = new BergamotTranslatorService();
