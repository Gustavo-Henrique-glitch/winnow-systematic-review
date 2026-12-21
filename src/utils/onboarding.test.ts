import { describe, expect, it } from 'vitest';
import {
  hasCompletedOnboarding,
  markOnboardingCompleted,
  onboardingStorageKey,
  type KeyValueStorage,
} from './onboarding';

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

describe('first-run onboarding storage', () => {
  it('uses a versioned key', () => {
    expect(onboardingStorageKey('1.1.0')).toBe('winnow.onboarded.1.1.0');
  });

  it('ignores the legacy unscoped marker', () => {
    const storage = memoryStorage({ 'winnow.onboarded': '1' });
    expect(hasCompletedOnboarding(storage, '1.1.0')).toBe(false);
  });

  it('remembers completion for the current version only', () => {
    const storage = memoryStorage();
    markOnboardingCompleted(storage, '1.1.0');
    expect(hasCompletedOnboarding(storage, '1.1.0')).toBe(true);
    expect(hasCompletedOnboarding(storage, '1.2.0')).toBe(false);
  });

  it('shows onboarding when storage is unavailable', () => {
    const storage: KeyValueStorage = {
      getItem: () => {
        throw new Error('unavailable');
      },
      setItem: () => {
        throw new Error('unavailable');
      },
    };
    expect(hasCompletedOnboarding(storage, '1.1.0')).toBe(false);
    expect(() => markOnboardingCompleted(storage, '1.1.0')).not.toThrow();
  });
});
