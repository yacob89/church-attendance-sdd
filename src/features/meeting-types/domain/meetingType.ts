import { z } from 'zod';
import { compareTextInsensitive, type SortDirection } from '@/shared/lib/sort';

export const meetingTypeInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Meeting type name is required.')
    .max(80, 'Meeting type name must be 80 characters or fewer.'),
  description: z
    .string()
    .trim()
    .max(300, 'Description must be 300 characters or fewer.')
    .optional(),
});

export type MeetingTypeInput = z.infer<typeof meetingTypeInputSchema>;

export type MeetingTypeRecord = {
  id: string;
  name: string;
  nameKey: string;
  description: string | null;
  isActive: boolean;
};

export function meetingTypeNameKey(name: string): string {
  return name.trim().toLowerCase();
}

export function normalizeMeetingTypeDescription(
  description: string | undefined,
): string | null {
  const trimmed = description?.trim();
  return trimmed ? trimmed : null;
}

export function sortMeetingTypes<T extends MeetingTypeRecord>(
  meetingTypes: readonly T[],
  direction: SortDirection = 'asc',
): T[] {
  const multiplier = direction === 'asc' ? 1 : -1;

  return [...meetingTypes].sort((left, right) => {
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

