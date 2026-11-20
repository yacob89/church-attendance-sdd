import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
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
  SAINT_GENDER_LABELS,
  SAINT_GENDERS,
  saintFullName,
  saintInputSchema,
  type SaintRecord,
} from '@/features/saints/domain/saint';
import type { SaintWriteInput } from '@/features/saints/api';
import { TagBadge } from '@/features/tags/components/TagBadge';
import type { TagRecord } from '@/features/tags/domain/tag';
import { createSaintSearchIndex } from '../domain/searchSaints';

const visitorSchema = saintInputSchema.pick({
  firstName: true,
  lastName: true,
  gender: true,
});

type VisitorFormInput = z.infer<typeof visitorSchema>;

export type QuickAddVisitorDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialQuery?: string;
  activeSaints: SaintRecord[];
  tags: TagRecord[];
  createSaint: (input: SaintWriteInput) => Promise<SaintRecord>;
  onCreatedAndMarkPresent: (saint: SaintRecord) => void;
  onSelectExistingSaint: (saint: SaintRecord) => void;
};

function splitInitialQuery(query: string): {
  firstName: string;
  lastName: string;
} {
  const trimmed = query.trim();
  if (!trimmed) {
    return { firstName: '', lastName: '' };
  }

  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) {
    return { firstName: parts[0] ?? '', lastName: '' };
  }

  return {
    firstName: parts[0] ?? '',
    lastName: parts.slice(1).join(' '),
  };
}

export function QuickAddVisitorDialog({
  open,
  onOpenChange,
  initialQuery = '',
  activeSaints,
  tags,
  createSaint,
  onCreatedAndMarkPresent,
  onSelectExistingSaint,
}: QuickAddVisitorDialogProps) {
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<VisitorFormInput>({
    resolver: zodResolver(visitorSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      gender: undefined,
    },
  });

  useEffect(() => {
    if (open) {
      const initial = splitInitialQuery(initialQuery);
      form.reset({
        firstName: initial.firstName,
        lastName: initial.lastName,
        gender: undefined,
      });
      setSelectedTagIds([]);
      setSubmitError(null);
      setSubmitting(false);
    }
  }, [open, initialQuery, form]);

  const watchedFirst = form.watch('firstName');
  const watchedLast = form.watch('lastName');

  const searchIndex = useMemo(
    () => createSaintSearchIndex(activeSaints),
    [activeSaints],
  );

  const similarSaints = useMemo(() => {
    const combined = `${watchedFirst ?? ''} ${watchedLast ?? ''}`.trim();
    if (combined.length < 2) {
      return [];
    }
    return searchIndex.search(combined).slice(0, 4);
  }, [searchIndex, watchedFirst, watchedLast]);

  function toggleTag(tagId: string) {
    setSelectedTagIds((current) =>
      current.includes(tagId)
        ? current.filter((id) => id !== tagId)
        : [...current, tagId],
    );
  }

  async function onSubmit(values: VisitorFormInput) {
    setSubmitError(null);

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setSubmitError(
        'Could not add visitor while offline. Reconnect and try again.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await createSaint({
        firstName: values.firstName,
        lastName: values.lastName,
        gender: values.gender,
        tagIds: selectedTagIds,
      });

      onCreatedAndMarkPresent(created);
      toast.success(`${saintFullName(created)} added and marked present.`);
      onOpenChange(false);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Could not add visitor. Check your connection and try again.';
      setSubmitError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add visitor</DialogTitle>
          <DialogDescription>
            Create a new saint and mark them present immediately. Requires an
            internet connection.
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
                    <FieldLabel htmlFor="visitor-first-name">
                      First name
                    </FieldLabel>
                    <Input
                      {...field}
                      id="visitor-first-name"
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
                    <FieldLabel htmlFor="visitor-last-name">
                      Last name
                    </FieldLabel>
                    <Input
                      {...field}
                      id="visitor-last-name"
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

            {similarSaints.length > 0 && (
              <div
                data-testid="visitor-similar-saints"
                className="space-y-2 rounded-md border border-amber-300 bg-amber-50/70 p-3 dark:border-amber-800 dark:bg-amber-950/30"
              >
                <p className="text-xs font-medium text-amber-950 dark:text-amber-100">
                  Similar existing saints — tap to mark present instead:
                </p>
                <ul className="space-y-1.5">
                  {similarSaints.map((saint) => {
                    const name = saintFullName(saint);
                    return (
                      <li key={saint.id}>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-auto min-h-10 w-full justify-between bg-background px-3 py-1.5 text-left"
                          onClick={() => {
                            onSelectExistingSaint(saint);
                            onOpenChange(false);
                          }}
                        >
                          <span className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium">{name}</span>
                            {saint.tags.map((tag) => (
                              <TagBadge key={tag.id} tag={tag} />
                            ))}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            Mark present
                          </span>
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <Controller
              name="gender"
              control={form.control}
              render={({ field, fieldState }) => (
                <FieldSet className="gap-2" data-invalid={fieldState.invalid}>
                  <FieldLegend variant="label" className="mb-0">
                    Gender
                  </FieldLegend>
                  <div className="grid grid-cols-2 gap-2">
                    {SAINT_GENDERS.map((value, index) => {
                      const id = `visitor-gender-${value.toLowerCase()}`;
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
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </FieldSet>
              )}
            />

            <Field>
              <FieldLabel>Tags (optional)</FieldLabel>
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
                  No tags exist yet. Administrators can create tags anytime.
                </FieldDescription>
              )}
            </Field>
          </FieldGroup>

          {submitError && (
            <p
              role="alert"
              data-testid="visitor-error"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {submitError}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Adding…' : 'Add & mark present'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
