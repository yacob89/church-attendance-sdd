import { z } from 'zod';
import { compareTextInsensitive, type SortDirection } from '@/shared/lib/sort';
import type { TagRecord } from '../../tags/domain/tag';

export const SAINT_GENDERS = ['MALE', 'FEMALE'] as const;
export type SaintGender = (typeof SAINT_GENDERS)[number];
export type SaintGenderFilter = 'ALL' | SaintGender | 'UNSPECIFIED';

export const SAINT_GENDER_LABELS: Record<SaintGender, string> = {
  MALE: 'Brother',
  FEMALE: 'Sister',
};

export const UNSPECIFIED_GENDER_LABEL = 'Not specified';

export function saintGenderLabel(gender: SaintGender | null): string {
  return gender ? SAINT_GENDER_LABELS[gender] : UNSPECIFIED_GENDER_LABEL;
}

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
  gender: z.enum(SAINT_GENDERS, {
    error: 'Choose Brother or Sister.',
  }),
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
  gender: SaintGender | null;
  username: string | null;
  email: string | null;
  phone: string | null;
  isActive: boolean;
  tags: TagRecord[];
};

export type GenderCounts = {
  brothers: number;
  sisters: number;
  notSpecified: number;
};

export function countByGender(
  saints: ReadonlyArray<Pick<SaintRecord, 'gender'>>,
): GenderCounts {
  let brothers = 0;
  let sisters = 0;
  let notSpecified = 0;

  for (const saint of saints) {
    if (saint.gender === 'MALE') {
      brothers += 1;
    } else if (saint.gender === 'FEMALE') {
      sisters += 1;
    } else {
      notSpecified += 1;
    }
  }

  return { brothers, sisters, notSpecified };
}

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
  filters: {
    query?: string;
    tagIds?: string[];
    gender?: SaintGenderFilter;
  } = {},
): SaintRecord[] {
  const query = filters.query ?? '';
  const tagIds = filters.tagIds ?? [];
  const gender = filters.gender ?? 'ALL';

  return saints.filter((saint) => {
    if (!matchesSaintQuery(saint, query)) {
      return false;
    }

    if (gender === 'UNSPECIFIED' && saint.gender !== null) {
      return false;
    }

    if (
      (gender === 'MALE' || gender === 'FEMALE') &&
      saint.gender !== gender
    ) {
      return false;
    }

    return tagIds.every((tagId) =>
      saint.tags.some((tag) => tag.id === tagId),
    );
  });
}

export function sortSaints<T extends SaintRecord>(
  saints: readonly T[],
  direction: SortDirection = 'asc',
): T[] {
  const multiplier = direction === 'asc' ? 1 : -1;

  return [...saints].sort((left, right) => {
    const leftName = saintFullName(left);
    const rightName = saintFullName(right);
    const byName = compareTextInsensitive(leftName, rightName);

    if (byName !== 0) {
      return byName * multiplier;
    }

    const byExact = leftName.localeCompare(rightName);
    if (byExact !== 0) {
      return byExact * multiplier;
    }

    return left.id.localeCompare(right.id);
  });
}

