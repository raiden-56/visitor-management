import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { MulterError } from 'multer';
import { env } from '../config/env';
import { ApiError } from '../utils/http';
import { recordError } from '../services/errorLog';

export function notFound(req: Request, _res: Response, next: NextFunction) {
  next(new ApiError(404, 'NOT_FOUND', `No route for ${req.method} ${req.path}`));
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  let e: ApiError;
  if (err instanceof ApiError) e = err;
  else if (err instanceof MulterError) e = ApiError.badRequest(err.code === 'LIMIT_FILE_SIZE' ? `File exceeds ${env.MAX_UPLOAD_MB} MB` : err.message);
  else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') e = ApiError.conflict(`A record with this ${(err.meta?.target as string[] | undefined)?.join(', ') ?? 'value'} already exists`);
    else if (err.code === 'P2025') e = ApiError.notFound();
    else if (err.code === 'P2003') e = ApiError.conflict('This record is still referenced by other data');
    else e = new ApiError(500, 'DATABASE_ERROR', 'A database error occurred');
  } else if (err instanceof SyntaxError && 'body' in err) e = ApiError.badRequest('Malformed JSON body');
  else e = new ApiError(500, 'INTERNAL', 'Something went wrong');

  if (e.status >= 500) {
    recordError(err instanceof Error ? err.message : String(err), `${req.method} ${req.route?.path ?? req.path}`);
    console.error(`[${req.requestId}]`, err);
  }
  res.status(e.status).json({ error: { code: e.code, message: e.message, details: env.isProd && e.status >= 500 ? undefined : e.details, requestId: req.requestId } });
}
