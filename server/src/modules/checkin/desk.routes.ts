import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../database/prisma';
import { requirePermission } from '../../middleware/auth';
import { tenantWhere } from '../../middleware/tenant';
import { validate } from '../../middleware/validate';
import { audit } from '../../services/audit';
import { toVisitDto, visitInclude } from '../../services/mappers';
import { notify } from '../../services/notifications';
import { getOrgSettings } from '../../services/settings';
import { ApiError, ok } from '../../utils/http';
import { loadVisit, transition } from '../visits/visit.service';

/** Reception desk: check-in, check-out, live lists and incidents. */
export const checkinRouter = Router();
export const checkoutRouter = Router();
export const incidentsRouter = Router();

checkinRouter.post('/', requirePermission('checkin:create'), validate({ body: z.object({ visitId: z.string().min(1) }) }), async (req, res) => {
  const v = await loadVisit(req, req.body.visitId);
  if (v.expectedEnd.getTime() < Date.now() - 4 * 3_600_000) throw ApiError.conflict('This pass has expired');
  const settings = await getOrgSettings(v.organizationId);
  if (settings.checkin.requirePhotoAtCheckin && !v.visitor.photoKey) throw ApiError.badRequest('A photo is required before check-in');
  const { visit, name } = await transition(req, v.id, ['APPROVED', 'INVITED'], 'CHECKED_IN', { event: 'CHECKED_IN', data: { actualCheckIn: new Date(), checkInById: req.auth!.userId }, auditAction: 'visit.checked_in', verb: 'checked in' });
  const host = await prisma.user.findUnique({ where: { id: visit.hostUserId } });
  await notify({ organizationId: visit.organizationId, userId: visit.hostUserId, kind: 'CHECK_IN', title: 'Your visitor has arrived', body: `${name} checked in at reception.`, link: `/app/visitors/${visit.visitorId}` }, prisma, settings.notifications.email ? host?.email : undefined);
  ok(res, toVisitDto(visit));
});

checkinRouter.get('/expected', requirePermission('checkin:view'), async (req, res) => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start.getTime() + 86_400_000);
  const rows = await prisma.visit.findMany({ where: { ...tenantWhere(req), status: { in: ['APPROVED', 'INVITED', 'PENDING_APPROVAL'] }, expectedStart: { gte: start, lt: end } }, include: visitInclude, orderBy: { expectedStart: 'asc' } });
  ok(res, rows.map(toVisitDto));
});

checkinRouter.get('/currently-inside', requirePermission('checkin:view'), async (req, res) => {
  const rows = await prisma.visit.findMany({ where: { ...tenantWhere(req), status: 'CHECKED_IN' }, include: visitInclude, orderBy: { actualCheckIn: 'desc' } });
  ok(res, rows.map(toVisitDto));
});

checkoutRouter.post('/', requirePermission('checkin:create'), validate({ body: z.object({ visitId: z.string().min(1), note: z.string().trim().max(300).optional() }) }), async (req, res) => {
  const { visit, name } = await transition(req, req.body.visitId, ['CHECKED_IN'], 'CHECKED_OUT', { event: 'CHECKED_OUT', note: req.body.note, data: { actualCheckOut: new Date(), checkOutById: req.auth!.userId }, auditAction: req.body.note?.startsWith('Forced') ? 'visit.force_checkout' : 'visit.checked_out', verb: 'checked out' });
  const settings = await getOrgSettings(visit.organizationId);
  if (settings.notifications.notifyHostOnCheckout) await notify({ organizationId: visit.organizationId, userId: visit.hostUserId, kind: 'CHECK_OUT', title: 'Visitor checked out', body: `${name} has left the premises.` });
  ok(res, toVisitDto(visit));
});

checkoutRouter.get('/history', requirePermission('checkin:view'), async (req, res) => {
  const rows = await prisma.visit.findMany({ where: { ...tenantWhere(req), status: 'CHECKED_OUT' }, include: visitInclude, orderBy: { actualCheckOut: 'desc' }, take: 200 });
  ok(res, rows.map(toVisitDto));
});

incidentsRouter.post('/', requirePermission('checkin:create'), validate({ body: z.object({ visitId: z.string(), severity: z.enum(['LOW', 'MEDIUM', 'HIGH']), description: z.string().trim().min(5).max(1000) }) }), async (req, res) => {
  const v = await loadVisit(req, req.body.visitId);
  const inc = await prisma.visitorIncident.create({ data: { visitId: v.id, severity: req.body.severity, description: req.body.description, reportedBy: req.auth!.userId } });
  await prisma.visitEvent.create({ data: { visitId: v.id, type: 'INCIDENT', actorId: req.auth!.userId, note: req.body.description } });
  await audit(req, { action: 'incident.reported', entityType: 'Incident', entityId: inc.id, description: `reported a ${req.body.severity.toLowerCase()} severity incident`, organizationId: v.organizationId });
  await notify({ organizationId: v.organizationId, audience: 'ADMIN', kind: 'SYSTEM', title: `Security incident (${req.body.severity.toLowerCase()})`, body: req.body.description.slice(0, 140), link: '/app/reports' });
  ok(res, { id: inc.id, visitId: inc.visitId, reportedBy: inc.reportedBy, severity: inc.severity, description: inc.description, createdAt: inc.createdAt.toISOString() }, 201);
});
