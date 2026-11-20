import { describe, expect, it, vi } from 'vitest';
import { RepositoryError } from './errors';
import { listAll } from './listAll';

describe('listAll', () => {
  it('returns items from a single page', async () => {
    const fetchPage = vi.fn().mockResolvedValueOnce({
      data: [{ id: '1' }, { id: '2' }],
      nextToken: null,
    });

    const items = await listAll(fetchPage);

    expect(items).toEqual([{ id: '1' }, { id: '2' }]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(fetchPage).toHaveBeenCalledWith(undefined);
  });

  it('follows nextToken across several pages until exhausted', async () => {
    const page1 = Array.from({ length: 60 }, (_, index) => ({
      id: `item-${index + 1}`,
    }));
    const page2 = Array.from({ length: 60 }, (_, index) => ({
      id: `item-${index + 61}`,
    }));
    const page3 = [{ id: 'item-121' }];

    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ data: page1, nextToken: 'token-2' })
      .mockResolvedValueOnce({ data: page2, nextToken: 'token-3' })
      .mockResolvedValueOnce({ data: page3, nextToken: null });

    const items = await listAll(fetchPage);

    expect(items).toHaveLength(121);
    expect(items[0]).toEqual({ id: 'item-1' });
    expect(items[120]).toEqual({ id: 'item-121' });
    expect(fetchPage.mock.calls).toEqual([
      [undefined],
      ['token-2'],
      ['token-3'],
    ]);
  });

  it('throws when a later page returns GraphQL errors', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ data: [{ id: '1' }], nextToken: 'token-2' })
      .mockResolvedValueOnce({
        data: null,
        errors: [{ message: 'Throttled', errorType: 'ThrottlingException' }],
      });

    await expect(listAll(fetchPage)).rejects.toThrowError(RepositoryError);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it('returns an empty array for an empty result', async () => {
    const fetchPage = vi.fn().mockResolvedValueOnce({
      data: [],
      nextToken: null,
    });

    const items = await listAll(fetchPage);

    expect(items).toEqual([]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });
});
