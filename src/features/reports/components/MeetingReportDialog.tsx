import { format, parseISO } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  attendanceModeLabel,
  formatMeetingDate,
} from '@/features/meetings/domain/meeting';
import {
  saintFullName,
  type SaintRecord,
} from '@/features/saints/domain/saint';
import { TagBadge } from '@/features/tags/components/TagBadge';
import {
  meetingAttendancePercentage,
  type ReportMeeting,
} from '../domain/report';

type MeetingReportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  meeting: ReportMeeting | null;
  saints: SaintRecord[];
  activeCount: number;
};

function formatConfirmedAt(iso: string): string {
  try {
    return format(parseISO(iso), 'PPp');
  } catch {
    return iso;
  }
}

export function MeetingReportDialog({
  open,
  onOpenChange,
  meeting,
  saints,
  activeCount,
}: MeetingReportDialogProps) {
  const isHeadcount = meeting?.attendanceMode === 'HEADCOUNT';
  const present = isHeadcount
    ? []
    : (meeting?.presentSaintIds ?? [])
        .map((saintId) => saints.find((saint) => saint.id === saintId))
        .filter((saint): saint is SaintRecord => Boolean(saint))
        .sort((left, right) => {
          const byLast = left.lastName.localeCompare(right.lastName);
          return byLast !== 0
            ? byLast
            : left.firstName.localeCompare(right.firstName);
        });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle>
              {meeting
                ? `Meeting on ${formatMeetingDate(meeting.date)}`
                : 'Meeting report'}
            </DialogTitle>
            {meeting && (
              <Badge variant="outline">
                {attendanceModeLabel(meeting.attendanceMode)}
              </Badge>
            )}
          </div>
          <DialogDescription>
            {meeting?.meetingTypeName ?? 'Attendance details'}
          </DialogDescription>
        </DialogHeader>

        {meeting && (
          <div className="space-y-4">
            <dl className="grid grid-cols-3 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Brothers</dt>
                <dd
                  data-testid="meeting-report-brothers"
                  className="text-lg font-semibold tabular-nums"
                >
                  {meeting.counts.brothers}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Sisters</dt>
                <dd
                  data-testid="meeting-report-sisters"
                  className="text-lg font-semibold tabular-nums"
                >
                  {meeting.counts.sisters}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Total</dt>
                <dd
                  data-testid="meeting-report-total"
                  className="text-lg font-semibold tabular-nums"
                >
                  {meeting.counts.total}
                </dd>
              </div>
            </dl>

            {isHeadcount ? (
              <div className="space-y-2 border-t pt-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Attendance</span>
                  <span
                    data-testid="meeting-report-percentage"
                    className="font-semibold"
                  >
                    {meetingAttendancePercentage(meeting, activeCount)}
                  </span>
                </div>
                {meeting.headcount && (
                  <p className="text-xs text-muted-foreground">
                    Confirmed by {meeting.headcount.confirmedByName} on{' '}
                    {formatConfirmedAt(meeting.headcount.confirmedAt)}
                  </p>
                )}
              </div>
            ) : (
              <>
                <dl className="grid grid-cols-3 gap-3 border-t pt-3 text-sm">
                  <div>
                    <dt className="text-muted-foreground">Not specified</dt>
                    <dd
                      data-testid="meeting-report-not-specified"
                      className="text-lg font-semibold tabular-nums"
                    >
                      {meeting.counts.notSpecified}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Active saints</dt>
                    <dd
                      data-testid="meeting-report-active-saints"
                      className="text-lg font-semibold tabular-nums"
                    >
                      {activeCount}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Attendance</dt>
                    <dd
                      data-testid="meeting-report-percentage"
                      className="text-lg font-semibold tabular-nums"
                    >
                      {meetingAttendancePercentage(meeting, activeCount)}
                    </dd>
                  </div>
                </dl>

                {present.length > 0 ? (
                  <ul
                    data-testid="meeting-report-saint-list"
                    className="space-y-2"
                  >
                    {present.map((saint) => (
                      <li
                        key={saint.id}
                        data-testid={`meeting-report-present-${saintFullName(saint)}`}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <span className="text-sm font-medium">
                          {saintFullName(saint)}
                        </span>
                        {!saint.isActive && (
                          <Badge variant="outline">Archived</Badge>
                        )}
                        {saint.tags.map((tag) => (
                          <TagBadge key={tag.id} tag={tag} />
                        ))}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No one was recorded present.
                  </p>
                )}
              </>
            )}
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
