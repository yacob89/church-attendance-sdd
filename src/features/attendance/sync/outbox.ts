export type AttendanceIntent = 'present' | 'absent';

export type OutboxEntry = {
  intent: AttendanceIntent;
  updatedAt: number;
};

export type OutboxMap = Record<string, OutboxEntry>;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  readonly length: number;
  key(index: number): string | null;
}

export const OUTBOX_KEY_PREFIX = 'church-attendance:outbox:v1:';
export const OUTBOX_CHANGED_EVENT = 'church-attendance:outbox-changed';

export function outboxStorageKey(meetingId: string): string {
  return `${OUTBOX_KEY_PREFIX}${meetingId}`;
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

function isValidEntry(value: unknown): value is OutboxEntry {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    (candidate.intent === 'present' || candidate.intent === 'absent') &&
    typeof candidate.updatedAt === 'number' &&
    Number.isFinite(candidate.updatedAt)
  );
}

function parseOutbox(raw: string | null): OutboxMap {
  if (!raw) {
    return {};
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }

    const result: OutboxMap = {};
    for (const [saintId, value] of Object.entries(
      parsed as Record<string, unknown>,
    )) {
      if (saintId && isValidEntry(value)) {
        result[saintId] = { intent: value.intent, updatedAt: value.updatedAt };
      }
    }
    return result;
  } catch {
    return {};
  }
}

function notifyOutboxChanged(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(OUTBOX_CHANGED_EVENT));
  }
}

export function readOutbox(
  meetingId: string,
  storage: StorageLike | undefined = defaultStorage(),
): OutboxMap {
  if (!storage) {
    return {};
  }

  try {
    return parseOutbox(storage.getItem(outboxStorageKey(meetingId)));
  } catch {
    return {};
  }
}

export function writeOutbox(
  meetingId: string,
  entries: OutboxMap,
  storage: StorageLike | undefined = defaultStorage(),
): void {
  if (!storage) {
    return;
  }

  const key = outboxStorageKey(meetingId);

  try {
    if (Object.keys(entries).length === 0) {
      storage.removeItem(key);
    } else {
      storage.setItem(key, JSON.stringify(entries));
    }
    notifyOutboxChanged();
  } catch {
    // Ignore storage quota or privacy-mode errors; caller keeps in-memory state.
  }
}

export function setOutboxIntent(
  meetingId: string,
  saintId: string,
  intent: AttendanceIntent,
  options: { storage?: StorageLike; now?: number } = {},
): OutboxMap {
  const storage = options.storage ?? defaultStorage();
  const current = readOutbox(meetingId, storage);
  const next: OutboxMap = {
    ...current,
    [saintId]: {
      intent,
      updatedAt: options.now ?? Date.now(),
    },
  };
  writeOutbox(meetingId, next, storage);
  return next;
}

export function removeOutboxEntryIfMatching(
  meetingId: string,
  saintId: string,
  expectedIntent: AttendanceIntent,
  expectedUpdatedAt: number,
  storage: StorageLike | undefined = defaultStorage(),
): { removed: boolean; entries: OutboxMap } {
  const current = readOutbox(meetingId, storage);
  const existing = current[saintId];

  if (
    !existing ||
    existing.intent !== expectedIntent ||
    existing.updatedAt !== expectedUpdatedAt
  ) {
    return { removed: false, entries: current };
  }

  const next: OutboxMap = { ...current };
  delete next[saintId];
  writeOutbox(meetingId, next, storage);
  return { removed: true, entries: next };
}

export function getTotalUnsavedCount(
  storage: StorageLike | undefined = defaultStorage(),
): number {
  if (!storage) {
    return 0;
  }

  let total = 0;
  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (!key || !key.startsWith(OUTBOX_KEY_PREFIX)) {
        continue;
      }

      const entries = parseOutbox(storage.getItem(key));
      total += Object.keys(entries).length;
    }
  } catch {
    return 0;
  }

  return total;
}

export function hasAnyUnsavedChanges(
  storage: StorageLike | undefined = defaultStorage(),
): boolean {
  return getTotalUnsavedCount(storage) > 0;
}
