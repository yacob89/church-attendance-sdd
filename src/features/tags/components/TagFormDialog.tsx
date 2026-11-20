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
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  tagInputSchema,
  type TagInput,
  type TagRecord,
} from '../domain/tag';
import { useCreateTag, useUpdateTag } from '../hooks/useTags';

type TagFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tag?: TagRecord | null;
};

export function TagFormDialog({
  open,
  onOpenChange,
  tag = null,
}: TagFormDialogProps) {
  const isEditing = Boolean(tag);
  const createTag = useCreateTag();
  const updateTag = useUpdateTag();
  const pending = createTag.isPending || updateTag.isPending;

  const form = useForm<TagInput>({
    resolver: zodResolver(tagInputSchema),
    defaultValues: { name: '', color: '' },
  });

  useEffect(() => {
    if (open) {
      form.reset({ name: tag?.name ?? '', color: tag?.color ?? '' });
    }
  }, [open, tag, form]);

  const color = form.watch('color');
  const previewColor =
    color && /^#[0-9a-f]{6}$/i.test(color) ? color : undefined;

  async function onSubmit(values: TagInput) {
    try {
      if (tag) {
        await updateTag.mutateAsync({ id: tag.id, input: values });
        toast.success('Tag updated.');
      } else {
        await createTag.mutateAsync(values);
        toast.success('Tag created.');
      }

      onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Could not save the tag.',
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit tag' : 'New tag'}</DialogTitle>
          <DialogDescription>
            Tags can be assigned to any number of saints.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FieldGroup>
            <Controller
              name="name"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="tag-name">Name</FieldLabel>
                  <Input
                    {...field}
                    id="tag-name"
                    aria-invalid={fieldState.invalid}
                    placeholder="Full timer"
                    autoComplete="off"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <Controller
              name="color"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="tag-color">Color (optional)</FieldLabel>
                  <div className="flex items-center gap-2">
                    <Input
                      {...field}
                      id="tag-color"
                      aria-invalid={fieldState.invalid}
                      placeholder="#2563eb"
                      autoComplete="off"
                    />
                    <span
                      aria-hidden="true"
                      className="size-7 shrink-0 rounded-full border bg-muted"
                      style={
                        previewColor
                          ? { backgroundColor: previewColor }
                          : undefined
                      }
                    />
                  </div>
                  <FieldDescription>
                    Use a six-digit hex value such as #2563eb.
                  </FieldDescription>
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
              {pending ? 'Saving…' : 'Save tag'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
