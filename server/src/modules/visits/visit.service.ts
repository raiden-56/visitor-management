import type { Request } from 'express';
import type { Prisma, VisitStatus } from '@prisma/client';
import { prisma } from '../../database/prisma';
import { assertTenant } from '../../middleware/tenant';
import { audit } from '../../services/audit';
import { visitInclude } from '../../services/mappers';
import { notify } from '../../services/notifications';
import { ApiError } from '../../utils/http';

/** Loads a visit the caller is allowed to see (tenant + host scoping for USER role). */
export async function loadVisit(req: Request, id: string) {
  const v = assertTenant(req, await prisma.visit.findUnique({ where: { id }, include: { ...visitInclude, visitor: true } }), 'Visit');
  const a = req.auth!;
  if (a.baseRole === 'USER' && v.hostUserId !== a.userId && v.createdById !== a.userId) throw ApiError.notFound('Visit');
  return v;
}

/**
 * Atomic status transition: the UPDATE is conditional on the current status, so two
 * receptionists checking in the same visitor cannot both succeed.
 */
export async function transition(
  req: Request,
  visitId: string,
  from: VisitStatus[],
  to: VisitStatus,
  opts: { event: string; note?: string; data?: Prisma.VisitUncheckedUpdateManyInput; auditAction: string; verb: string },
) {
  const visit = await loadVisit(req, visitId);
  if (!from.includes(visit.status)) throw ApiError.conflict(`Visit is ${visit.status.toLowerCase().replace('_', ' ')} and cannot be changed to ${to.toLowerCase().replace('_', ' ')}`);
  const name = `${visit.visitor.firstName} ${visit.visitor.lastName}`;
  return prisma.$transaction(async (tx) => {
    const r = await tx.visit.updateMany({ where: { id: visitId, status: { in: from } }, data: { status: to, ...opts.data } });
    if (r.count === 0) throw ApiError.conflict('This visit was updated by someone else. Refresh and try again.');
    await tx.visitEvent.create({ data: { visitId, type: opts.event, actorId: req.auth!.userId, note: opts.note } });
    await audit(req, { action: opts.auditAction, entityType: 'Visit', entityId: visit.visitCode, description: `${opts.verb} ${name}`, organizationId: visit.organizationId, facilityId: visit.facilityId }, tx);
    const updated = await tx.visit.findUniqueOrThrow({ where: { id: visitId }, include: visitInclude });
    return { visit: updated, name, before: visit };
  });
}

export async function notifyHost(organizationId: string, hostUserId: string, kind: string, title: string, body: string, link?: string) {
  await notify({ organizationId, userId: hostUserId, kind, title, body, link });
}
