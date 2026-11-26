import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../database/prisma';
import { requirePermission } from '../../middleware/auth';
import { assertTenant, tenantWhere } from '../../middleware/tenant';
import { validate } from '../../middleware/validate';
import { audit } from '../../services/audit';
import { toVisitDto, visitInclude } from '../../services/mappers';
import { notify } from '../../services/notifications';
import { decideInitialStatus, getOrgSettings } from '../../services/settings';
import { passToken, visitCode } from '../../utils/crypto';
import { ApiError, noContent, ok, P } from '../../utils/http';
import { pageMeta, paginationQuery, toPrismaPage } from '../../utils/pagination';
import { loadVisit, transition } from './visit.service';

export const visitsRouter = Router();

const createSchema = z
  .object({
    visitorId: z.string().min(1),
    hostUserId: z.string().min(1),
    departmentId: z.string().min(1),
    purpose: z.enum(['MEETING', 'INTERVIEW', 'BUSINESS', 'DELIVERY', 'MAINTENANCE', 'TRAINING', 'PERSONAL', 'OTHER']),
    expectedStart: z.coerce.date(),
    expectedEnd: z.coerce.date(),
    groupSize: z.number().int().min(1).max(25).default(1),
    notes: z.string().trim().max(500).optional(),
    isInvitation: z.boolean().default(false),
    invitationChannel: z.enum(['EMAIL', 'SMS', 'WHATSAPP', 'LINK']).optional(),
  })
  .refine((d) => d.expectedEnd > d.expectedStart, { message: 'End must be after start', path: ['expectedEnd'] })
  .refine((d) => d.expectedStart.getTime() > Date.now() - 30 * 60_000, { message: 'Visit cannot start in the past', path: ['expectedStart'] });

const listQuery = paginationQuery.extend({
  status: z.string().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  hostUserId: z.string().optional(),
  departmentId: z.string().optional(),
  facilityId: z.string().optional(),
});

visitsRouter.get('/', requirePermission('visits:view'), validate({ query: listQuery }), async (req, res) => {
  const q = req.query as unknown as z.infer<typeof listQuery>;
  const a = req.auth!;
  const where = {
    ...tenantWhere(req),
    ...(a.baseRole === 'USER' ? { OR: [{ hostUserId: a.userId }, { createdById: a.userId }] } : {}),
    ...(q.status ? { status: { in: q.status.split(',') as never[] } } : {}),
    ...(q.hostUserId ? { hostUserId: q.hostUserId } : {}),
    ...(q.departmentId ? { departmentId: q.departmentId } : {}),
    ...(q.facilityId ? { facilityId: q.facilityId } : {}),
    ...(q.from || q.to ? { expectedStart: { gte: q.from, lte: q.to } } : {}),
  };
  const [rows, total] = await Promise.all([prisma.visit.findMany({ where, include: visitInclude, orderBy: { expectedStart: q.order }, ...toPrismaPage(q) }), prisma.visit.count({ where })]);
  ok(res, rows.map(toVisitDto), 200, pageMeta(q, total));
});

visitsRouter.get('/:id', requirePermission('visits:view'), async (req, res) => ok(res, toVisitDto(await loadVisit(req, P(req).id))));

visitsRouter.post('/', requirePermission('visits:create'), validate({ body: createSchema }), async (req, res) => {
  const b = req.body as z.infer<typeof createSchema>;
  const a = req.auth!;
  const visitor = assertTenant(req, await prisma.visitor.findUnique({ where: { id: b.visitorId } }), 'Visitor');
  const host = await prisma.user.findUnique({ where: { id: b.hostUserId } });
  if (!host || host.organizationId !== visitor.organizationId || host.status !== 'ACTIVE') throw ApiError.badRequest('Host must be an active user in the same organization');
  const dept = await prisma.department.findUnique({ where: { id: b.departmentId } });
  if (!dept || dept.organizationId !== visitor.organizationId) throw ApiError.badRequest('Invalid department');
  const settings = await getOrgSettings(visitor.organizationId);
  if ((b.expectedEnd.getTime() - b.expectedStart.getTime()) / 3_600_000 > settings.visitor.maxVisitHours) throw ApiError.badRequest(`Visits are limited to ${settings.visitor.maxVisitHours} hours`);
  if (settings.visitor.photoRequired && !visitor.photoKey) throw ApiError.badRequest('A visitor photograph is required by policy');

  const decision = decideInitialStatus(settings, { visitorType: visitor.visitorType, createdBy: a.userId, hostUserId: host.id, isInvitation: b.isInvitation });
  const visit = await prisma.$transaction(async (tx) => {
    const v = await tx.visit.create({
      data: {
        visitCode: visitCode(),
        organizationId: visitor.organizationId,
        facilityId: visitor.facilityId,
        visitorId: visitor.id,
        hostUserId: host.id,
        departmentId: dept.id,
        purpose: b.purpose,
        visitDate: b.expectedStart,
        expectedStart: b.expectedStart,
        expectedEnd: b.expectedEnd,
        groupSize: b.groupSize,
        notes: b.notes,
        status: decision.status,
        createdById: a.userId,
        pass: { create: { token: passToken() } },
        ...(b.isInvitation ? { invitation: { create: { channel: b.invitationChannel ?? 'LINK', sentTo: visitor.email ?? visitor.phone, createdBy: a.userId } } } : {}),
        events: {
          create: [
            { type: b.isInvitation ? 'INVITED' : 'REGISTERED', actorId: a.userId },
            ...(decision.status === 'PENDING_APPROVAL' ? [{ type: 'APPROVAL_REQUESTED', actorId: a.userId }] : decision.status === 'APPROVED' ? [{ type: 'APPROVED', note: decision.reason }] : []),
          ],
        },
        ...(decision.status === 'PENDING_APPROVAL' ? { approvals: { create: { status: 'PENDING' } } } : {}),
      },
      include: visitInclude,
    });
    const name = `${visitor.firstName} ${visitor.lastName}`;
    await audit(req, { action: b.isInvitation ? 'invitation.sent' : 'visit.created', entityType: 'Visit', entityId: v.visitCode, description: `${b.isInvitation ? 'invited' : 'registered a visit for'} ${name}`, organizationId: v.organizationId }, tx);
    if (decision.status === 'PENDING_APPROVAL') await notify({ organizationId: v.organizationId, userId: host.id, kind: 'APPROVAL', title: 'Approval required', body: `${name} requested a visit with you.`, link: '/app/approvals' }, tx, host.email);
    else if (host.id !== a.userId) await notify({ organizationId: v.organizationId, userId: host.id, kind: 'INVITE', title: 'Visitor scheduled', body: `${name} is scheduled to visit you.`, link: `/app/visitors/${visitor.id}` }, tx);
    return v;
  });
  ok(res, toVisitDto(visit), 201);
});

/** Reschedule / extend / edit notes. */
visitsRouter.put('/:id', requirePermission('visits:edit'), validate({ body: z.object({ expectedStart: z.coerce.date().optional(), expectedEnd: z.coerce.date().optional(), notes: z.string().max(500).optional() }) }), async (req, res) => {
  const v = await loadVisit(req, P(req).id);
  const a = req.auth!;
  if (a.baseRole === 'USER' && v.hostUserId !== a.userId && v.createdById !== a.userId) throw ApiError.forbidden();
  if (['CHECKED_OUT', 'CANCELLED', 'REJECTED'].includes(v.status)) throw ApiError.conflict('This visit can no longer be changed');
  const start = req.body.expectedStart ?? v.expectedStart;
  const end = req.body.expectedEnd ?? v.expectedEnd;
  if (end <= start) throw ApiError.badRequest('End must be after start');
  const rescheduled = !!req.body.expectedStart;
  const updated = await prisma.visit.update({
    where: { id: v.id },
    data: {
      expectedStart: start,
      expectedEnd: end,
      visitDate: start,
      notes: req.body.notes ?? v.notes,
      status: rescheduled && (v.status === 'EXPIRED' || v.status === 'NO_SHOW') ? 'APPROVED' : undefined,
      events: { create: { type: rescheduled ? 'RESCHEDULED' : 'EXTENDED', actorId: a.userId, note: rescheduled ? start.toISOString() : `Until ${end.toISOString()}` } },
    },
    include: visitInclude,
  });
  await audit(req, { action: rescheduled ? 'visit.rescheduled' : 'visit.extended', entityType: 'Visit', entityId: v.visitCode, description: `${rescheduled ? 'rescheduled' : 'extended'} the visit of ${v.visitor.firstName} ${v.visitor.lastName}`, organizationId: v.organizationId });
  ok(res, toVisitDto(updated));
});

visitsRouter.patch('/:id/status', requirePermission('visits:edit'), validate({ body: z.object({ status: z.enum(['CANCELLED', 'NO_SHOW']), reason: z.string().max(300).optional() }) }), async (req, res) => {
  const { status, reason } = req.body as { status: 'CANCELLED' | 'NO_SHOW'; reason?: string };
  const from = status === 'CANCELLED' ? (['INVITED', 'PENDING_APPROVAL', 'APPROVED'] as const) : (['INVITED', 'APPROVED'] as const);
  if (status === 'NO_SHOW' && req.auth!.baseRole === 'USER') throw ApiError.forbidden();
  const { visit, name, before } = await transition(req, P(req).id, [...from], status, { event: status, note: reason, auditAction: status === 'CANCELLED' ? 'visit.cancelled' : 'visit.no_show', verb: status === 'CANCELLED' ? 'cancelled the visit of' : 'marked as no-show:' });
  if (status === 'CANCELLED') {
    await prisma.visitorPass.updateMany({ where: { visitId: visit.id }, data: { revokedAt: new Date() } });
    if (before.hostUserId !== req.auth!.userId) await notify({ organizationId: visit.organizationId, userId: before.hostUserId, kind: 'CANCELLED', title: 'Visit cancelled', body: `${name}'s visit was cancelled${reason ? `: ${reason}` : ''}.` });
  }
  ok(res, toVisitDto(visit));
});

visitsRouter.delete('/:id', requirePermission('visits:delete'), async (req, res) => {
  const v = await loadVisit(req, P(req).id);
  await prisma.visit.delete({ where: { id: v.id } });
  await audit(req, { action: 'visit.deleted', entityType: 'Visit', entityId: v.visitCode, description: `deleted visit ${v.visitCode}`, organizationId: v.organizationId });
  noContent(res);
});
