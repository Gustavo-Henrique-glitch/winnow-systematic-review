// Online translation used when the offline engine has no model for the pair.
// Requests are queued one at a time with a small gap, retried with backoff on
// rate-limit/server errors, and fall back to MyMemory when Google keeps
// failing. This prevents bursts (title + abstract + keywords) from being
// throttled with HTTP 429.

const LANGUAGE_PATTERN = /^[a-z]{2}$/;
const MAX_ATTEMPTS = 4;
const MIN_INTERVAL_MS = 150;
const RETRY_BASE_DELAY_MS = 500;
const MYMEMORY_MAX_CHARS = 450;

class OnlineTranslationError extends Error {
  status?: number;
  retryAfterMs?: number;

  constructor(message: string, status?: number, retryAfterMs?: number) {
    super(message);
    this.name = 'OnlineTranslationError';
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let requestChain: Promise<void> = Promise.resolve();
let lastRequestAt = 0;

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = requestChain.then(async () => {
    const elapsed = Date.now() - lastRequestAt;
    if (elapsed < MIN_INTERVAL_MS) {
      await wait(MIN_INTERVAL_MS - elapsed);
    }
    lastRequestAt = Date.now();
    return task();
  });
  requestChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function requestGoogleTranslation(
  text: string,
  source: string,
  target: string,
): Promise<string> {
  const url =
    'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' +
    encodeURIComponent(source) +
    '&dt=t&tl=' +
    encodeURIComponent(target);

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ q: text }).toString(),
    signal: AbortSignal.timeout(30_000),
  }).catch((error: unknown) => {
    throw new OnlineTranslationError(error instanceof Error ? error.message : 'Network error');
  });

  if (!response.ok) {
    const retryAfterSeconds = Number(response.headers.get('retry-after'));
    throw new OnlineTranslationError(
      `Online translation failed with HTTP ${response.status}`,
      response.status,
      Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
        ? Math.min(retryAfterSeconds * 1000, 10_000)
        : undefined,
    );
  }

  const data = (await response.json()) as unknown;
  const segments = Array.isArray(data) && Array.isArray(data[0]) ? (data[0] as unknown[]) : [];
  const translated = segments
    .map((segment) => (Array.isArray(segment) && typeof segment[0] === 'string' ? segment[0] : ''))
    .join('');
  if (!translated.trim()) {
    throw new OnlineTranslationError('Online translation returned no text');
  }
  return translated;
}

async function requestGoogleWithRetry(
  text: string,
  source: string,
  target: string,
): Promise<string> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      return await requestGoogleTranslation(text, source, target);
    } catch (error) {
      lastError = error;
      const status = error instanceof OnlineTranslationError ? error.status : undefined;
      const retryable = status === undefined || status === 408 || status === 429 || status >= 500;
      if (!retryable || attempt === MAX_ATTEMPTS) break;
      const retryAfterMs =
        error instanceof OnlineTranslationError ? error.retryAfterMs : undefined;
      const backoff = retryAfterMs ?? RETRY_BASE_DELAY_MS * 2 ** (attempt - 1);
      await wait(backoff + Math.floor(Math.random() * 200));
    }
  }
  throw lastError instanceof Error ? lastError : new OnlineTranslationError('Online translation failed');
}

function splitMyMemoryChunks(text: string): string[] {
  if (text.length <= MYMEMORY_MAX_CHARS) return [text];

  const chunks: string[] = [];
  let current = '';
  for (const word of text.split(/\s+/)) {
    if (word.length > MYMEMORY_MAX_CHARS) {
      if (current) {
        chunks.push(current);
        current = '';
      }
      for (let index = 0; index < word.length; index += MYMEMORY_MAX_CHARS) {
        chunks.push(word.slice(index, index + MYMEMORY_MAX_CHARS));
      }
      continue;
    }
    if (current && current.length + 1 + word.length > MYMEMORY_MAX_CHARS) {
      chunks.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

async function requestMyMemoryTranslation(
  text: string,
  source: string,
  target: string,
): Promise<string> {
  const parts: string[] = [];
  for (const chunk of splitMyMemoryChunks(text)) {
    if (!chunk.trim()) {
      parts.push(chunk);
      continue;
    }
    const url =
      'https://api.mymemory.translated.net/get?q=' +
      encodeURIComponent(chunk) +
      '&langpair=' +
      encodeURIComponent(`${source}|${target}`);
    const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) {
      throw new Error(`Fallback translation failed with HTTP ${response.status}`);
    }
    const data = (await response.json()) as {
      responseData?: { translatedText?: unknown };
    };
    const translated = data?.responseData?.translatedText;
    if (
      typeof translated !== 'string' ||
      !translated.trim() ||
      /MYMEMORY WARNING/i.test(translated)
    ) {
      throw new Error('Fallback translation returned no text');
    }
    parts.push(translated);
  }
  return parts.join(' ');
}

async function translateWithFallback(
  text: string,
  source: string,
  target: string,
): Promise<string> {
  if (source === target) return text;
  try {
    return await requestGoogleWithRetry(text, source, target);
  } catch (error) {
    // MyMemory needs a concrete source language, so it cannot be used when
    // the source was not detected.
    if (source === 'auto') throw error;
    try {
      return await requestMyMemoryTranslation(text, source, target);
    } catch {
      throw error;
    }
  }
}

/**
 * Translates `text` into `target` (ISO 639-1). `source` is the detected
 * language code, or omitted for automatic detection. Calls are queued so
 * parallel fields never burst the public endpoint.
 */
export async function translateOnlineText(
  text: string,
  target: string,
  source?: string,
): Promise<string> {
  if (typeof text !== 'string' || text.trim() === '') return '';
  if (!LANGUAGE_PATTERN.test(target)) {
    throw new Error('Unsupported target language');
  }
  const sourceLanguage =
    typeof source === 'string' && LANGUAGE_PATTERN.test(source) ? source : 'auto';
  return enqueue(() => translateWithFallback(text, sourceLanguage, target));
}
