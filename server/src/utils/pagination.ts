import { z } from 'zod';

export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
  sort: z.string().regex(/^[a-zA-Z]+$/).optional(),
  order: z.enum(['asc', 'desc']).default('desc'),
  q: z.string().trim().max(100).optional(),
});

export type Pagination = z.infer<typeof paginationQuery>;

export const toPrismaPage = (p: Pagination) => ({ skip: (p.page - 1) * p.pageSize, take: p.pageSize });
export const pageMeta = (p: Pagination, total: number) => ({ page: p.page, pageSize: p.pageSize, total, pages: Math.ceil(total / p.pageSize) });
