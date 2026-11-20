import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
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
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  meetingTypeInputSchema,
  type MeetingTypeInput,
  type MeetingTypeRecord,
} from '../domain/meetingType';
import {
  useCreateMeetingType,
  useUpdateMeetingType,
} from '../hooks/useMeetingTypes';

type MeetingTypeFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  meetingType?: MeetingTypeRecord | null;
};

export function MeetingTypeFormDialog({
  open,
  onOpenChange,
  meetingType = null,
}: MeetingTypeFormDialogProps) {
  const isEditing = Boolean(meetingType);
  const createType = useCreateMeetingType();
  const updateType = useUpdateMeetingType();
  const pending = createType.isPending || updateType.isPending;

  const form = useForm<MeetingTypeInput>({
    resolver: zodResolver(meetingTypeInputSchema),
    defaultValues: { name: '', description: '' },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        name: meetingType?.name ?? '',
        description: meetingType?.description ?? '',
      });
    }
  }, [open, meetingType, form]);

  async function onSubmit(values: MeetingTypeInput) {
    try {
      if (meetingType) {
        await updateType.mutateAsync({ id: meetingType.id, input: values });
        toast.success('Meeting type updated.');
      } else {
        await createType.mutateAsync(values);
        toast.success('Meeting type created.');
      }

      onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Could not save the meeting type.',
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isEditing ? 'Edit meeting type' : 'New meeting type'}
          </DialogTitle>
          <DialogDescription>
            Meeting types classify every meeting, such as Lord&apos;s Table,
            Prayer, or Youth.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FieldGroup>
            <Controller
              name="name"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="meeting-type-name">Name</FieldLabel>
                  <Input
                    {...field}
                    id="meeting-type-name"
                    aria-invalid={fieldState.invalid}
                    placeholder="Lord's Table"
                    autoComplete="off"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <Controller
              name="description"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="meeting-type-description">
                    Description (optional)
                  </FieldLabel>
                  <Textarea
                    {...field}
                    id="meeting-type-description"
                    aria-invalid={fieldState.invalid}
                    rows={3}
                    placeholder="Sunday morning gathering"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
          </FieldGroup>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? 'Saving…' : 'Save meeting type'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
