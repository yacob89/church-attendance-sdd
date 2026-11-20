import { countByGender, type SaintRecord } from '@/features/saints/domain/saint';

type CheckInCounterProps = {
  presentSaints: SaintRecord[];
};

export function CheckInCounter({ presentSaints }: CheckInCounterProps) {
  const counts = countByGender(presentSaints);
  const total = presentSaints.length;

  return (
    <div
      data-testid="checkin-counter"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm"
    >
      <span className="font-semibold text-foreground">
        Present:{' '}
        <span data-testid="checkin-counter-total" className="tabular-nums">
          {total}
        </span>
      </span>
      <span className="text-muted-foreground" aria-hidden="true">
        ·
      </span>
      <span className="text-muted-foreground">
        Brothers:{' '}
        <span
          data-testid="checkin-counter-brothers"
          className="font-medium text-foreground tabular-nums"
        >
          {counts.brothers}
        </span>
      </span>
      <span className="text-muted-foreground">
        Sisters:{' '}
        <span
          data-testid="checkin-counter-sisters"
          className="font-medium text-foreground tabular-nums"
        >
          {counts.sisters}
        </span>
      </span>
      <span className="text-muted-foreground">
        Not specified:{' '}
        <span
          data-testid="checkin-counter-not-specified"
          className="font-medium text-foreground tabular-nums"
        >
          {counts.notSpecified}
        </span>
      </span>
    </div>
  );
}
