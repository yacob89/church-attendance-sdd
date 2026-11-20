import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { useMeetingTypes } from '@/features/meeting-types/hooks/useMeetingTypes';
import {
  attendanceModeLabel,
  formatMeetingDate,
} from '@/features/meetings/domain/meeting';
import { saintFullName } from '@/features/saints/domain/saint';
import { MeetingReportDialog } from '../components/MeetingReportDialog';
import {
  averageAttendancePercentage,
  buildReport,
  meetingAttendancePercentage,
  perSaintHistory,
  type ReportMeeting,
} from '../domain/report';
import { useReports } from '../hooks/useReports';

function SummaryCard({
  label,
  value,
  testId,
}: {
  label: string;
  value: string | number;
  testId: string;
}) {
  return (
    <Card>
      <CardContent className="space-y-1 py-4">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p data-testid={testId} className="text-2xl font-semibold">
          {value}
        </p>
      </CardContent>
    </Card>
  );
}

export function ReportsPage() {
  const { data, isLoading, isError, error, refetch } = useReports();
  const { data: meetingTypes = [] } = useMeetingTypes();

  const [typeFilter, setTypeFilter] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [selectedSaintId, setSelectedSaintId] = useState('');
  const [viewing, setViewing] = useState<ReportMeeting | null>(null);

  const meetings = data?.meetings ?? [];
  const saints = data?.saints ?? [];
  const report = buildReport(meetings, saints, {
    meetingTypeId: typeFilter === 'all' ? undefined : typeFilter,
    from: from || undefined,
    to: to || undefined,
  });
  const average = averageAttendancePercentage(
    report.recorded,
    report.activeCount,
  );
  const selectedSaint = saints.find(
    (saint) => saint.id === selectedSaintId,
  );
  const history = selectedSaintId
    ? perSaintHistory(report.recorded, selectedSaintId)
    : null;
  const hasFilters = typeFilter !== 'all' || Boolean(from) || Boolean(to);

  function clearFilters() {
    setTypeFilter('all');
    setFrom('');
    setTo('');
  }

  return (
    <section className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
        <p className="max-w-prose text-muted-foreground">
          Attendance percentages use the current active roster for named
          meetings only. Unrecorded and headcount meetings are excluded from
          percentage aggregates.
        </p>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label
            htmlFor="report-type-filter"
            className="text-sm text-muted-foreground"
          >
            Meeting type
          </label>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger id="report-type-filter" className="w-48">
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
          <label htmlFor="report-from" className="text-sm text-muted-foreground">
            From
          </label>
          <Input
            id="report-from"
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            className="w-40"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="report-to" className="text-sm text-muted-foreground">
            To
          </label>
          <Input
            id="report-to"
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
                : 'Could not load the reports.'}
            </p>
            <Button variant="outline" onClick={() => void refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="space-y-3" aria-label="Loading reports">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <SummaryCard
              label="Active saints"
              value={report.activeCount}
              testId="report-active-saints"
            />
            <SummaryCard
              label="Recorded meetings"
              value={report.recorded.length}
              testId="report-recorded-count"
            />
            <SummaryCard
              label="Average attendance"
              value={average}
              testId="report-average"
            />
          </div>

          {report.unrecordedCount > 0 && (
            <p
              data-testid="reports-unrecorded-note"
              className="text-sm text-muted-foreground"
            >
              {report.unrecordedCount} meeting
              {report.unrecordedCount === 1 ? '' : 's'} in range{' '}
              {report.unrecordedCount === 1 ? 'is' : 'are'} not recorded and{' '}
              {report.unrecordedCount === 1 ? 'is' : 'are'} excluded from
              attendance percentages.
            </p>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Meeting reports</CardTitle>
            </CardHeader>
            <CardContent>
              {report.recorded.length > 0 ? (
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Meeting reports"
                  className="overflow-x-auto"
                >
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Mode</TableHead>
                        <TableHead>Brothers</TableHead>
                        <TableHead>Sisters</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Active saints</TableHead>
                        <TableHead>Attendance</TableHead>
                        <TableHead className="text-right">Details</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {report.recorded.map((meeting) => {
                        const isHeadcount =
                          meeting.attendanceMode === 'HEADCOUNT';

                        return (
                          <TableRow
                            key={meeting.id}
                            data-testid={`reports-meeting-row-${meeting.date}`}
                          >
                            <TableCell>
                              {formatMeetingDate(meeting.date)}
                            </TableCell>
                            <TableCell>
                              {meeting.meetingTypeName ?? 'Unknown type'}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">
                                {attendanceModeLabel(meeting.attendanceMode)}
                              </Badge>
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {meeting.counts.brothers}
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {meeting.counts.sisters}
                            </TableCell>
                            <TableCell className="font-medium tabular-nums">
                              {meeting.counts.total}
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {isHeadcount ? '—' : report.activeCount}
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {meetingAttendancePercentage(
                                meeting,
                                report.activeCount,
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`View report for ${formatMeetingDate(
                                  meeting.date,
                                )}`}
                                onClick={() => setViewing(meeting)}
                              >
                                View
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No recorded meetings match the current filters.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Attendance trend</CardTitle>
            </CardHeader>
            <CardContent>
              {report.trend.length > 0 ? (
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Attendance trend"
                  className="overflow-x-auto"
                >
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Mode</TableHead>
                        <TableHead>Brothers</TableHead>
                        <TableHead>Sisters</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Attendance</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {report.trend.map((row) => (
                        <TableRow
                          key={row.id}
                          data-testid={`reports-trend-row-${row.date}`}
                        >
                          <TableCell>{formatMeetingDate(row.date)}</TableCell>
                          <TableCell>{row.meetingTypeName}</TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {attendanceModeLabel(row.mode)}
                            </Badge>
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {row.brothers}
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {row.sisters}
                          </TableCell>
                          <TableCell className="font-medium tabular-nums">
                            {row.total}
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {row.percentage}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No recorded meetings in this range.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Saint attendance history</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Select
                value={selectedSaintId || undefined}
                onValueChange={setSelectedSaintId}
              >
                <SelectTrigger
                  id="saint-history-select"
                  className="w-64"
                  aria-label="Saint"
                >
                  <SelectValue placeholder="Choose a saint" />
                </SelectTrigger>
                <SelectContent>
                  {saints.map((saint) => (
                    <SelectItem key={saint.id} value={saint.id}>
                      {saintFullName(saint)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {!selectedSaintId || !history || !selectedSaint ? (
                <p className="text-sm text-muted-foreground">
                  Choose a saint to see the meetings they attended.
                </p>
              ) : (
                <>
                  <p
                    data-testid="saint-history-count"
                    className="text-sm font-medium"
                  >
                    {saintFullName(selectedSaint)} attended {history.count}{' '}
                    meeting{history.count === 1 ? '' : 's'} in this range.
                  </p>
                  {history.meetings.length > 0 ? (
                    <ul className="space-y-2">
                      {history.meetings.map((meeting) => (
                        <li
                          key={meeting.id}
                          data-testid={`saint-history-row-${meeting.date}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm"
                        >
                          <span>{formatMeetingDate(meeting.date)}</span>
                          <span className="text-muted-foreground">
                            {meeting.meetingTypeName ?? 'Unknown type'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No recorded attendance for this saint in the current
                      filters.
                    </p>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <MeetingReportDialog
        open={Boolean(viewing)}
        onOpenChange={(open) => {
          if (!open) {
            setViewing(null);
          }
        }}
        meeting={viewing}
        saints={saints}
        activeCount={report.activeCount}
      />
    </section>
  );
}
