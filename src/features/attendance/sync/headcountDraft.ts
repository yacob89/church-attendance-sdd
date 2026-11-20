import type { HeadcountDraft } from '../domain/headcount';
import type { StorageLike } from './outbox';

export const HEADCOUNT_DRAFT_KEY_PREFIX = 'church-attendance:headcount-draft:v1:';

export function headcountDraftStorageKey(meetingId: string): string {
  return `${HEADCOUNT_DRAFT_KEY_PREFIX}${meetingId}`;
}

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

function parseDraft(raw: string | null): HeadcountDraft | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }

    const candidate = parsed as Record<string, unknown>;
    if (
      typeof candidate.brothers !== 'string' ||
      typeof candidate.sisters !== 'string'
    ) {
      return null;
    }

    return {
      brothers: candidate.brothers,
      sisters: candidate.sisters,
    };
  } catch {
    return null;
  }
}

export function readHeadcountDraft(
  meetingId: string,
  storage: StorageLike | undefined = defaultStorage(),
): HeadcountDraft | null {
  if (!storage) {
    return null;
  }

  try {
    return parseDraft(storage.getItem(headcountDraftStorageKey(meetingId)));
  } catch {
    return null;
  }
}

export function writeHeadcountDraft(
  meetingId: string,
  draft: HeadcountDraft,
  storage: StorageLike | undefined = defaultStorage(),
): void {
  if (!storage) {
    return;
  }

  try {
    storage.setItem(headcountDraftStorageKey(meetingId), JSON.stringify(draft));
  } catch {
    // Ignore storage quota or privacy-mode errors; caller keeps in-memory state.
  }
}

export function clearHeadcountDraft(
  meetingId: string,
  storage: StorageLike | undefined = defaultStorage(),
): void {
  if (!storage) {
    return;
  }

  try {
    storage.removeItem(headcountDraftStorageKey(meetingId));
  } catch {
    // Ignore storage errors.
  }
}
