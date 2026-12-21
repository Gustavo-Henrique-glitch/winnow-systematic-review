export const ONBOARDING_STORAGE_PREFIX = 'winnow.onboarded';

export interface KeyValueStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

/** The first-run marker is scoped to the app version so a new install shows it again. */
export function onboardingStorageKey(version: string): string {
  return `${ONBOARDING_STORAGE_PREFIX}.${version}`;
}

export function hasCompletedOnboarding(storage: KeyValueStorage, version: string): boolean {
  try {
    return storage.getItem(onboardingStorageKey(version)) === '1';
  } catch {
    return false;
  }
}

export function markOnboardingCompleted(storage: KeyValueStorage, version: string): void {
  try {
    storage.setItem(onboardingStorageKey(version), '1');
  } catch {
    // Storage can be unavailable; onboarding simply shows again next launch.
  }
}
