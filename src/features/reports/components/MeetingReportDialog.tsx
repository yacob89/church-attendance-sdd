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
import { formatMeetingDate } from '@/features/meetings/domain/meeting';
import {
  saintFullName,
  type SaintRecord,
} from '@/features/saints/domain/saint';
import { TagBadge } from '@/features/tags/components/TagBadge';
import {
  attendancePercentage,
  type ReportMeeting,
} from '../domain/report';

type MeetingReportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  meeting: ReportMeeting | null;
  saints: SaintRecord[];
  activeCount: number;
};

export function MeetingReportDialog({
  open,
  onOpenChange,
  meeting,
  saints,
  activeCount,
}: MeetingReportDialogProps) {
  const present = (meeting?.presentSaintIds ?? [])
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
          <DialogTitle>
            {meeting
              ? `Meeting on ${formatMeetingDate(meeting.date)}`
              : 'Meeting report'}
          </DialogTitle>
          <DialogDescription>
            {meeting?.meetingTypeName ?? 'Attendance details'}
          </DialogDescription>
        </DialogHeader>

        {meeting && (
          <div className="space-y-4">
            <dl className="grid grid-cols-3 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Present</dt>
                <dd className="text-lg font-semibold">{present.length}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Active saints</dt>
                <dd className="text-lg font-semibold">{activeCount}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Attendance</dt>
                <dd className="text-lg font-semibold">
                  {attendancePercentage(present.length, activeCount)}
                </dd>
              </div>
            </dl>

            {present.length > 0 ? (
              <ul className="space-y-2">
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
