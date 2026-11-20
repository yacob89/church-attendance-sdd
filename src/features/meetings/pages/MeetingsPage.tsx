import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  SortableTableHead,
  type SortDirection,
  toggleSortDirection,
} from '@/components/ui/sortable-table-head';
import { useMeetingTypes } from '@/features/meeting-types/hooks/useMeetingTypes';
import { Can } from '@/shared/auth/Can';
import { DeleteMeetingDialog } from '../components/DeleteMeetingDialog';
import { MeetingFormDialog } from '../components/MeetingFormDialog';
import {
  attendanceModeLabel,
  filterMeetings,
  formatMeetingDate,
  sortMeetings,
  type MeetingRecord,
} from '../domain/meeting';
import { useMeetings } from '../hooks/useMeetings';

export function MeetingsPage() {
  const { data: meetings, isLoading, isError, error, refetch } = useMeetings();
  const { data: meetingTypes = [] } = useMeetingTypes();

  const [typeFilter, setTypeFilter] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MeetingRecord | null>(null);
  const [deleting, setDeleting] = useState<MeetingRecord | null>(null);

  const filteredMeetings = filterMeetings(meetings ?? [], {
    meetingTypeId: typeFilter === 'all' ? undefined : typeFilter,
    from: from || undefined,
    to: to || undefined,
  });
  const visibleMeetings = sortMeetings(filteredMeetings, sortDirection);
  const hasFilters = typeFilter !== 'all' || Boolean(from) || Boolean(to);

  function clearFilters() {
    setTypeFilter('all');
    setFrom('');
    setTo('');
  }

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(meeting: MeetingRecord) {
    setEditing(meeting);
    setDialogOpen(true);
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Meetings</h1>
          <p className="max-w-prose text-muted-foreground">
            Every meeting is dated and classified by a meeting type.
            Attendance is recorded from the meeting detail page.
          </p>
        </div>
        <Can>
          <Button data-testid="create-meeting" onClick={openCreate}>
            New meeting
          </Button>
        </Can>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label
            htmlFor="meeting-type-filter"
            className="text-sm text-muted-foreground"
          >
            Type
          </label>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger id="meeting-type-filter" className="w-48">
              <SelectValue placeholder="All types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              {meetingTypes.map((type) => (
                <SelectItem key={type.id} value={type.id}>
                  {type.name}
                  {!type.isActive ? ' (retired)' : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <label htmlFor="meeting-from" className="text-sm text-muted-foreground">
            From
          </label>
          <Input
            id="meeting-from"
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            className="w-40"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="meeting-to" className="text-sm text-muted-foreground">
            To
          </label>
          <Input
            id="meeting-to"
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
            className="w-40"
          />
        </div>

        {hasFilters && (
          <Button type="button" variant="ghost" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>

      {isError ? (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-6">
            <p className="text-sm text-destructive">
              {error instanceof Error
                ? error.message
                : 'Could not load the meetings.'}
            </p>
            <Button variant="outline" onClick={() => void refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="space-y-2" aria-label="Loading meetings">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      ) : visibleMeetings.length > 0 ? (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <SortableTableHead
                  direction={sortDirection}
                  onToggle={() =>
                    setSortDirection((current) => toggleSortDirection(current))
                  }
                >
                  Date
                </SortableTableHead>
                <TableHead>Type</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead>Notes</TableHead>
                <TableHead>Attendance</TableHead>
                <Can>
                  <TableHead className="text-right">Actions</TableHead>
                </Can>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleMeetings.map((meeting) => {
                const dateLabel = formatMeetingDate(meeting.date);

                return (
                  <TableRow
                    key={meeting.id}
                    data-testid={`meeting-row-${meeting.date}-${meeting.meetingTypeName ?? 'unknown'}`}
                  >
                    <TableCell>
                      <Link
                        to={`/meetings/${meeting.id}`}
                        className="font-medium hover:underline"
                      >
                        {dateLabel}
                      </Link>
                    </TableCell>
                    <TableCell>
                      {meeting.meetingTypeName ?? 'Unknown type'}
                      {!meeting.meetingTypeActive && (
                        <span className="text-muted-foreground"> (retired)</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {attendanceModeLabel(meeting.attendanceMode)}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-sm text-muted-foreground">
                      {meeting.notes ?? '—'}
                    </TableCell>
                    <TableCell>
                      {meeting.attendanceMode === 'HEADCOUNT' ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant={meeting.recorded ? 'secondary' : 'outline'}
                          >
                            {meeting.recorded && meeting.headcount
                              ? `Recorded · ${meeting.headcount.total} total`
                              : 'Not recorded'}
                          </Badge>
                          {meeting.recorded && meeting.headcount && (
                            <span className="text-xs text-muted-foreground">
                              {meeting.headcount.brothers} brothers ·{' '}
                              {meeting.headcount.sisters} sisters
                            </span>
                          )}
                        </div>
                      ) : (
                        <Badge
                          variant={meeting.recorded ? 'secondary' : 'outline'}
                        >
                          {meeting.recorded
                            ? `Recorded · ${meeting.presentCount} present`
                            : 'Not recorded'}
                        </Badge>
                      )}
                    </TableCell>
                    <Can>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Edit meeting ${dateLabel}`}
                            onClick={() => openEdit(meeting)}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive"
                            aria-label={`Delete meeting ${dateLabel}`}
                            onClick={() => setDeleting(meeting)}
                          >
                            Delete
                          </Button>
                        </div>
                      </TableCell>
                    </Can>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <Card>
          <CardContent className="space-y-3 py-10 text-center">
            <p className="text-sm text-muted-foreground">
              {hasFilters
                ? 'No meetings match the current filters.'
                : 'No meetings yet. Create the first meeting.'}
            </p>
            {hasFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : (
              <Can>
                <Button variant="outline" onClick={openCreate}>
                  Create the first meeting
                </Button>
              </Can>
            )}
          </CardContent>
        </Card>
      )}

      <MeetingFormDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) {
            setEditing(null);
          }
        }}
        meeting={editing}
        meetingTypes={meetingTypes}
      />

      <DeleteMeetingDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null);
          }
        }}
        meeting={deleting}
      />
    </section>
  );
}
