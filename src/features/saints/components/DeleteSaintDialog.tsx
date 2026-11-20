import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { RepositoryError } from '@/shared/data/errors';
import { saintFullName, type SaintRecord } from '../domain/saint';
import { useArchiveSaint, useDeleteSaint } from '../hooks/useSaints';

type DeleteSaintDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  saint: SaintRecord | null;
};

export function DeleteSaintDialog({
  open,
  onOpenChange,
  saint,
}: DeleteSaintDialogProps) {
  const deleteSaint = useDeleteSaint();
  const archiveSaint = useArchiveSaint();
  const [blockedMessage, setBlockedMessage] = useState<string | null>(null);
  const pending = deleteSaint.isPending || archiveSaint.isPending;

  useEffect(() => {
    if (open) {
      setBlockedMessage(null);
    }
  }, [open, saint]);

  async function handleDelete() {
    if (!saint) {
      return;
    }

    setBlockedMessage(null);

    try {
      await deleteSaint.mutateAsync(saint.id);
      toast.success('Saint deleted.');
      onOpenChange(false);
    } catch (error) {
      if (error instanceof RepositoryError && error.code === 'HAS_ATTENDANCE') {
        setBlockedMessage(error.message);
        return;
      }

      toast.error(
        error instanceof Error
          ? error.message
          : 'Could not delete the saint.',
      );
    }
  }

  async function handleArchive() {
    if (!saint) {
      return;
    }

    try {
      await archiveSaint.mutateAsync(saint.id);
      toast.success('Saint archived.');
      onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Could not archive the saint.',
      );
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {saint ? `Delete ${saintFullName(saint)}?` : 'Delete saint?'}
          </AlertDialogTitle>
          <AlertDialogDescription>
            Deleting removes the saint permanently. Saints with attendance
            history can be archived instead, which keeps their records.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {blockedMessage && (
          <div
            role="alert"
            className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          >
            {blockedMessage}
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          {blockedMessage ? (
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => void handleArchive()}
            >
              Archive instead
            </Button>
          ) : (
            <Button
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={() => void handleDelete()}
            >
              {deleteSaint.isPending ? 'Deleting…' : 'Delete'}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
