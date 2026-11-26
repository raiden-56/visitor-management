import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny, z } from 'zod';
import { ApiError } from '../utils/http';

type Schemas = { body?: ZodTypeAny; query?: ZodTypeAny; params?: ZodTypeAny };

/** Validates and replaces req.body / query / params with the parsed (stripped) values. */
export const validate =
  (s: Schemas) =>
  (req: Request, _res: Response, next: NextFunction) => {
    for (const key of ['body', 'query', 'params'] as const) {
      const schema = s[key];
      if (!schema) continue;
      const r = schema.safeParse(req[key] ?? {});
      if (!r.success) throw ApiError.badRequest('Validation failed', r.error.flatten());
      if (key === 'query') Object.defineProperty(req, 'query', { value: r.data, writable: true, configurable: true });
      else (req as unknown as Record<string, unknown>)[key] = r.data;
    }
    next();
  };

export type Body<S extends ZodTypeAny> = z.infer<S>;
