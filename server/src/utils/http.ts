import type { Request, Response } from 'express';

/** Route params as plain strings (Express 5 types allow arrays for wildcard segments). */
export const P = (req: Request) => req.params as Record<string, string>;

/** Standard response envelope: { data } on success, { error: { code, message, details } } on failure. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
  static badRequest(msg: string, details?: unknown) {
    return new ApiError(400, 'BAD_REQUEST', msg, details);
  }
  static unauthorized(msg = 'Authentication required') {
    return new ApiError(401, 'UNAUTHORIZED', msg);
  }
  static forbidden(msg = 'You do not have permission to do this') {
    return new ApiError(403, 'FORBIDDEN', msg);
  }
  static notFound(entity = 'Resource') {
    return new ApiError(404, 'NOT_FOUND', `${entity} not found`);
  }
  static conflict(msg: string) {
    return new ApiError(409, 'CONFLICT', msg);
  }
}

export const ok = <T>(res: Response, data: T, status = 200, meta?: Record<string, unknown>) => res.status(status).json(meta ? { data, meta } : { data });
export const noContent = (res: Response) => res.status(204).end();
