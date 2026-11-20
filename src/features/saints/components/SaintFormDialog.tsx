import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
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
import type { TagRecord } from '@/features/tags/domain/tag';
import {
  SAINT_GENDER_LABELS,
  SAINT_GENDERS,
  saintInputSchema,
  type SaintInput,
  type SaintRecord,
} from '../domain/saint';
import { useCreateSaint, useUpdateSaint } from '../hooks/useSaints';

type SaintFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  saint?: SaintRecord | null;
  tags: TagRecord[];
};

export function SaintFormDialog({
  open,
  onOpenChange,
  saint = null,
  tags,
}: SaintFormDialogProps) {
  const isEditing = Boolean(saint);
  const missingLegacyGender = isEditing && saint?.gender === null;
  const createSaint = useCreateSaint();
  const updateSaint = useUpdateSaint();
  const pending = createSaint.isPending || updateSaint.isPending;
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);

  const form = useForm<SaintInput>({
    resolver: zodResolver(saintInputSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      gender: undefined,
      username: '',
      email: '',
      phone: '',
    },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        firstName: saint?.firstName ?? '',
        lastName: saint?.lastName ?? '',
        gender: saint?.gender ?? undefined,
        username: saint?.username ?? '',
        email: saint?.email ?? '',
        phone: saint?.phone ?? '',
      });
      setSelectedTagIds(saint?.tags.map((tag) => tag.id) ?? []);
    }
  }, [open, saint, form]);

  function toggleTag(tagId: string) {
    setSelectedTagIds((current) =>
      current.includes(tagId)
        ? current.filter((id) => id !== tagId)
        : [...current, tagId],
    );
  }

  async function onSubmit(values: SaintInput) {
    const payload = { ...values, tagIds: selectedTagIds };

    try {
      if (saint) {
        await updateSaint.mutateAsync({ id: saint.id, input: payload });
        toast.success('Saint updated.');
      } else {
        await createSaint.mutateAsync(payload);
        toast.success('Saint created.');
      }

      onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Could not save the saint.',
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit saint' : 'New saint'}</DialogTitle>
          <DialogDescription>
            Keep the directory current so attendance stays accurate.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          className="space-y-4"
        >
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <Controller
                name="firstName"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="saint-first-name">
                      First name
                    </FieldLabel>
                    <Input
                      {...field}
                      id="saint-first-name"
                      aria-invalid={fieldState.invalid}
                      autoComplete="off"
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />

              <Controller
                name="lastName"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="saint-last-name">Last name</FieldLabel>
                    <Input
                      {...field}
                      id="saint-last-name"
                      aria-invalid={fieldState.invalid}
                      autoComplete="off"
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
            </div>

            <Controller
              name="gender"
              control={form.control}
              render={({ field, fieldState }) => {
                const describedBy =
                  [
                    missingLegacyGender ? 'saint-gender-help' : null,
                    fieldState.invalid ? 'saint-gender-error' : null,
                  ]
                    .filter(Boolean)
                    .join(' ') || undefined;

                return (
                  <FieldSet
                    className="gap-2"
                    data-invalid={fieldState.invalid}
                  >
                    <FieldLegend variant="label" className="mb-0">
                      Gender
                    </FieldLegend>
                    <div className="grid grid-cols-2 gap-2">
                      {SAINT_GENDERS.map((value, index) => {
                        const id = `saint-gender-${value.toLowerCase()}`;
                        const checked = field.value === value;

                        return (
                          <div
                            key={value}
                            className={`flex min-h-12 items-center gap-2.5 rounded-md border px-3 transition-colors ${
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
                              value={value}
                              required
                              checked={checked}
                              onChange={() => field.onChange(value)}
                              onBlur={field.onBlur}
                              aria-invalid={fieldState.invalid}
                              aria-describedby={describedBy}
                              className="size-4 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                            />
                            <label
                              htmlFor={id}
                              className="flex flex-1 cursor-pointer items-center py-3 text-sm font-medium"
                            >
                              {SAINT_GENDER_LABELS[value]}
                            </label>
                          </div>
                        );
                      })}
                    </div>
                    {missingLegacyGender && (
                      <FieldDescription id="saint-gender-help">
                        This saint has no gender recorded yet. Choose Brother or
                        Sister to save changes.
                      </FieldDescription>
                    )}
                    {fieldState.invalid && (
                      <FieldError
                        id="saint-gender-error"
                        errors={[fieldState.error]}
                      />
                    )}
                  </FieldSet>
                );
              }}
            />

            <Controller
              name="username"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="saint-username">
                    Username (optional)
                  </FieldLabel>
                  <Input
                    {...field}
                    id="saint-username"
                    aria-invalid={fieldState.invalid}
                    autoComplete="off"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Controller
                name="email"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="saint-email">
                      Email (optional)
                    </FieldLabel>
                    <Input
                      {...field}
                      id="saint-email"
                      type="email"
                      aria-invalid={fieldState.invalid}
                      autoComplete="off"
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />

              <Controller
                name="phone"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="saint-phone">
                      Phone (optional)
                    </FieldLabel>
                    <Input
                      {...field}
                      id="saint-phone"
                      aria-invalid={fieldState.invalid}
                      autoComplete="off"
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
            </div>

            <Field>
              <FieldLabel>Tags</FieldLabel>
              {tags.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {tags.map((tag) => {
                    const selected = selectedTagIds.includes(tag.id);

                    return (
                      <Button
                        key={tag.id}
                        type="button"
                        size="sm"
                        variant={selected ? 'secondary' : 'outline'}
                        aria-pressed={selected}
                        onClick={() => toggleTag(tag.id)}
                      >
                        {tag.name}
                      </Button>
                    );
                  })}
                </div>
              ) : (
                <FieldDescription>
                  No tags exist yet. Create tags first to label this saint.
                </FieldDescription>
              )}
            </Field>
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
              {pending ? 'Saving…' : 'Save saint'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
