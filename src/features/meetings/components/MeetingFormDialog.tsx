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
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { MeetingTypeRecord } from '@/features/meeting-types/domain/meetingType';
import {
  ATTENDANCE_MODE_LABELS,
  ATTENDANCE_MODES,
  meetingInputSchema,
  type AttendanceMode,
  type MeetingInput,
  type MeetingRecord,
  type ParsedMeetingInput,
} from '../domain/meeting';
import { useCreateMeeting, useUpdateMeeting } from '../hooks/useMeetings';

const ATTENDANCE_MODE_DESCRIPTIONS: Record<AttendanceMode, string> = {
  NAMED: 'Record individual saints present.',
  HEADCOUNT: 'Record brother and sister counts only.',
};

type MeetingFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  meeting?: MeetingRecord | null;
  meetingTypes: MeetingTypeRecord[];
};

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function MeetingFormDialog({
  open,
  onOpenChange,
  meeting = null,
  meetingTypes,
}: MeetingFormDialogProps) {
  const isEditing = Boolean(meeting);
  const createMeeting = useCreateMeeting();
  const updateMeeting = useUpdateMeeting();
  const pending = createMeeting.isPending || updateMeeting.isPending;
  const activeTypes = meetingTypes.filter((type) => type.isActive);

  const form = useForm<MeetingInput, unknown, ParsedMeetingInput>({
    resolver: zodResolver(meetingInputSchema),
    defaultValues: {
      meetingTypeId: '',
      date: today(),
      notes: '',
      attendanceMode: 'NAMED',
    },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        meetingTypeId: meeting?.meetingTypeId ?? '',
        date: meeting?.date ?? today(),
        notes: meeting?.notes ?? '',
        attendanceMode: meeting?.attendanceMode ?? 'NAMED',
      });
    }
  }, [open, meeting, form]);

  async function onSubmit(values: ParsedMeetingInput) {
    try {
      if (meeting) {
        await updateMeeting.mutateAsync({ id: meeting.id, input: values });
        toast.success('Meeting updated.');
      } else {
        await createMeeting.mutateAsync(values);
        toast.success('Meeting created.');
      }

      onOpenChange(false);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Could not save the meeting.';

      if (meeting && values.attendanceMode !== meeting.attendanceMode) {
        form.setError('attendanceMode', { message });
      }

      toast.error(message);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isEditing ? 'Edit meeting' : 'New meeting'}
          </DialogTitle>
          <DialogDescription>
            Every meeting belongs to one active meeting type.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FieldGroup>
            <Controller
              name="meetingTypeId"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="meeting-type">Meeting type</FieldLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={activeTypes.length === 0}
                  >
                    <SelectTrigger
                      id="meeting-type"
                      className="w-full"
                      aria-invalid={fieldState.invalid}
                    >
                      <SelectValue placeholder="Choose a meeting type" />
                    </SelectTrigger>
                    <SelectContent>
                      {activeTypes.map((type) => (
                        <SelectItem key={type.id} value={type.id}>
                          {type.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {activeTypes.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      Create an active meeting type before scheduling a meeting.
                    </p>
                  )}
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <Controller
              name="date"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="meeting-date">Date</FieldLabel>
                  <Input
                    {...field}
                    id="meeting-date"
                    type="date"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <Controller
              name="attendanceMode"
              control={form.control}
              render={({ field, fieldState }) => {
                const modeValue = field.value ?? 'NAMED';
                const describedBy =
                  [
                    meeting?.recorded ? 'meeting-mode-recorded-help' : null,
                    fieldState.invalid ? 'meeting-mode-error' : null,
                  ]
                    .filter(Boolean)
                    .join(' ') || undefined;

                return (
                  <FieldSet
                    className="gap-2"
                    data-invalid={fieldState.invalid}
                  >
                    <FieldLegend variant="label" className="mb-0">
                      Attendance mode
                    </FieldLegend>
                    <div className="grid grid-cols-2 gap-2">
                      {ATTENDANCE_MODES.map((mode, index) => {
                        const id = `meeting-mode-${mode.toLowerCase()}`;
                        const checked = modeValue === mode;

                        return (
                          <div
                            key={mode}
                            className={`flex min-h-12 items-start gap-2.5 rounded-md border px-3 py-2.5 transition-colors ${
                              checked
                                ? 'border-primary bg-primary/5'
                                : fieldState.invalid
                                  ? 'border-destructive'
                                  : 'border-input hover:bg-muted/50'
                            }`}
                          >
                            <input
                              ref={index === 0 ? field.ref : undefined}
                              type="radio"
                              id={id}
                              name={field.name}
                              value={mode}
                              checked={checked}
                              onChange={() => {
                                field.onChange(mode);
                                form.clearErrors('attendanceMode');
                              }}
                              onBlur={field.onBlur}
                              aria-invalid={fieldState.invalid}
                              aria-describedby={describedBy}
                              className="mt-0.5 size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                            />
                            <label
                              htmlFor={id}
                              className="flex flex-1 cursor-pointer flex-col gap-0.5 text-sm"
                            >
                              <span className="font-medium">
                                {ATTENDANCE_MODE_LABELS[mode]}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {ATTENDANCE_MODE_DESCRIPTIONS[mode]}
                              </span>
                            </label>
                          </div>
                        );
                      })}
                    </div>
                    {meeting?.recorded && (
                      <FieldDescription id="meeting-mode-recorded-help">
                        Attendance is already recorded for this meeting. Clear
                        the recorded attendance before changing modes.
                      </FieldDescription>
                    )}
                    {fieldState.invalid && (
                      <FieldError
                        id="meeting-mode-error"
                        errors={[fieldState.error]}
                      />
                    )}
                  </FieldSet>
                );
              }}
            />

            <Controller
              name="notes"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="meeting-notes">
                    Notes (optional)
                  </FieldLabel>
                  <Textarea
                    {...field}
                    id="meeting-notes"
                    rows={3}
                    aria-invalid={fieldState.invalid}
                    placeholder="Theme, location, or anything worth remembering"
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
            <Button
              type="submit"
              disabled={pending || activeTypes.length === 0}
            >
              {pending ? 'Saving…' : 'Save meeting'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
