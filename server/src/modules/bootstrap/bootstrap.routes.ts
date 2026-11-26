import { Router } from 'express';
import { prisma } from '../../database/prisma';
import { tenantWhere } from '../../middleware/tenant';
import { toDepartmentDto, toFacilityDto, toOrgDto, toUserDto, toVisitDto, toVisitorDto, visitInclude } from '../../services/mappers';
import { DEFAULT_PLATFORM_SETTINGS, getOrgSettings, getPlatformSettings } from '../../services/settings';
import { ok } from '../../utils/http';
import { toAuditDto } from '../audit-logs/audit.routes';
import { myNotificationsWhere, toNotificationDto } from '../notifications/notifications.routes';

/**
 * One round-trip workspace snapshot for the web app, scoped to the caller.
 * Visits: last 90 days + all future. Users with the USER role only receive their own visits.
 */
export const bootstrapRouter = Router();

bootstrapRouter.get('/', async (req, res) => {
  const a = req.auth!;
  const scope = tenantWhere(req);
  const since = new Date(Date.now() - 90 * 86_400_000);
  const visitWhere = { ...scope, expectedStart: { gte: since }, ...(a.baseRole === 'USER' ? { OR: [{ hostUserId: a.userId }, { createdById: a.userId }] } : {}) };
  const isAdmin = a.baseRole !== 'USER';

  const [orgs, facilities, departments, users, visits, notifications, auditLogs, roles] = await Promise.all([
    prisma.organization.findMany({ where: a.baseRole === 'SUPER_ADMIN' ? {} : { id: a.organizationId ?? '' }, include: { subscription: { include: { plan: true } } } }),
    prisma.facility.findMany({ where: scope }),
    prisma.department.findMany({ where: scope }),
    prisma.user.findMany({ where: scope, include: { roles: { include: { role: true } } } }),
    prisma.visit.findMany({ where: visitWhere, include: visitInclude, orderBy: { expectedStart: 'desc' }, take: 5000 }),
    prisma.notification.findMany({ where: myNotificationsWhere(req), orderBy: { createdAt: 'desc' }, take: 100 }),
    isAdmin && a.permissions.has('audit:view') ? prisma.auditLog.findMany({ where: scope, orderBy: { createdAt: 'desc' }, take: 500 }) : Promise.resolve([]),
    prisma.role.findMany({ include: { permissions: { include: { permission: true } } } }),
  ]);

  const visitorIds = [...new Set(visits.map((v) => v.visitorId))];
  const visitors = await prisma.visitor.findMany({ where: isAdmin ? { ...scope } : { ...scope, id: { in: visitorIds } } });
  const incidents = isAdmin ? await prisma.visitorIncident.findMany({ where: { visit: scope }, orderBy: { createdAt: 'desc' }, take: 200 }) : [];
  const settings = Object.fromEntries(await Promise.all(orgs.map(async (o) => [o.id, await getOrgSettings(o.id)] as const)));

  // Users without users:view still need host names, but not contact details of colleagues
  const userDtos = users.map(toUserDto).map((u) => (a.permissions.has('users:view') || u.id === a.userId ? u : { ...u, phone: '', email: '' }));

  ok(res, {
    organizations: orgs.map(toOrgDto),
    facilities: facilities.map(toFacilityDto),
    departments: departments.map(toDepartmentDto),
    users: userDtos,
    visitors: visitors.map(toVisitorDto),
    visits: visits.map(toVisitDto),
    notifications: notifications.map(toNotificationDto),
    auditLogs: auditLogs.map(toAuditDto),
    incidents: incidents.map((i) => ({ id: i.id, visitId: i.visitId, reportedBy: i.reportedBy, severity: i.severity, description: i.description, createdAt: i.createdAt.toISOString() })),
    roles: roles.map((r) => ({ id: r.key, name: r.name, description: r.description ?? '', builtIn: r.builtIn, baseRole: r.baseRole, permissions: r.permissions.map((p) => p.permission.key) })),
    settings,
    platformSettings: a.baseRole === 'SUPER_ADMIN' ? await getPlatformSettings() : DEFAULT_PLATFORM_SETTINGS,
  });
});
