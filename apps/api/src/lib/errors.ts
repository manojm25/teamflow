/**
 * One error type for every "expected" failure. Services throw these;
 * the error middleware turns them into consistent JSON responses.
 * Anything that is NOT an AppError is a bug and becomes a 500.
 */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const BadRequest = (msg = 'Bad request', details?: unknown) =>
  new AppError(400, 'BAD_REQUEST', msg, details);
export const Unauthorized = (msg = 'Authentication required') =>
  new AppError(401, 'UNAUTHORIZED', msg);
export const Forbidden = (msg = 'You do not have permission to do this') =>
  new AppError(403, 'FORBIDDEN', msg);
export const NotFound = (what = 'Resource') => new AppError(404, 'NOT_FOUND', `${what} not found`);
export const Conflict = (msg: string) => new AppError(409, 'CONFLICT', msg);
