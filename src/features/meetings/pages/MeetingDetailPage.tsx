import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { AttendanceDialog } from '@/features/attendance/components/AttendanceDialog';
import { useAttendance } from '@/features/attendance/hooks/useAttendance';
import { useMeetingTypes } from '@/features/meeting-types/hooks/useMeetingTypes';
import { saintFullName, type SaintRecord } from '@/features/saints/domain/saint';
import { useSaints } from '@/features/saints/hooks/useSaints';
import { TagBadge } from '@/features/tags/components/TagBadge';
import { Can } from '@/shared/auth/Can';
import { DeleteMeetingDialog } from '../components/DeleteMeetingDialog';
import { MeetingFormDialog } from '../components/MeetingFormDialog';
import { formatMeetingDate } from '../domain/meeting';
import { useMeeting } from '../hooks/useMeetings';

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[140px_1fr]">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm">{value}</dd>
    </div>
  );
}

export function MeetingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: meeting, isLoading, isError, error } = useMeeting(id);
  const { data: meetingTypes = [] } = useMeetingTypes();
  const { data: saints = [] } = useSaints();
  const {
    data: attendanceSnapshot,
    isLoading: attendanceLoading,
  } = useAttendance(meeting?.id);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [attendanceOpen, setAttendanceOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (isError || !meeting) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">
          Meeting not found
        </h1>
        <p className="text-muted-foreground">
          {isError && error instanceof Error
            ? error.message
            : 'This meeting may have been deleted.'}
        </p>
        <Button asChild variant="outline">
          <Link to="/meetings">Back to meetings</Link>
        </Button>
      </section>
    );
  }

  const dateLabel = formatMeetingDate(meeting.date);
  const presentSaints = (attendanceSnapshot?.presentSaintIds ?? [])
    .map((saintId) => saints.find((saint) => saint.id === saintId))
    .filter((saint): saint is SaintRecord => Boolean(saint));
  const presentCount = presentSaints.length;
  const recorded = Boolean(attendanceSnapshot?.recordedAt);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Link
            to="/meetings"
            className="text-sm text-muted-foreground hover:underline"
          >
            ← Meetings
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">
              Meeting on {dateLabel}
            </h1>
            <Badge variant={meeting.recorded ? 'secondary' : 'outline'}>
              {meeting.recorded ? 'Attendance recorded' : 'Not recorded'}
            </Badge>
          </div>
        </div>

        <Can>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              Edit
            </Button>
            <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
              Delete
            </Button>
          </div>
        </Can>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Meeting details</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="space-y-3">
            <DetailRow
              label="Type"
              value={`${meeting.meetingTypeName ?? 'Unknown type'}${
                meeting.meetingTypeActive ? '' : ' (retired)'
              }`}
            />
            <DetailRow label="Date" value={dateLabel} />
            <DetailRow label="Notes" value={meeting.notes ?? '—'} />
            <DetailRow
              label="Attendance"
              value={meeting.recorded ? 'Recorded' : 'Not recorded'}
            />
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle>Attendance</CardTitle>
          <Can>
            <Button
              data-testid="record-attendance"
              variant="outline"
              size="sm"
              disabled={attendanceLoading}
              onClick={() => setAttendanceOpen(true)}
            >
              {recorded ? 'Edit attendance' : 'Record attendance'}
            </Button>
          </Can>
        </CardHeader>
        <CardContent className="space-y-3">
          {attendanceLoading ? (
            <p className="text-sm text-muted-foreground">
              Loading attendance…
            </p>
          ) : (
            <>
              <p data-testid="attendance-status" className="text-sm">
                {recorded
                  ? `Recorded · ${presentCount} present`
                  : 'Not recorded'}
              </p>

              {presentSaints.length > 0 ? (
                <ul
                  data-testid="attendance-present-list"
                  className="space-y-2"
                >
                  {presentSaints.map((saint) => (
                    <li
                      key={saint.id}
                      data-testid={`present-saint-${saintFullName(saint)}`}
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
                  {recorded
                    ? 'No one was recorded present.'
                    : 'Record who attended this meeting.'}
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <AttendanceDialog
        open={attendanceOpen}
        onOpenChange={setAttendanceOpen}
        meetingId={meeting.id}
        saints={saints}
        snapshot={attendanceSnapshot}
      />

      <MeetingFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        meeting={meeting}
        meetingTypes={meetingTypes}
      />

      <DeleteMeetingDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        meeting={meeting}
        onDeleted={() => navigate('/meetings')}
      />
    </section>
  );
}
