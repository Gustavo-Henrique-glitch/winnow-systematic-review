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

import { BergamotTranslatorService, buildGoogleTranslateUrl } from './translator';

describe('BergamotTranslatorService', () => {
  let service: InstanceType<typeof BergamotTranslatorService>;

  beforeEach(() => {
    mockTranslateFn.mockReset();
    service = new BergamotTranslatorService();
  });

  it('is not ready before init()', () => {
    expect(service.isReady()).toBe(false);
  });

  it('becomes ready after a successful init()', async () => {
    mockTranslateFn.mockResolvedValue({ target: { text: 'teste' } });
    await service.init();
    expect(service.isReady()).toBe(true);
    expect(service.shouldUseFallback()).toBe(false);
  });

  it('translate() throws if called before init()', async () => {
    await expect(service.translate('hello')).rejects.toThrow(/n.o inicializado/i);
  });

  it('translates text after init, using the underlying translator', async () => {
    mockTranslateFn.mockResolvedValue({ target: { text: 'init-ok' } });
    await service.init();

    mockTranslateFn.mockResolvedValue({ target: { text: 'ola mundo' } });
    const result = await service.translate('hello world');
    expect(result).toBe('ola mundo');
  });

  it('caches by exact text: translating the same string twice only calls the worker once', async () => {
    mockTranslateFn.mockResolvedValue({ target: { text: 'init-ok' } });
    await service.init();

    mockTranslateFn.mockClear(); // ignore the init-time throwaway translation call
    mockTranslateFn.mockResolvedValue({ target: { text: 'ola mundo' } });

    const first = await service.translate('hello world');
    const second = await service.translate('hello world');

    expect(first).toBe('ola mundo');
    expect(second).toBe('ola mundo');
    expect(mockTranslateFn).toHaveBeenCalledTimes(1);
  });

  it('a different text is not served from cache', async () => {
    mockTranslateFn.mockResolvedValue({ target: { text: 'init-ok' } });
    await service.init();
    mockTranslateFn.mockClear();

    mockTranslateFn.mockResolvedValueOnce({ target: { text: 'ola' } });
    mockTranslateFn.mockResolvedValueOnce({ target: { text: 'mundo' } });

    expect(await service.translate('hello')).toBe('ola');
    expect(await service.translate('world')).toBe('mundo');
    expect(mockTranslateFn).toHaveBeenCalledTimes(2);
  });

  it('retries init() up to 3 times with backoff, then throws and suggests the fallback', async () => {
    mockTranslateFn.mockRejectedValue(new Error('network down'));

    await expect(service.init()).rejects.toThrow('network down');
    expect(mockTranslateFn).toHaveBeenCalledTimes(3);
    expect(service.isReady()).toBe(false);
    expect(service.shouldUseFallback()).toBe(true);
  }, 10_000);

  it('succeeds on a later attempt if an earlier init() attempt fails', async () => {
    mockTranslateFn.mockRejectedValueOnce(new Error('transient failure'));
    mockTranslateFn.mockResolvedValueOnce({ target: { text: 'ok' } });

    await service.init();
    expect(service.isReady()).toBe(true);
    expect(service.shouldUseFallback()).toBe(false);
  });

  it('suggests the fallback after 3 consecutive translate() failures', async () => {
    mockTranslateFn.mockResolvedValueOnce({ target: { text: 'init-ok' } });
    await service.init();
    expect(service.shouldUseFallback()).toBe(false);

    mockTranslateFn.mockRejectedValueOnce(new Error('fail 1'));
    await expect(service.translate('a')).rejects.toThrow();
    expect(service.shouldUseFallback()).toBe(false);

    mockTranslateFn.mockRejectedValueOnce(new Error('fail 2'));
    await expect(service.translate('b')).rejects.toThrow();
    expect(service.shouldUseFallback()).toBe(false);

    mockTranslateFn.mockRejectedValueOnce(new Error('fail 3'));
    await expect(service.translate('c')).rejects.toThrow();
    expect(service.shouldUseFallback()).toBe(true);
  });

  it('resets the consecutive-failure counter after a successful translate()', async () => {
    mockTranslateFn.mockResolvedValueOnce({ target: { text: 'init-ok' } });
    await service.init();

    mockTranslateFn.mockRejectedValueOnce(new Error('fail 1'));
    await expect(service.translate('a')).rejects.toThrow();
    mockTranslateFn.mockRejectedValueOnce(new Error('fail 2'));
    await expect(service.translate('b')).rejects.toThrow();

    mockTranslateFn.mockResolvedValueOnce({ target: { text: 'ok' } });
    await service.translate('c'); // success resets the counter

    mockTranslateFn.mockRejectedValueOnce(new Error('fail 3'));
    await expect(service.translate('d')).rejects.toThrow();
    // Only 1 consecutive failure since the reset — shouldn't trip the fallback yet.
    expect(service.shouldUseFallback()).toBe(false);
  });
});

describe('buildGoogleTranslateUrl', () => {
  it('builds a URL with sl=en, tl=pt, and the encoded text', () => {
    const url = buildGoogleTranslateUrl('Hello world!');
    expect(url.startsWith('https://translate.google.com/?')).toBe(true);
    expect(url).toContain('sl=en');
    expect(url).toContain('tl=pt');
    expect(url).toContain('text=Hello+world%21');

    // Round-trip: parsing it back should recover the exact original text.
    const parsed = new URL(url);
    expect(parsed.searchParams.get('text')).toBe('Hello world!');
  });
});
