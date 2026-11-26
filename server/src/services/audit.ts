import type { Request } from 'express';
import type { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../database/prisma';

type Db = PrismaClient | Prisma.TransactionClient;

export interface AuditInput {
  action: string;
  entityType: string;
  entityId: string;
  description: string;
  organizationId?: string | null;
  facilityId?: string | null;
}

/** Appends an immutable audit entry. There is intentionally no update/delete API for audit logs. */
export async function audit(req: Request | null, input: AuditInput, db: Db = prisma) {
  await db.auditLog.create({
    data: {
      ...input,
      organizationId: input.organizationId ?? req?.auth?.organizationId ?? null,
      userId: req?.auth?.userId ?? null,
      ipAddress: req?.ip,
      userAgent: req?.headers['user-agent']?.slice(0, 200),
    },
  });
}
