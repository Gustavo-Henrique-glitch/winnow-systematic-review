import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockTranslateFn, MockLatencyOptimisedTranslator, MockTranslatorBacking } = vi.hoisted(() => {
  const mockTranslateFn = vi.fn();

  class MockTranslatorBacking {
    options: unknown;
    constructor(options: unknown) {
      this.options = options;
    }
  }

  class MockLatencyOptimisedTranslator {
    constructor(
      public request: unknown,
      public options: unknown,
      public backing: unknown,
    ) {}
    translate(request: unknown) {
      return mockTranslateFn(request);
    }
    delete() {
      return Promise.resolve();
    }
  }

  return { mockTranslateFn, MockLatencyOptimisedTranslator, MockTranslatorBacking };
});

vi.mock('@mkljczk/bergamot-translator', () => ({
  LatencyOptimisedTranslator: MockLatencyOptimisedTranslator,
  TranslatorBacking: MockTranslatorBacking,
}));

import {
  BergamotTranslatorService,
  buildGoogleTranslateUrl,
  canTranslateOffline,
  offlineRoute,
  splitForTranslation,
} from './translator';

describe('BergamotTranslatorService', () => {
  let service: InstanceType<typeof BergamotTranslatorService>;

  beforeEach(() => {
    mockTranslateFn.mockReset();
    service = new BergamotTranslatorService();
  });

  it('is not ready before init()', () => {
    expect(service.isReady('en', 'pt')).toBe(false);
  });

  it('becomes ready for the initialized pair after a successful init()', async () => {
    mockTranslateFn.mockResolvedValue({ target: { text: 'teste' } });
    await service.init('en', 'pt');
    expect(service.isReady('en', 'pt')).toBe(true);
    expect(service.isReady('en', 'fr')).toBe(false);
    expect(service.shouldUseFallback()).toBe(false);
  });

  it('translate() throws if called before init()', async () => {
    await expect(service.translate('hello', 'en', 'pt')).rejects.toThrow(/not initialized/i);
  });

  it('translates text after init, passing the requested pair', async () => {
    mockTranslateFn.mockResolvedValue({ target: { text: 'init-ok' } });
    await service.init('de', 'fr');

    mockTranslateFn.mockResolvedValue({ target: { text: 'bonjour le monde' } });
    const result = await service.translate('hallo welt', 'de', 'fr');
    expect(result).toBe('bonjour le monde');
    expect(mockTranslateFn).toHaveBeenLastCalledWith({ from: 'de', to: 'fr', text: 'hallo welt', html: false });
  });

  it('caches by pair and exact text: translating the same string twice calls the worker once', async () => {
    mockTranslateFn.mockResolvedValue({ target: { text: 'init-ok' } });
    await service.init('en', 'pt');

    mockTranslateFn.mockClear();
    mockTranslateFn.mockResolvedValue({ target: { text: 'ola mundo' } });

    const first = await service.translate('hello world', 'en', 'pt');
    const second = await service.translate('hello world', 'en', 'pt');

    expect(first).toBe('ola mundo');
    expect(second).toBe('ola mundo');
    expect(mockTranslateFn).toHaveBeenCalledTimes(1);
  });

  it('does not mix cache entries between different target pairs', async () => {
    mockTranslateFn.mockResolvedValue({ target: { text: 'init-ok' } });
    await service.init('en', 'pt');
    await service.init('en', 'fr');
    mockTranslateFn.mockClear();

    mockTranslateFn.mockResolvedValueOnce({ target: { text: 'ola mundo' } });
    mockTranslateFn.mockResolvedValueOnce({ target: { text: 'bonjour le monde' } });

    expect(await service.translate('hello world', 'en', 'pt')).toBe('ola mundo');
    expect(await service.translate('hello world', 'en', 'fr')).toBe('bonjour le monde');
    expect(mockTranslateFn).toHaveBeenCalledTimes(2);
  });

  it('retries init() up to 3 times with backoff, then throws and suggests the fallback', async () => {
    mockTranslateFn.mockRejectedValue(new Error('network down'));

    await expect(service.init('en', 'pt')).rejects.toThrow('network down');
    expect(mockTranslateFn).toHaveBeenCalledTimes(3);
    expect(service.isReady('en', 'pt')).toBe(false);
    expect(service.shouldUseFallback()).toBe(true);
  }, 10_000);

  it('succeeds on a later attempt if an earlier init() attempt fails', async () => {
    mockTranslateFn.mockRejectedValueOnce(new Error('transient failure'));
    mockTranslateFn.mockResolvedValueOnce({ target: { text: 'ok' } });

    await service.init('en', 'es');
    expect(service.isReady('en', 'es')).toBe(true);
    expect(service.shouldUseFallback()).toBe(false);
  });

  it('serializes concurrent translate() calls so the engine never supersedes one with another', async () => {
    mockTranslateFn.mockResolvedValueOnce({ target: { text: 'init-ok' } });
    await service.init('en', 'pt');

    // Mimic LatencyOptimisedTranslator: a second call while one is pending
    // rejects the pending one with SupersededError.
    let pendingReject: ((error: Error) => void) | null = null;
    mockTranslateFn.mockImplementation(
      ({ text }: { text: string }) =>
        new Promise((resolve, reject) => {
          if (pendingReject) {
            pendingReject(new Error('SupersededError'));
          }
          const timer = setTimeout(() => {
            pendingReject = null;
            resolve({ target: { text: `pt:${text}` } });
          }, 10);
          pendingReject = (error: Error) => {
            clearTimeout(timer);
            reject(error);
          };
        }),
    );

    const [title, abstract] = await Promise.all([
      service.translate('title', 'en', 'pt'),
      service.translate('abstract', 'en', 'pt'),
    ]);
    expect(title).toBe('pt:title');
    expect(abstract).toBe('pt:abstract');
  });

  it('keeps processing queued translations after one fails', async () => {
    mockTranslateFn.mockResolvedValueOnce({ target: { text: 'init-ok' } });
    await service.init('en', 'pt');

    mockTranslateFn.mockRejectedValueOnce(new Error('worker error'));
    mockTranslateFn.mockResolvedValueOnce({ target: { text: 'ok' } });

    const [first, second] = await Promise.allSettled([
      service.translate('bad', 'en', 'pt'),
      service.translate('good', 'en', 'pt'),
    ]);
    expect(first.status).toBe('rejected');
    expect(second).toEqual({ status: 'fulfilled', value: 'ok' });
  });

  it('suggests the fallback after 3 consecutive translate() failures', async () => {
    mockTranslateFn.mockResolvedValueOnce({ target: { text: 'init-ok' } });
    await service.init('en', 'pt');
    expect(service.shouldUseFallback()).toBe(false);

    mockTranslateFn.mockRejectedValueOnce(new Error('fail 1'));
    await expect(service.translate('a', 'en', 'pt')).rejects.toThrow();
    expect(service.shouldUseFallback()).toBe(false);

    mockTranslateFn.mockRejectedValueOnce(new Error('fail 2'));
    await expect(service.translate('b', 'en', 'pt')).rejects.toThrow();
    expect(service.shouldUseFallback()).toBe(false);

    mockTranslateFn.mockRejectedValueOnce(new Error('fail 3'));
    await expect(service.translate('c', 'en', 'pt')).rejects.toThrow();
    expect(service.shouldUseFallback()).toBe(true);
  });

  it('resets the consecutive-failure counter after a successful translate()', async () => {
    mockTranslateFn.mockResolvedValueOnce({ target: { text: 'init-ok' } });
    await service.init('en', 'pt');

    mockTranslateFn.mockRejectedValueOnce(new Error('fail 1'));
    await expect(service.translate('a', 'en', 'pt')).rejects.toThrow();
    mockTranslateFn.mockRejectedValueOnce(new Error('fail 2'));
    await expect(service.translate('b', 'en', 'pt')).rejects.toThrow();

    mockTranslateFn.mockResolvedValueOnce({ target: { text: 'ok' } });
    await service.translate('c', 'en', 'pt');

    mockTranslateFn.mockRejectedValueOnce(new Error('fail 3'));
    await expect(service.translate('d', 'en', 'pt')).rejects.toThrow();
    expect(service.shouldUseFallback()).toBe(false);
  });
});

describe('canTranslateOffline', () => {
  it('accepts pairs among the offline languages', () => {
    expect(canTranslateOffline('en', 'pt')).toBe(true);
    expect(canTranslateOffline('de', 'fr')).toBe(true);
    expect(canTranslateOffline('uk', 'en')).toBe(true);
  });

  it('rejects pairs outside the offline set and identical languages', () => {
    expect(canTranslateOffline('en', 'ja')).toBe(false);
    expect(canTranslateOffline('ja', 'zh')).toBe(false);
    expect(canTranslateOffline('en', 'en')).toBe(false);
  });
});

describe('offlineRoute', () => {
  it('uses a direct model when one side is English', () => {
    expect(offlineRoute('en', 'pt')).toEqual([{ from: 'en', to: 'pt' }]);
    expect(offlineRoute('pt', 'en')).toEqual([{ from: 'pt', to: 'en' }]);
  });

  it('routes non-English pairs through English', () => {
    expect(offlineRoute('de', 'fr')).toEqual([
      { from: 'de', to: 'en' },
      { from: 'en', to: 'fr' },
    ]);
  });

  it('returns an empty route for pairs without offline models', () => {
    expect(offlineRoute('en', 'ja')).toEqual([]);
    expect(offlineRoute('en', 'en')).toEqual([]);
  });
});

describe('buildGoogleTranslateUrl', () => {
  it('builds a URL with the source, target and encoded text', () => {
    const url = buildGoogleTranslateUrl('Hello world!', 'en', 'pt');
    expect(url.startsWith('https://translate.google.com/?')).toBe(true);
    expect(url).toContain('sl=en');
    expect(url).toContain('tl=pt');
    expect(url).toContain('text=Hello+world%21');

    const parsed = new URL(url);
    expect(parsed.searchParams.get('text')).toBe('Hello world!');
  });

  it('defaults to auto source detection', () => {
    const url = new URL(buildGoogleTranslateUrl('Bonjour', undefined, 'en'));
    expect(url.searchParams.get('sl')).toBe('auto');
    expect(url.searchParams.get('tl')).toBe('en');
  });
});

describe('splitForTranslation', () => {
  it('returns a single chunk for short text', () => {
    expect(splitForTranslation('Short abstract.', 100)).toEqual(['Short abstract.']);
  });

  it('splits long text on sentence boundaries below the limit', () => {
    const sentence = 'This is a sentence about screening.';
    const text = Array.from({ length: 20 }, () => sentence).join(' ');
    const chunks = splitForTranslation(text, 120);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(120);
    }
    expect(chunks.join(' ')).toBe(text);
  });

  it('hard-splits a single sentence longer than the limit', () => {
    const text = 'x'.repeat(250);
    const chunks = splitForTranslation(text, 100);
    expect(chunks).toEqual(['x'.repeat(100), 'x'.repeat(100), 'x'.repeat(50)]);
  });
});
