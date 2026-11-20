import { z } from 'zod';
import type { TagRecord } from '../../tags/domain/tag';

export const saintInputSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, 'First name is required.')
    .max(80, 'First name must be 80 characters or fewer.'),
  lastName: z
    .string()
    .trim()
    .min(1, 'Last name is required.')
    .max(80, 'Last name must be 80 characters or fewer.'),
  username: z.string().trim().max(80, 'Username must be 80 characters or fewer.').optional(),
  email: z
    .union([
      z.literal(''),
      z.string().trim().email('Enter a valid email address.'),
    ])
    .optional(),
  phone: z
    .string()
    .trim()
    .max(40, 'Phone must be 40 characters or fewer.')
    .optional(),
});

export type SaintInput = z.infer<typeof saintInputSchema>;

export type SaintRecord = {
  id: string;
  firstName: string;
  lastName: string;
  username: string | null;
  email: string | null;
  phone: string | null;
  isActive: boolean;
  tags: TagRecord[];
};

export function saintFullName(
  saint: Pick<SaintRecord, 'firstName' | 'lastName'>,
): string {
  return `${saint.firstName} ${saint.lastName}`;
}

export function matchesSaintQuery(saint: SaintRecord, query: string): boolean {
  const needle = query.trim().toLowerCase();

  if (!needle) {
    return true;
  }

  return [saint.firstName, saint.lastName, saint.username, saint.email].some(
    (value) => value?.toLowerCase().includes(needle),
  );
}

export function filterSaints(
  saints: SaintRecord[],
  filters: { query?: string; tagIds?: string[] } = {},
): SaintRecord[] {
  const query = filters.query ?? '';
  const tagIds = filters.tagIds ?? [];

  return saints.filter((saint) => {
    if (!matchesSaintQuery(saint, query)) {
      return false;
    }

    return tagIds.every((tagId) =>
      saint.tags.some((tag) => tag.id === tagId),
    );
  });
}
