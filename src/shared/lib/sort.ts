export type SortDirection = 'asc' | 'desc';

export function toggleSortDirection(direction: SortDirection): SortDirection {
  return direction === 'asc' ? 'desc' : 'asc';
}

const textCollator = new Intl.Collator(undefined, { sensitivity: 'base' });

export function compareTextInsensitive(a: string, b: string): number {
  return textCollator.compare(a, b);
}
