import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../database/prisma';
import { requireSuperAdmin } from '../../middleware/auth';
import { assertTenant, tenantWhere } from '../../middleware/tenant';
import { validate } from '../../middleware/validate';
import { audit } from '../../services/audit';
import { toOrgDto } from '../../services/mappers';
import { DEFAULT_ORG_SETTINGS } from '../../services/settings';
import { ApiError, noContent, ok, P } from '../../utils/http';

export const organizationsRouter = Router();
const include = { subscription: { include: { plan: true } } } as const;

const body = z.object({
  name: z.string().trim().min(1).max(120),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,6}$/),
  industry: z.string().trim().max(80).optional(),
  address: z.string().trim().max(200).optional(),
  city: z.string().trim().max(60).optional(),
  contactEmail: z.string().trim().email(),
  contactPhone: z.string().trim().max(20).optional(),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  plan: z.enum(['FREE', 'BASIC', 'PROFESSIONAL', 'ENTERPRISE']).optional(),
});

organizationsRouter.get('/', async (req, res) => {
  const where = req.auth!.baseRole === 'SUPER_ADMIN' ? {} : { id: req.auth!.organizationId ?? '' };
  ok(res, (await prisma.organization.findMany({ where, include, orderBy: { name: 'asc' } })).map(toOrgDto));
});

organizationsRouter.get('/:id', async (req, res) => {
  const o = await prisma.organization.findUnique({ where: { id: P(req).id }, include });
  assertTenant(req, o ? { ...o, organizationId: o.id } : null, 'Organization');
  ok(res, toOrgDto(o!));
});

organizationsRouter.post('/', requireSuperAdmin, validate({ body }), async (req, res) => {
  const { plan = 'BASIC', ...data } = req.body as z.infer<typeof body>;
  const planRow = await prisma.subscriptionPlan.findUniqueOrThrow({ where: { code: plan } });
  const o = await prisma.organization.create({
    data: {
      ...data,
      subscription: { create: { planId: planRow.id, renewsAt: new Date(Date.now() + 365 * 86_400_000) } },
      settings: { create: { key: 'org', value: DEFAULT_ORG_SETTINGS } },
    },
    include,
  });
  await audit(req, { action: 'organization.created', entityType: 'Organization', entityId: o.id, description: `created organization ${o.name}`, organizationId: o.id });
  ok(res, toOrgDto(o), 201);
});

organizationsRouter.put('/:id', validate({ body: body.partial() }), async (req, res) => {
  const a = req.auth!;
  // Org admins can edit their own organization's profile; plan changes are Super Admin only.
  if (a.baseRole !== 'SUPER_ADMIN' && !(a.permissions.has('settings:edit') && a.organizationId === P(req).id)) throw ApiError.forbidden();
  const { plan, code, ...data } = req.body as Partial<z.infer<typeof body>>;
  if (plan && a.baseRole === 'SUPER_ADMIN') {
    const p = await prisma.subscriptionPlan.findUniqueOrThrow({ where: { code: plan } });
    await prisma.subscription.update({ where: { organizationId: P(req).id }, data: { planId: p.id } });
    await audit(req, { action: 'subscription.changed', entityType: 'Subscription', entityId: P(req).id, description: `changed plan to ${p.name}`, organizationId: P(req).id });
  }
  const o = await prisma.organization.update({ where: { id: P(req).id }, data: { ...data, ...(a.baseRole === 'SUPER_ADMIN' && code ? { code } : {}) }, include });
  await audit(req, { action: 'organization.updated', entityType: 'Organization', entityId: o.id, description: `updated organization ${o.name}`, organizationId: o.id });
  ok(res, toOrgDto(o));
});

organizationsRouter.patch('/:id/status', requireSuperAdmin, validate({ body: z.object({ status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']) }) }), async (req, res) => {
  const o = await prisma.organization.update({ where: { id: P(req).id }, data: { status: req.body.status }, include });
  if (req.body.status !== 'ACTIVE') {
    // Sign out everyone in the tenant immediately
    await prisma.refreshToken.updateMany({ where: { user: { organizationId: o.id }, revokedAt: null }, data: { revokedAt: new Date() } });
  }
  await audit(req, { action: `organization.${req.body.status === 'ACTIVE' ? 'activated' : 'suspended'}`, entityType: 'Organization', entityId: o.id, description: `${req.body.status === 'ACTIVE' ? 'activated' : 'suspended'} organization ${o.name}`, organizationId: o.id });
  ok(res, toOrgDto(o));
});

organizationsRouter.delete('/:id', requireSuperAdmin, async (req, res) => {
  const o = await prisma.organization.findUnique({ where: { id: P(req).id } });
  if (!o) throw ApiError.notFound('Organization');
  // Visits reference users/facilities with Restrict — remove tenant data in dependency order
  await prisma.$transaction([
    prisma.visit.deleteMany({ where: { organizationId: o.id } }),
    prisma.visitor.deleteMany({ where: { organizationId: o.id } }),
    prisma.organization.delete({ where: { id: o.id } }),
  ]);
  await audit(req, { action: 'organization.deleted', entityType: 'Organization', entityId: o.id, description: `deleted organization ${o.name} and all its data`, organizationId: null });
  noContent(res);
});

/** Org statistics for the detail page. */
organizationsRouter.get('/:id/stats', async (req, res) => {
  const where = { ...tenantWhere(req), organizationId: P(req).id };
  assertTenant(req, { organizationId: P(req).id }, 'Organization');
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [users, facilities, visits30] = await Promise.all([prisma.user.count({ where }), prisma.facility.count({ where }), prisma.visit.count({ where: { ...where, expectedStart: { gte: since } } })]);
  ok(res, { users, facilities, visits30 });
});
