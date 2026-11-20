import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { TagBadge } from '@/features/tags/components/TagBadge';
import {
  saintFullName,
  type SaintRecord,
} from '@/features/saints/domain/saint';
import {
  selectableSaints,
  type AttendanceSnapshot,
} from '../domain/attendance';
import { useSaveAttendance } from '../hooks/useAttendance';

type AttendanceDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  meetingId: string;
  saints: SaintRecord[];
  snapshot: AttendanceSnapshot | undefined;
};

export function AttendanceDialog({
  open,
  onOpenChange,
  meetingId,
  saints,
  snapshot,
}: AttendanceDialogProps) {
  const saveAttendance = useSaveAttendance(meetingId);
  const [selected, setSelected] = useState<string[]>([]);
  const activeSaints = selectableSaints(saints);

  useEffect(() => {
    if (open) {
      setSelected(snapshot?.presentSaintIds ?? []);
    }
  }, [open, snapshot]);

  function toggleSaint(saintId: string) {
    setSelected((current) =>
      current.includes(saintId)
        ? current.filter((id) => id !== saintId)
        : [...current, saintId],
    );
  }

  async function handleSave() {
    try {
      await saveAttendance.mutateAsync(selected);
      toast.success(
        selected.length === 0
          ? 'Attendance recorded with zero present.'
          : 'Attendance saved.',
      );
      onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Could not save attendance.',
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {snapshot?.recordedAt ? 'Edit attendance' : 'Record attendance'}
          </DialogTitle>
          <DialogDescription>
            Select every active saint who was present. Archived saints stay in
            past attendance but cannot be added to new records.
          </DialogDescription>
        </DialogHeader>

        {activeSaints.length > 0 ? (
          <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
            {activeSaints.map((saint) => {
              const isSelected = selected.includes(saint.id);
              const name = saintFullName(saint);

              return (
                <div
                  key={saint.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-medium">{name}</p>
                    {saint.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {saint.tags.map((tag) => (
                          <TagBadge key={tag.id} tag={tag} />
                        ))}
                      </div>
                    )}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={isSelected ? 'secondary' : 'outline'}
                    aria-pressed={isSelected}
                    aria-label={`${isSelected ? 'Mark absent' : 'Mark present'} ${name}`}
                    onClick={() => toggleSaint(saint.id)}
                  >
                    {isSelected ? 'Present' : 'Absent'}
                  </Button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            There are no active saints to select. Restore a saint or add one to
            the directory.
          </p>
        )}

        <p className="text-sm text-muted-foreground">
          {selected.length} selected. Saving with none selected still marks the
          meeting as recorded.
        </p>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={saveAttendance.isPending}
            onClick={() => void handleSave()}
          >
            {saveAttendance.isPending ? 'Saving…' : 'Save attendance'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
