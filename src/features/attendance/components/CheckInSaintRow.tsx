import { AlertCircle, Check, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  saintFullName,
  saintGenderLabel,
  type SaintRecord,
} from '@/features/saints/domain/saint';
import { TagBadge } from '@/features/tags/components/TagBadge';
import type { RowSyncStatus } from '../sync/effectiveState';

type CheckInSaintRowProps = {
  saint: SaintRecord;
  present: boolean;
  syncStatus: RowSyncStatus;
  onToggle: (saintId: string) => void;
};

export function CheckInSaintRow({
  saint,
  present,
  syncStatus,
  onToggle,
}: CheckInSaintRowProps) {
  const name = saintFullName(saint);

  return (
    <li>
      <button
        type="button"
        aria-pressed={present}
        data-testid={`checkin-row-${name}`}
        data-saint-id={saint.id}
        data-sync-status={syncStatus}
        onClick={() => onToggle(saint.id)}
        className={cn(
          'flex min-h-14 w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          present
            ? 'border-emerald-600 bg-emerald-50 text-emerald-950 hover:bg-emerald-100/80 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-50 dark:hover:bg-emerald-950/60'
            : 'border-border bg-card text-card-foreground hover:bg-accent/50',
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className={cn(
              'flex size-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
              present
                ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500'
                : 'border-muted-foreground/40 bg-background',
            )}
          >
            {present && <Check className="size-4 stroke-[2.75]" />}
          </span>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="truncate text-sm font-medium sm:text-base">
                {name}
              </span>
              {saint.username && (
                <span className="text-xs text-muted-foreground">
                  @{saint.username}
                </span>
              )}
              <span className="text-xs text-muted-foreground">
                {saintGenderLabel(saint.gender)}
              </span>
            </div>

            {saint.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {saint.tags.map((tag) => (
                  <TagBadge key={tag.id} tag={tag} />
                ))}
              </div>
            )}
          </div>
        </div>

        <span
          data-testid={`checkin-row-status-${name}`}
          className="flex shrink-0 items-center gap-1 text-xs font-medium"
        >
          {syncStatus === 'pending' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              <Clock aria-hidden="true" className="size-3.5" />
              <span>Pending</span>
            </span>
          )}
          {syncStatus === 'failed' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2 py-0.5 text-destructive">
              <AlertCircle aria-hidden="true" className="size-3.5" />
              <span>Unsaved</span>
            </span>
          )}
          {syncStatus === 'confirmed' && present && (
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
              <Check aria-hidden="true" className="size-3.5" />
              <span>Saved</span>
            </span>
          )}
        </span>
      </button>
    </li>
  );
}
