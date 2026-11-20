import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  Clock,
  RefreshCw,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  formatMeetingDate,
  type MeetingRecord,
} from '@/features/meetings/domain/meeting';
import { useMeeting } from '@/features/meetings/hooks/useMeetings';
import { saintRepository } from '@/features/saints/api';
import type { SaintRecord } from '@/features/saints/domain/saint';
import { saintsQueryKey, useSaints } from '@/features/saints/hooks/useSaints';
import { useTags } from '@/features/tags/hooks/useTags';
import { Can } from '@/shared/auth/Can';
import { ROLES } from '@/shared/auth/roles';
import { CheckInCounter } from '../components/CheckInCounter';
import { CheckInSaintRow } from '../components/CheckInSaintRow';
import { HeadcountCheckInCard } from '../components/HeadcountCheckInCard';
import { QuickAddVisitorDialog } from '../components/QuickAddVisitorDialog';
import { selectableSaints } from '../domain/attendance';
import { createSaintSearchIndex } from '../domain/searchSaints';
import { useLiveAttendance } from '../hooks/useLiveAttendance';
import {
  getRowCheckInState,
  hasStaleUnsavedEntries,
} from '../sync/effectiveState';
import {
  readClearSearchAfterTap,
  writeClearSearchAfterTap,
} from '../sync/preferences';

export type CheckInFilter = 'all' | 'present' | 'not-marked';

const ESCALATION_THRESHOLD_MS = 15_000;

function sortSaints(saints: SaintRecord[]): SaintRecord[] {
  return [...saints].sort((left, right) => {
    const byLast = left.lastName.localeCompare(right.lastName);
    return byLast !== 0
      ? byLast
      : left.firstName.localeCompare(right.firstName);
  });
}

function CheckInAccessDenied({ meetingId }: { meetingId: string | undefined }) {
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">
        Check-in not available
      </h1>
      <p className="text-muted-foreground">
        Only administrators and operators can record attendance.
      </p>
      <Button asChild variant="outline">
        <Link to={meetingId ? `/meetings/${meetingId}` : '/meetings'}>
          Back to meeting
        </Link>
      </Button>
    </section>
  );
}

export function CheckInPage() {
  const { id } = useParams<{ id: string }>();

  return (
    <Can
      role={ROLES.OPERATOR}
      fallback={<CheckInAccessDenied meetingId={id} />}
    >
      <CheckInWorkspace meetingId={id} />
    </Can>
  );
}

export type CheckInWorkspaceProps = {
  meetingId: string | undefined;
  escalationThresholdMs?: number;
};

export function CheckInWorkspace({
  meetingId,
  escalationThresholdMs = ESCALATION_THRESHOLD_MS,
}: CheckInWorkspaceProps) {
  const {
    data: meeting,
    isLoading: meetingLoading,
    isError: meetingError,
    error: meetingLoadError,
  } = useMeeting(meetingId);

  if (meetingLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (meetingError || !meeting) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">
          Meeting not found
        </h1>
        <p className="text-muted-foreground">
          {meetingError && meetingLoadError instanceof Error
            ? meetingLoadError.message
            : 'This meeting may have been deleted.'}
        </p>
        <Button asChild variant="outline">
          <Link to="/meetings">Back to meetings</Link>
        </Button>
      </section>
    );
  }

  if (meeting.attendanceMode === 'HEADCOUNT') {
    return <HeadcountCheckInCard meeting={meeting} />;
  }

  return (
    <NamedCheckInWorkspace
      meeting={meeting}
      escalationThresholdMs={escalationThresholdMs}
    />
  );
}

function NamedCheckInWorkspace({
  meeting,
  escalationThresholdMs,
}: {
  meeting: MeetingRecord;
  escalationThresholdMs: number;
}) {
  const queryClient = useQueryClient();
  const { data: saints = [], isLoading: saintsLoading } = useSaints();
  const { data: tags = [] } = useTags();

  const live = useLiveAttendance(meeting.id);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<CheckInFilter>('all');
  const [interactedInFilter, setInteractedInFilter] = useState<Set<string>>(
    () => new Set(),
  );
  const [clearSearchAfterTap, setClearSearchAfterTap] = useState<boolean>(() =>
    readClearSearchAfterTap(),
  );
  const [visitorOpen, setVisitorOpen] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Warn before closing/reloading desktop tab while unsaved changes exist.
  useEffect(() => {
    if (live.unsavedCount === 0) {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [live.unsavedCount]);

  // Tick clock while unsaved changes exist so stale entries escalate to the banner.
  useEffect(() => {
    if (live.unsavedCount === 0) {
      return;
    }

    setNowTick(Date.now());
    const timer = setInterval(() => {
      setNowTick(Date.now());
    }, 1_000);

    return () => clearInterval(timer);
  }, [live.unsavedCount]);

  const activeSaints = useMemo(() => selectableSaints(saints), [saints]);
  const searchIndex = useMemo(
    () => createSaintSearchIndex(activeSaints),
    [activeSaints],
  );

  const presentSaints = useMemo(
    () => saints.filter((saint) => live.effectivePresentIds.has(saint.id)),
    [saints, live.effectivePresentIds],
  );

  const searchMatches = useMemo(
    () => searchIndex.search(query),
    [searchIndex, query],
  );

  const visibleSaints = useMemo(() => {
    if (filter === 'all') {
      return searchMatches;
    }

    return searchMatches.filter((saint) => {
      if (interactedInFilter.has(saint.id)) {
        return true;
      }
      const isPresent = live.effectivePresentIds.has(saint.id);
      return filter === 'present' ? isPresent : !isPresent;
    });
  }, [searchMatches, filter, interactedInFilter, live.effectivePresentIds]);

  function handleFilterChange(nextFilter: CheckInFilter) {
    setFilter(nextFilter);
    setInteractedInFilter(new Set());
  }

  function handleToggleSaint(saintId: string) {
    if (filter !== 'all') {
      setInteractedInFilter((current) => {
        if (current.has(saintId)) {
          return current;
        }
        const next = new Set(current);
        next.add(saintId);
        return next;
      });
    }

    live.toggle(saintId);

    if (clearSearchAfterTap && query.length > 0) {
      setQuery('');
      searchInputRef.current?.focus();
    }
  }

  function handleToggleClearSearchPref() {
    setClearSearchAfterTap((current) => {
      const next = !current;
      writeClearSearchAfterTap(next);
      return next;
    });
  }

  function handleVisitorCreated(created: SaintRecord) {
    queryClient.setQueryData<SaintRecord[]>(saintsQueryKey, (existing) => {
      if (!existing) {
        return [created];
      }
      if (existing.some((entry) => entry.id === created.id)) {
        return existing;
      }
      return sortSaints([...existing, created]);
    });

    live.markPresent(created.id);
    if (clearSearchAfterTap && query.length > 0) {
      setQuery('');
      searchInputRef.current?.focus();
    }
  }

  function handleSelectExistingFromVisitorDialog(saint: SaintRecord) {
    if (!live.effectivePresentIds.has(saint.id)) {
      live.markPresent(saint.id);
    }
    if (clearSearchAfterTap && query.length > 0) {
      setQuery('');
      searchInputRef.current?.focus();
    }
  }

  const dateLabel = formatMeetingDate(meeting.date);
  const failedCount = live.failedSaintIds.size;
  const isStale = hasStaleUnsavedEntries(
    live.outbox,
    nowTick,
    escalationThresholdMs,
  );
  const showEscalation = live.unsavedCount > 0 && (failedCount > 0 || isStale);

  const syncStatusLabel =
    live.unsavedCount === 0
      ? 'Saved'
      : failedCount > 0
        ? `${live.unsavedCount} unsaved`
        : `Saving ${live.unsavedCount}`;

  return (
    <section className="-mt-4 flex flex-col">
      <div
        data-testid="checkin-sticky-header"
        className="sticky top-0 z-20 -mx-4 space-y-2.5 border-b bg-background/95 px-4 py-2.5 backdrop-blur supports-[backdrop-filter]:bg-background/85"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              to={`/meetings/${meeting.id}`}
              className="shrink-0 text-sm text-muted-foreground hover:underline"
            >
              ← Meeting
            </Link>
            <span className="text-muted-foreground" aria-hidden="true">
              /
            </span>
            <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">
              Check in · {meeting.meetingTypeName ?? 'Meeting'} ({dateLabel})
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <span
              data-testid="checkin-sync-status"
              aria-live="polite"
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                live.unsavedCount === 0
                  ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200'
                  : failedCount > 0
                    ? 'bg-destructive/15 text-destructive'
                    : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200'
              }`}
            >
              {live.unsavedCount === 0 ? (
                <Check aria-hidden="true" className="size-3.5" />
              ) : failedCount > 0 ? (
                <AlertTriangle aria-hidden="true" className="size-3.5" />
              ) : (
                <Clock aria-hidden="true" className="size-3.5" />
              )}
              <span>{syncStatusLabel}</span>
            </span>

            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="add-visitor-button"
              onClick={() => setVisitorOpen(true)}
            >
              <UserPlus aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">Add visitor</span>
              <span className="sm:hidden">Visitor</span>
            </Button>
          </div>
        </div>

        <CheckInCounter presentSaints={presentSaints} />

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <label htmlFor="checkin-search" className="sr-only">
              Search saints
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              ref={searchInputRef}
              id="checkin-search"
              data-testid="checkin-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name or username…"
              autoComplete="off"
              className="h-11 pr-9 pl-9 text-base sm:h-10 sm:text-sm"
            />
            {query.length > 0 && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery('');
                  searchInputRef.current?.focus();
                }}
                className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Filter saints"
              className="inline-flex rounded-md border bg-muted/40 p-0.5"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'present', label: 'Present' },
                  { id: 'not-marked', label: 'Not marked' },
                ] as const
              ).map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`checkin-filter-${tab.id}`}
                    aria-pressed={active}
                    onClick={() => handleFilterChange(tab.id)}
                    className={`min-h-9 rounded-sm px-2.5 py-1 text-xs font-medium transition-colors sm:text-sm ${
                      active
                        ? 'bg-background text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 text-xs text-muted-foreground select-none">
              <input
                type="checkbox"
                data-testid="clear-search-after-tap"
                checked={clearSearchAfterTap}
                onChange={handleToggleClearSearchPref}
                className="size-4 accent-primary"
              />
              <span>Clear search on tap</span>
            </label>
          </div>
        </div>

        {showEscalation && (
          <div
            role="alert"
            data-testid="checkin-sync-escalation"
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-400 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100 sm:text-sm"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
              <span>
                {live.unsavedCount}{' '}
                {live.unsavedCount === 1 ? 'change is' : 'changes are'} not yet
                saved to the server. Changes stay on this device and will retry
                automatically.
              </span>
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => live.flush()}
            >
              <RefreshCw aria-hidden="true" className="size-3.5" />
              Retry now
            </Button>
          </div>
        )}
      </div>

      <div className="py-3">
        {live.loadError && !live.hasLoadedOnce && (
          <div
            role="alert"
            className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            <span>Could not load attendance: {live.loadError}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void live.refetch()}
            >
              Retry
            </Button>
          </div>
        )}

        {saintsLoading || (live.isLoading && !live.hasLoadedOnce) ? (
          <div className="space-y-2">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : visibleSaints.length > 0 ? (
          <ul
            role="list"
            data-testid="checkin-saint-list"
            className="space-y-2"
          >
            {visibleSaints.map((saint) => {
              const rowState = getRowCheckInState(
                saint.id,
                live.serverPresentIds,
                live.outbox,
                live.failedSaintIds,
              );

              return (
                <CheckInSaintRow
                  key={saint.id}
                  saint={saint}
                  present={rowState.present}
                  syncStatus={rowState.syncStatus}
                  onToggle={handleToggleSaint}
                />
              );
            })}
          </ul>
        ) : (
          <div
            data-testid="checkin-empty-state"
            className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-10 text-center"
          >
            <p className="text-sm text-muted-foreground">
              {query.trim().length > 0
                ? `No active saints match "${query.trim()}".`
                : filter === 'present'
                  ? 'No saints are marked present yet.'
                  : filter === 'not-marked'
                    ? 'Every active saint is marked present.'
                    : 'There are no active saints in the directory.'}
            </p>
            {query.trim().length > 0 && (
              <Button
                type="button"
                data-testid="checkin-empty-add-visitor"
                onClick={() => setVisitorOpen(true)}
              >
                <UserPlus aria-hidden="true" className="size-4" />
                Add visitor
              </Button>
            )}
          </div>
        )}
      </div>

      <QuickAddVisitorDialog
        open={visitorOpen}
        onOpenChange={setVisitorOpen}
        initialQuery={query}
        activeSaints={activeSaints}
        tags={tags}
        createSaint={(input) => saintRepository.create(input)}
        onCreatedAndMarkPresent={handleVisitorCreated}
        onSelectExistingSaint={handleSelectExistingFromVisitorDialog}
      />
    </section>
  );
}
