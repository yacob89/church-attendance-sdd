import { z } from 'zod';
import { compareTextInsensitive, type SortDirection } from '@/shared/lib/sort';

export const tagInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Tag name is required.')
    .max(60, 'Tag name must be 60 characters or fewer.'),
  color: z
    .union([
      z.literal(''),
      z
        .string()
        .trim()
        .regex(
          /^#[0-9a-f]{6}$/i,
          'Color must be a six-digit hex value such as #2563eb.',
        ),
    ])
    .optional(),
});

export type TagInput = z.infer<typeof tagInputSchema>;

export type TagRecord = {
  id: string;
  name: string;
  nameKey: string;
  color: string | null;
};

export function tagNameKey(name: string): string {
  return name.trim().toLowerCase();
}

export function normalizeTagColor(color: string | undefined): string | null {
  const trimmed = color?.trim();
  return trimmed ? trimmed.toLowerCase() : null;
}

export function sortTags<T extends TagRecord>(
  tags: readonly T[],
  direction: SortDirection = 'asc',
): T[] {
  const multiplier = direction === 'asc' ? 1 : -1;

  return [...tags].sort((left, right) => {
    const byName = compareTextInsensitive(left.name, right.name);

    if (byName !== 0) {
      return byName * multiplier;
    }

    const byExact = left.name.localeCompare(right.name);
    if (byExact !== 0) {
      return byExact * multiplier;
    }

    return left.id.localeCompare(right.id);
  });
}

