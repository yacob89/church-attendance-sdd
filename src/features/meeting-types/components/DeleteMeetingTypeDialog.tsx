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
import type { MeetingTypeRecord } from '../domain/meetingType';
import {
  useDeleteMeetingType,
  useRetireMeetingType,
} from '../hooks/useMeetingTypes';

type DeleteMeetingTypeDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  meetingType: MeetingTypeRecord | null;
};

export function DeleteMeetingTypeDialog({
  open,
  onOpenChange,
  meetingType,
}: DeleteMeetingTypeDialogProps) {
  const deleteType = useDeleteMeetingType();
  const retireType = useRetireMeetingType();
  const [blockedMessage, setBlockedMessage] = useState<string | null>(null);
  const pending = deleteType.isPending || retireType.isPending;

  useEffect(() => {
    if (open) {
      setBlockedMessage(null);
    }
  }, [open, meetingType]);

  async function handleDelete() {
    if (!meetingType) {
      return;
    }

    setBlockedMessage(null);

    try {
      await deleteType.mutateAsync(meetingType.id);
      toast.success('Meeting type deleted.');
      onOpenChange(false);
    } catch (error) {
      if (error instanceof RepositoryError && error.code === 'HAS_MEETINGS') {
        setBlockedMessage(error.message);
        return;
      }

      toast.error(
        error instanceof Error
          ? error.message
          : 'Could not delete the meeting type.',
      );
    }
  }

  async function handleRetire() {
    if (!meetingType) {
      return;
    }

    try {
      await retireType.mutateAsync(meetingType.id);
      toast.success('Meeting type retired.');
      onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Could not retire the meeting type.',
      );
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Delete {meetingType?.name ?? 'this meeting type'}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            A type that is already used by meetings cannot be deleted. Retire
            it instead to keep historical meetings intact.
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
              onClick={() => void handleRetire()}
            >
              Retire instead
            </Button>
          ) : (
            <Button
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={() => void handleDelete()}
            >
              {deleteType.isPending ? 'Deleting…' : 'Delete'}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
