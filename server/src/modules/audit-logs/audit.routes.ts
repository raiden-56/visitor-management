import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../database/prisma';
import { requirePermission } from '../../middleware/auth';
import { tenantWhere } from '../../middleware/tenant';
import { validate } from '../../middleware/validate';
import { ok } from '../../utils/http';
import { pageMeta, paginationQuery, toPrismaPage } from '../../utils/pagination';

export const auditRouter = Router();

export const toAuditDto = (a: { id: string; userId: string | null; organizationId: string | null; action: string; entityType: string; entityId: string; description: string; ipAddress: string | null; createdAt: Date }) => ({
  id: a.id,
  userId: a.userId ?? '',
  organizationId: a.organizationId,
  action: a.action,
  entityType: a.entityType,
  entityId: a.entityId,
  description: a.description,
  ipAddress: a.ipAddress ?? undefined,
  createdAt: a.createdAt.toISOString(),
});

const q = paginationQuery.extend({ action: z.string().optional(), entityType: z.string().optional(), userId: z.string().optional(), from: z.coerce.date().optional(), to: z.coerce.date().optional() });

/** Read-only by design: there is no endpoint to modify or delete audit entries. */
auditRouter.get('/', requirePermission('audit:view'), validate({ query: q }), async (req, res) => {
  const p = req.query as unknown as z.infer<typeof q>;
  const where = {
    ...tenantWhere(req),
    ...(p.action ? { action: { startsWith: p.action } } : {}),
    ...(p.entityType ? { entityType: p.entityType } : {}),
    ...(p.userId ? { userId: p.userId } : {}),
    ...(p.from || p.to ? { createdAt: { gte: p.from, lte: p.to } } : {}),
    ...(p.q ? { description: { contains: p.q, mode: 'insensitive' as const } } : {}),
  };
  const [rows, total] = await Promise.all([prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, ...toPrismaPage(p) }), prisma.auditLog.count({ where })]);
  ok(res, rows.map(toAuditDto), 200, pageMeta(p, total));
});
