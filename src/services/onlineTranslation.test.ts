import { describe, it, expect, vi, afterEach } from 'vitest';

async function loadModule() {
  vi.resetModules();
  return import('../../electron/onlineTranslation');
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function googleBody(text: string) {
  return [[[`pt:${text}`, text, null, null, 10]], null, 'en'];
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('translateOnlineText', () => {
  it('returns an empty string for blank input and rejects invalid targets', async () => {
    const { translateOnlineText } = await loadModule();
    expect(await translateOnlineText('   ', 'pt')).toBe('');
    await expect(translateOnlineText('hello', 'portuguese')).rejects.toThrow(/unsupported target/i);
  });

  it('queues parallel calls so requests never run at the same time', async () => {
    const { translateOnlineText } = await loadModule();
    let inFlight = 0;
    let maxInFlight = 0;
    const fetchMock = vi.fn(async (_url: string, init?: { body?: string }) => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 10));
      inFlight -= 1;
      const text = decodeURIComponent(String(init?.body ?? '').replace(/^q=/, '').replace(/\+/g, ' '));
      return jsonResponse(googleBody(text));
    });
    vi.stubGlobal('fetch', fetchMock);

    const results = await Promise.all([
      translateOnlineText('Title', 'pt', 'en'),
      translateOnlineText('Abstract', 'pt', 'en'),
      translateOnlineText('keyword', 'pt', 'en'),
    ]);

    expect(maxInFlight).toBe(1);
    expect(results).toEqual(['pt:Title', 'pt:Abstract', 'pt:keyword']);
  });

  it('retries a throttled request and uses the later successful response', async () => {
    const { translateOnlineText } = await loadModule();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ error: 'rate limited' }, 429))
      .mockResolvedValueOnce(jsonResponse(googleBody('Hello')));
    vi.stubGlobal('fetch', fetchMock);

    expect(await translateOnlineText('Hello', 'pt', 'en')).toBe('pt:Hello');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('falls back to MyMemory when Google refuses a known-source text', async () => {
    const { translateOnlineText } = await loadModule();
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('translate.googleapis.com')) {
        return jsonResponse({ error: 'bad request' }, 400);
      }
      return jsonResponse({ responseData: { translatedText: 'Olá mundo' } });
    });
    vi.stubGlobal('fetch', fetchMock);

    expect(await translateOnlineText('Hello world', 'pt', 'en')).toBe('Olá mundo');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const fallbackUrl = String(fetchMock.mock.calls[1][0]);
    expect(fallbackUrl).toContain('api.mymemory.translated.net');
    expect(fallbackUrl).toContain(encodeURIComponent('en|pt'));
  });

  it('does not use MyMemory when the source language is unknown', async () => {
    const { translateOnlineText } = await loadModule();
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ error: 'bad request' }, 400));
    vi.stubGlobal('fetch', fetchMock);

    await expect(translateOnlineText('Hello', 'pt')).rejects.toThrow(/HTTP 400/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('translate.googleapis.com');
  });

  it('throws after the final retry when Google keeps failing with a retryable status', async () => {
    const { translateOnlineText } = await loadModule();
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ error: 'unavailable' }, 503));
    vi.stubGlobal('fetch', fetchMock);

    await expect(translateOnlineText('Hello', 'pt', 'en')).rejects.toThrow(/HTTP 503|Fallback/);
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(1);
  }, 10_000);
});
