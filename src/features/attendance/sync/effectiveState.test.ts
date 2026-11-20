import { describe, expect, it } from 'vitest';
import {
  computeEffectivePresentIds,
  getRowCheckInState,
  getUnsavedCount,
  hasStaleUnsavedEntries,
} from './effectiveState';
import type { OutboxMap } from './outbox';

describe('effective attendance state', () => {
  it('overlays outbox intents on top of server rows', () => {
    const server = new Set(['saint-1', 'saint-2']);
    const outbox: OutboxMap = {
      'saint-2': { intent: 'absent', updatedAt: 100 },
      'saint-3': { intent: 'present', updatedAt: 200 },
    };

    const effective = computeEffectivePresentIds(server, outbox);

    expect([...effective].sort()).toEqual(['saint-1', 'saint-3']);
    expect(getUnsavedCount(outbox)).toBe(2);
  });

  it('transitions a row through confirmed -> pending -> failed -> confirmed', () => {
    const server = new Set<string>();
    const emptyOutbox: OutboxMap = {};
    const noFailures = new Set<string>();

    // Initially absent and confirmed
    expect(
      getRowCheckInState('saint-1', server, emptyOutbox, noFailures),
    ).toEqual({
      present: false,
      syncStatus: 'confirmed',
      serverPresent: false,
    });

    // User taps mark -> present and pending
    const pendingOutbox: OutboxMap = {
      'saint-1': { intent: 'present', updatedAt: 1_000 },
    };
    expect(
      getRowCheckInState('saint-1', server, pendingOutbox, noFailures),
    ).toEqual({
      present: true,
      syncStatus: 'pending',
      serverPresent: false,
      pendingIntent: 'present',
    });

    // Delivery fails -> still present locally, status is failed
    const failedSet = new Set(['saint-1']);
    expect(
      getRowCheckInState('saint-1', server, pendingOutbox, failedSet),
    ).toEqual({
      present: true,
      syncStatus: 'failed',
      serverPresent: false,
      pendingIntent: 'present',
    });

    // Delivery succeeds -> server has saint-1, outbox cleared, confirmed
    const syncedServer = new Set(['saint-1']);
    expect(
      getRowCheckInState('saint-1', syncedServer, emptyOutbox, noFailures),
    ).toEqual({
      present: true,
      syncStatus: 'confirmed',
      serverPresent: true,
    });

    // User taps unmark -> absent and pending
    const unmarkOutbox: OutboxMap = {
      'saint-1': { intent: 'absent', updatedAt: 2_000 },
    };
    expect(
      getRowCheckInState('saint-1', syncedServer, unmarkOutbox, noFailures),
    ).toEqual({
      present: false,
      syncStatus: 'pending',
      serverPresent: true,
      pendingIntent: 'absent',
    });
  });

  it('detects stale unsaved entries beyond the escalation threshold', () => {
    const outbox: OutboxMap = {
      'saint-1': { intent: 'present', updatedAt: 10_000 },
    };

    expect(hasStaleUnsavedEntries(outbox, 20_000, 15_000)).toBe(false);
    expect(hasStaleUnsavedEntries(outbox, 25_000, 15_000)).toBe(true);
    expect(hasStaleUnsavedEntries({}, 100_000, 15_000)).toBe(false);
  });
});
