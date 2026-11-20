import type { AttendanceIntent, OutboxMap } from './outbox';

export type RowSyncStatus = 'confirmed' | 'pending' | 'failed';

export type SaintCheckInState = {
  present: boolean;
  syncStatus: RowSyncStatus;
  serverPresent: boolean;
  pendingIntent?: AttendanceIntent;
};

export function computeEffectivePresentIds(
  serverPresentIds: Iterable<string>,
  outbox: OutboxMap,
): Set<string> {
  const effective = new Set(serverPresentIds);

  for (const [saintId, entry] of Object.entries(outbox)) {
    if (entry.intent === 'present') {
      effective.add(saintId);
    } else {
      effective.delete(saintId);
    }
  }

  return effective;
}

export function getRowCheckInState(
  saintId: string,
  serverPresentIds: ReadonlySet<string>,
  outbox: OutboxMap,
  failedSaintIds: ReadonlySet<string>,
): SaintCheckInState {
  const serverPresent = serverPresentIds.has(saintId);
  const entry = outbox[saintId];

  if (!entry) {
    return {
      present: serverPresent,
      syncStatus: 'confirmed',
      serverPresent,
    };
  }

  return {
    present: entry.intent === 'present',
    syncStatus: failedSaintIds.has(saintId) ? 'failed' : 'pending',
    serverPresent,
    pendingIntent: entry.intent,
  };
}

export function getUnsavedCount(outbox: OutboxMap): number {
  return Object.keys(outbox).length;
}

export function hasStaleUnsavedEntries(
  outbox: OutboxMap,
  now: number,
  thresholdMs: number,
): boolean {
  return Object.values(outbox).some(
    (entry) => now - entry.updatedAt >= thresholdMs,
  );
}
