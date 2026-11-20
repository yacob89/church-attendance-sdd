import Fuse, { type IFuseOptions } from 'fuse.js';

export type SearchableSaint = {
  id: string;
  firstName: string;
  lastName: string;
  username?: string | null;
};

type IndexedSaint<T extends SearchableSaint> = {
  saint: T;
  firstName: string;
  lastName: string;
  fullName: string;
  reversedName: string;
  username: string;
};

const FUSE_OPTIONS: IFuseOptions<IndexedSaint<SearchableSaint>> = {
  keys: [
    { name: 'fullName', weight: 2 },
    { name: 'reversedName', weight: 2 },
    { name: 'firstName', weight: 1.5 },
    { name: 'lastName', weight: 1.5 },
    { name: 'username', weight: 1 },
  ],
  threshold: 0.35,
  ignoreLocation: true,
  ignoreDiacritics: true,
  minMatchCharLength: 2,
  includeScore: true,
  shouldSort: true,
};

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function toIndexedSaint<T extends SearchableSaint>(saint: T): IndexedSaint<T> {
  const firstName = normalizeSearchText(saint.firstName);
  const lastName = normalizeSearchText(saint.lastName);

  return {
    saint,
    firstName,
    lastName,
    fullName: `${firstName} ${lastName}`.trim(),
    reversedName: `${lastName} ${firstName}`.trim(),
    username: normalizeSearchText(saint.username ?? ''),
  };
}

export type SaintSearchIndex<T extends SearchableSaint> = {
  search: (query: string) => T[];
};

export function createSaintSearchIndex<T extends SearchableSaint>(
  saints: T[],
): SaintSearchIndex<T> {
  const indexed = saints.map(toIndexedSaint);
  const fuse = new Fuse(indexed, FUSE_OPTIONS as IFuseOptions<IndexedSaint<T>>);

  return {
    search(query: string): T[] {
      const normalized = normalizeSearchText(query);
      if (!normalized) {
        return saints;
      }

      if (normalized.length === 1) {
        return indexed
          .filter(
            (entry) =>
              entry.firstName.startsWith(normalized) ||
              entry.lastName.startsWith(normalized) ||
              entry.username.startsWith(normalized) ||
              entry.fullName.includes(normalized),
          )
          .map((entry) => entry.saint);
      }

      return fuse.search(normalized).map((result) => result.item.saint);
    },
  };
}

export function searchSaints<T extends SearchableSaint>(
  saints: T[],
  query: string,
): T[] {
  return createSaintSearchIndex(saints).search(query);
}
