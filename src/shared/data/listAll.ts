import { unwrap, type DataResult } from './errors';

export type PaginatedResult<T> = DataResult<T[]> & {
  nextToken?: string | null;
};

/**
 * Fetches every page from an Amplify list or secondary-index query by
 * following `nextToken` until exhausted.
 */
export async function listAll<T>(
  fetchPage: (nextToken: string | undefined) => Promise<PaginatedResult<T>>,
): Promise<T[]> {
  const items: T[] = [];
  let nextToken: string | undefined;

  do {
    const result = await fetchPage(nextToken);
    const page = unwrap(result);
    items.push(...page);
    nextToken = result.nextToken || undefined;
  } while (nextToken);

  return items;
}
