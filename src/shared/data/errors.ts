export type GraphQLErrorLike = {
  message: string;
  errorType?: string;
};

export type DataResult<T> = {
  data?: T | null;
  errors?: readonly GraphQLErrorLike[] | null;
};

export class RepositoryError extends Error {
  readonly code?: string;

  constructor(message: string, options: { code?: string; cause?: unknown } = {}) {
    super(message, { cause: options.cause });
    this.name = 'RepositoryError';
    this.code = options.code;
  }
}

/**
 * Converts an Amplify data response into either its data or a typed error.
 * Callers never have to inspect `errors` themselves.
 */
export function unwrap<T>(result: DataResult<T>): T {
  if (result.errors?.length) {
    throw new RepositoryError(
      result.errors.map((error) => error.message).join('; '),
      {
        code: result.errors.find((error) => error.errorType)?.errorType,
        cause: result.errors,
      },
    );
  }

  if (result.data === undefined || result.data === null) {
    throw new RepositoryError('The data service returned no data.');
  }

  return result.data;
}
