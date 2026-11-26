import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../../database/prisma';
import { requirePermission } from '../../middleware/auth';
import { tenantWhere } from '../../middleware/tenant';
import { validate } from '../../middleware/validate';
import { audit } from '../../services/audit';
import { toVisitDto, visitInclude } from '../../services/mappers';
import { notify, providers } from '../../services/notifications';
import { env } from '../../config/env';
import { SELF_SERVICE_ACTOR } from '../public/public.routes';
import { getOrgSettings } from '../../services/settings';
import { ApiError, ok, P } from '../../utils/http';
import { loadVisit, transition } from '../visits/visit.service';

export const approvalsRouter = Router();

/**
 * Tell whoever registered the visit about the decision. Self-registered visitors have no
 * account, so they are emailed their pass link (their open pass page also refreshes itself).
 */
async function informRequester(
  visit: { organizationId: string; createdById: string; pass: { token: string } | null },
  visitorEmail: string | null,
  n: { kind: string; title: string; body: string; link?: string },
) {
  if (visit.createdById === SELF_SERVICE_ACTOR) {
    if (visitorEmail) {
      const link = visit.pass ? `\n${env.APP_URL}/pass/${visit.pass.token}` : '';
      await providers.email.send(visitorEmail, n.title, `${n.body}${link}`).catch(() => undefined);
    }
    return;
  }
  await notify({ organizationId: visit.organizationId, userId: visit.createdById, ...n });
}

async function assertApprover(req: Request, visitId: string) {
  const v = await loadVisit(req, visitId);
  const a = req.auth!;
  if (v.hostUserId === a.userId) return v;
  if (a.baseRole === 'SUPER_ADMIN') return v;
  if (a.baseRole === 'ADMIN' && (await getOrgSettings(v.organizationId)).approval.adminCanApprove) return v;
  throw ApiError.forbidden('Only the host can decide on this visit');
}

approvalsRouter.get('/', requirePermission('approvals:view'), async (req, res) => {
  const a = req.auth!;
  const rows = await prisma.visit.findMany({
    where: { ...tenantWhere(req), status: 'PENDING_APPROVAL', expectedEnd: { gt: new Date() }, ...(a.baseRole === 'USER' ? { hostUserId: a.userId } : {}) },
    include: visitInclude,
    orderBy: { expectedStart: 'asc' },
    take: 200,
  });
  ok(res, rows.map(toVisitDto));
});

const comments = z.object({ comments: z.string().trim().max(500).optional() });

approvalsRouter.post('/:id/approve', requirePermission('approvals:approve'), validate({ body: comments }), async (req, res) => {
  await assertApprover(req, P(req).id);
  const { visit, name, before } = await transition(req, P(req).id, ['PENDING_APPROVAL'], 'APPROVED', { event: 'APPROVED', note: req.body.comments, auditAction: 'visit.approved', verb: 'approved the visit of' });
  await prisma.approval.updateMany({ where: { visitId: visit.id, status: { in: ['PENDING', 'INFO_REQUESTED'] } }, data: { status: 'APPROVED', approverId: req.auth!.userId, comments: req.body.comments, approvedAt: new Date() } });
  await informRequester(visit, before.visitor.email, { kind: 'APPROVED', title: 'Visit approved', body: `${name} is cleared for entry.`, link: `/app/visits/${visit.id}/pass` });
  ok(res, toVisitDto(visit));
});

approvalsRouter.post('/:id/reject', requirePermission('approvals:approve'), validate({ body: z.object({ comments: z.string().trim().min(1, 'A reason is required').max(500) }) }), async (req, res) => {
  await assertApprover(req, P(req).id);
  const { visit, name, before } = await transition(req, P(req).id, ['PENDING_APPROVAL'], 'REJECTED', { event: 'REJECTED', note: req.body.comments, data: { rejectionReason: req.body.comments }, auditAction: 'visit.rejected', verb: 'rejected the visit of' });
  await prisma.$transaction([
    prisma.approval.updateMany({ where: { visitId: visit.id, status: { in: ['PENDING', 'INFO_REQUESTED'] } }, data: { status: 'REJECTED', approverId: req.auth!.userId, comments: req.body.comments, rejectedAt: new Date() } }),
    prisma.visitorPass.updateMany({ where: { visitId: visit.id }, data: { revokedAt: new Date() } }),
  ]);
  await informRequester(visit, before.visitor.email, { kind: 'REJECTED', title: 'Visit not approved', body: `${name}: ${req.body.comments}` });
  ok(res, toVisitDto(visit));
});

approvalsRouter.post('/:id/request-info', requirePermission('approvals:approve'), validate({ body: z.object({ comments: z.string().trim().min(1).max(500) }) }), async (req, res) => {
  const v = await assertApprover(req, P(req).id);
  if (v.status !== 'PENDING_APPROVAL') throw ApiError.conflict('Only pending visits can be queried');
  await prisma.$transaction([
    prisma.visitEvent.create({ data: { visitId: v.id, type: 'INFO_REQUESTED', actorId: req.auth!.userId, note: req.body.comments } }),
    prisma.approval.updateMany({ where: { visitId: v.id, status: 'PENDING' }, data: { status: 'INFO_REQUESTED', approverId: req.auth!.userId, comments: req.body.comments } }),
  ]);
  await informRequester(v, v.visitor.email, { kind: 'APPROVAL', title: 'More information requested', body: req.body.comments, link: `/app/visitors/${v.visitorId}` });
  await audit(req, { action: 'visit.info_requested', entityType: 'Visit', entityId: v.visitCode, description: `requested more information for ${v.visitor.firstName} ${v.visitor.lastName}`, organizationId: v.organizationId });
  ok(res, toVisitDto(await prisma.visit.findUniqueOrThrow({ where: { id: v.id }, include: visitInclude })));
});
