import type { StorageLike } from './outbox';

export const CLEAR_SEARCH_PREF_KEY =
  'church-attendance:checkin:clear-search-after-tap';

function defaultStorage(): StorageLike | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }

  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function readClearSearchAfterTap(
  storage: StorageLike | undefined = defaultStorage(),
): boolean {
  if (!storage) {
    return true;
  }

  try {
    const raw = storage.getItem(CLEAR_SEARCH_PREF_KEY);
    if (raw === 'false') {
      return false;
    }
    if (raw === 'true') {
      return true;
    }
    return true;
  } catch {
    return true;
  }
}

export function writeClearSearchAfterTap(
  value: boolean,
  storage: StorageLike | undefined = defaultStorage(),
): void {
  if (!storage) {
    return;
  }

  try {
    storage.setItem(CLEAR_SEARCH_PREF_KEY, value ? 'true' : 'false');
  } catch {
    // Ignore storage errors.
  }
}
