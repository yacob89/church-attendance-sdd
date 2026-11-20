import { useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { Can } from '@/shared/auth/Can';
import { DeleteMeetingTypeDialog } from '../components/DeleteMeetingTypeDialog';
import { MeetingTypeFormDialog } from '../components/MeetingTypeFormDialog';
import { sortMeetingTypes, type MeetingTypeRecord } from '../domain/meetingType';
import {
  useMeetingTypes,
  useReactivateMeetingType,
  useRetireMeetingType,
} from '../hooks/useMeetingTypes';

export function MeetingTypesPage() {
  const { data: meetingTypes, isLoading, isError, error, refetch } =
    useMeetingTypes();
  const retireType = useRetireMeetingType();
  const reactivateType = useReactivateMeetingType();

  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MeetingTypeRecord | null>(null);
  const [deleting, setDeleting] = useState<MeetingTypeRecord | null>(null);

  const visibleMeetingTypes = sortMeetingTypes(
    meetingTypes ?? [],
    sortDirection,
  );

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(meetingType: MeetingTypeRecord) {
    setEditing(meetingType);
    setDialogOpen(true);
  }

  function toggleActive(meetingType: MeetingTypeRecord) {
    const mutation = meetingType.isActive ? retireType : reactivateType;
    const verb = meetingType.isActive ? 'retired' : 'reactivated';

    mutation.mutate(meetingType.id, {
      onSuccess: () => toast.success(`Meeting type ${verb}.`),
      onError: (mutationError) =>
        toast.error(
          mutationError instanceof Error
            ? mutationError.message
            : 'Could not update the meeting type.',
        ),
    });
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Meeting Types
          </h1>
          <p className="max-w-prose text-muted-foreground">
            Classify every meeting. Retired types cannot be chosen for new
            meetings but remain attached to existing ones.
          </p>
        </div>
        <Can>
          <Button data-testid="create-meeting-type" onClick={openCreate}>
            New meeting type
          </Button>
        </Can>
      </header>

      {isError ? (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-6">
            <p className="text-sm text-destructive">
              {error instanceof Error
                ? error.message
                : 'Could not load the meeting types.'}
            </p>
            <Button variant="outline" onClick={() => void refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="space-y-2" aria-label="Loading meeting types">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      ) : visibleMeetingTypes.length > 0 ? (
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
                  Name
                </SortableTableHead>
                <TableHead>Description</TableHead>
                <TableHead>Status</TableHead>
                <Can>
                  <TableHead className="text-right">Actions</TableHead>
                </Can>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleMeetingTypes.map((meetingType) => (
                <TableRow
                  key={meetingType.id}
                  data-testid={`meeting-type-row-${meetingType.name}`}
                >
                  <TableCell className="font-medium">
                    {meetingType.name}
                  </TableCell>
                  <TableCell className="max-w-md text-sm text-muted-foreground">
                    {meetingType.description ?? '—'}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={meetingType.isActive ? 'secondary' : 'outline'}
                    >
                      {meetingType.isActive ? 'Active' : 'Retired'}
                    </Badge>
                  </TableCell>
                  <Can>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Edit ${meetingType.name}`}
                          onClick={() => openEdit(meetingType)}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`${meetingType.isActive ? 'Retire' : 'Reactivate'} ${meetingType.name}`}
                          onClick={() => toggleActive(meetingType)}
                        >
                          {meetingType.isActive ? 'Retire' : 'Reactivate'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          aria-label={`Delete ${meetingType.name}`}
                          onClick={() => setDeleting(meetingType)}
                        >
                          Delete
                        </Button>
                      </div>
                    </TableCell>
                  </Can>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <Card>
          <CardContent className="space-y-3 py-10 text-center">
            <p className="text-sm text-muted-foreground">
              No meeting types yet. Add the first type to start scheduling
              meetings.
            </p>
            <Can>
              <Button variant="outline" onClick={openCreate}>
                Create the first meeting type
              </Button>
            </Can>
          </CardContent>
        </Card>
      )}

      <MeetingTypeFormDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) {
            setEditing(null);
          }
        }}
        meetingType={editing}
      />

      <DeleteMeetingTypeDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null);
          }
        }}
        meetingType={deleting}
      />
    </section>
  );
}
