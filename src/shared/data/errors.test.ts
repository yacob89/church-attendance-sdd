import { describe, expect, it } from 'vitest';
import { RepositoryError, unwrap } from './errors';

describe('unwrap', () => {
  it('returns data when there are no errors', () => {
    expect(unwrap({ data: { id: '1' }, errors: undefined })).toEqual({
      id: '1',
    });
  });

  it('returns an empty list unchanged', () => {
    expect(unwrap({ data: [] })).toEqual([]);
  });

  it('throws a RepositoryError with joined messages and the error type', () => {
    let thrown: unknown;

    try {
      unwrap({
        data: null,
        errors: [
          { message: 'Not authorized to perform this operation' },
          { message: 'Request failed', errorType: 'Unauthorized' },
        ],
      });
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(RepositoryError);
    expect((thrown as RepositoryError).message).toBe(
      'Not authorized to perform this operation; Request failed',
    );
    expect((thrown as RepositoryError).code).toBe('Unauthorized');
  });

  it('throws when the response carries no data and no errors', () => {
    expect(() => unwrap({ data: null })).toThrowError(
      'The data service returned no data.',
    );
  });
});
