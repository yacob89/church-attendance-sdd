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
import { formatMeetingDate, type MeetingRecord } from '../domain/meeting';
import { useDeleteMeeting } from '../hooks/useMeetings';

type DeleteMeetingDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  meeting: MeetingRecord | null;
  onDeleted?: () => void;
};

export function DeleteMeetingDialog({
  open,
  onOpenChange,
  meeting,
  onDeleted,
}: DeleteMeetingDialogProps) {
  const deleteMeeting = useDeleteMeeting();

  async function handleDelete() {
    if (!meeting) {
      return;
    }

    try {
      await deleteMeeting.mutateAsync(meeting.id);
      toast.success('Meeting and its attendance were deleted.');
      onOpenChange(false);
      onDeleted?.();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Could not delete the meeting.',
      );
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Delete the {meeting ? formatMeetingDate(meeting.date) : ''} meeting?
          </AlertDialogTitle>
          <AlertDialogDescription>
            {meeting?.attendanceMode === 'HEADCOUNT'
              ? 'This also deletes the confirmed headcount for the meeting. This cannot be undone.'
              : 'This also deletes every attendance record for the meeting. This cannot be undone.'}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteMeeting.isPending}>
            Cancel
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            disabled={deleteMeeting.isPending}
            onClick={() => void handleDelete()}
          >
            {deleteMeeting.isPending ? 'Deleting…' : 'Delete'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
