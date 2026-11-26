import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../database/prisma';
import { invalidatePermissionCache, requirePermission, requireSuperAdmin } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { audit } from '../../services/audit';
import { DEFAULT_ORG_SETTINGS, DEFAULT_PLATFORM_SETTINGS, getOrgSettings, getPlatformSettings } from '../../services/settings';
import { ApiError, noContent, ok, P } from '../../utils/http';

export const settingsRouter = Router();
export const platformRouter = Router();
export const rolesRouter = Router();
export const subscriptionsRouter = Router();

// Settings payloads are validated structurally: unknown sections are rejected, numbers bounded.
const orgSettingsSchema = z.object({
  general: z.object({ timezone: z.string().max(60), dateFormat: z.string().max(20), language: z.string().max(10) }),
  visitor: z.object({ defaultVisitorType: z.string(), photoRequired: z.boolean(), idDocumentCollection: z.enum(['OFF', 'OPTIONAL', 'REQUIRED']), maxVisitHours: z.number().min(1).max(24), emailRequired: z.boolean(), consentText: z.string().max(1000) }),
  approval: z.object({ mode: z.enum(['ALL', 'POLICY', 'NONE']), autoApproveTypes: z.array(z.string()).max(10), hostSelfApprove: z.boolean(), adminCanApprove: z.boolean(), escalateAfterMinutes: z.number().min(5).max(10080) }),
  checkin: z.object({ earlyArrivalMinutes: z.number().min(0).max(720), autoCheckoutHour: z.number().min(0).max(23), requirePhotoAtCheckin: z.boolean() }),
  selfService: z.object({ enabled: z.boolean(), allowUnknownHost: z.boolean(), welcomeMessage: z.string().max(200), selfCheckIn: z.boolean(), selfCheckOut: z.boolean(), admitWithoutApproval: z.boolean() }),
  notifications: z.object({ email: z.boolean(), sms: z.boolean(), whatsapp: z.boolean(), inApp: z.boolean(), notifyHostOnCheckout: z.boolean() }),
  security: z.object({ sessionMinutes: z.number().min(5).max(1440), passwordMinLength: z.number().min(8).max(64), mfaReady: z.boolean(), auditRetentionDays: z.number().min(30).max(3650), visitorRetentionDays: z.number().min(7).max(3650) }),
  branding: z.object({ appName: z.string().max(40), primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/), passFooter: z.string().max(120) }),
});

settingsRouter.get('/', requirePermission('settings:view'), async (req, res) => {
  const orgId = req.auth!.organizationId;
  ok(res, orgId ? await getOrgSettings(orgId) : DEFAULT_ORG_SETTINGS);
});

settingsRouter.put('/', requirePermission('settings:edit'), validate({ body: orgSettingsSchema }), async (req, res) => {
  const orgId = req.auth!.organizationId;
  if (!orgId) throw ApiError.badRequest('Organization settings require an organization context');
  await prisma.organizationSetting.upsert({ where: { organizationId_key: { organizationId: orgId, key: 'org' } }, create: { organizationId: orgId, key: 'org', value: req.body }, update: { value: req.body } });
  await audit(req, { action: 'settings.updated', entityType: 'Settings', entityId: 'org', description: 'updated organization settings' });
  ok(res, await getOrgSettings(orgId));
});

platformRouter.get('/settings', requireSuperAdmin, async (_req, res) => ok(res, await getPlatformSettings()));
platformRouter.put('/settings', requireSuperAdmin, async (req, res) => {
  const merged = { ...DEFAULT_PLATFORM_SETTINGS, ...(req.body as object) };
  if (typeof merged.maintenanceMode !== 'boolean') throw ApiError.badRequest('Invalid settings');
  await prisma.systemSetting.upsert({ where: { key: 'platform' }, create: { key: 'platform', value: merged }, update: { value: merged } });
  await audit(req, { action: 'platform.settings_updated', entityType: 'PlatformSettings', entityId: 'platform', description: 'updated platform settings', organizationId: null });
  ok(res, merged);
});

/* ── Roles & permissions ── */
const LOCKED_SUPER = ['roles:view', 'roles:edit', 'platform:view', 'platform:edit'];

rolesRouter.get('/', async (_req, res) => {
  const roles = await prisma.role.findMany({ include: { permissions: { include: { permission: true } } }, orderBy: { createdAt: 'asc' } });
  ok(res, roles.map((r) => ({ id: r.key, name: r.name, description: r.description ?? '', builtIn: r.builtIn, baseRole: r.baseRole, permissions: r.permissions.map((p) => p.permission.key) })));
});

rolesRouter.put(
  '/:key',
  requireSuperAdmin,
  validate({ body: z.object({ name: z.string().trim().min(1).max(60), description: z.string().max(200).optional(), baseRole: z.enum(['USER', 'ADMIN', 'SUPER_ADMIN']), permissions: z.array(z.string().regex(/^[a-z]+:[a-z]+$/)).max(200) }) }),
  async (req, res) => {
    const key = P(req).key;
    if (!/^(USER|ADMIN|SUPER_ADMIN|CUSTOM_[A-Z0-9_]{1,40})$/.test(key)) throw ApiError.badRequest('Invalid role key');
    const existing = await prisma.role.findUnique({ where: { key } });
    if (!existing && req.body.baseRole === 'SUPER_ADMIN') throw ApiError.badRequest('Custom roles cannot be Super Admin');
    let perms: string[] = req.body.permissions;
    if (key === 'SUPER_ADMIN') perms = [...new Set([...perms, ...LOCKED_SUPER])]; // cannot lock the platform out
    const permRows = await prisma.permission.findMany({ where: { key: { in: perms } } });
    const role = await prisma.role.upsert({
      where: { key },
      create: { key, name: req.body.name, description: req.body.description, baseRole: req.body.baseRole, builtIn: false },
      update: { name: existing?.builtIn ? existing.name : req.body.name, description: req.body.description },
    });
    await prisma.$transaction([prisma.rolePermission.deleteMany({ where: { roleId: role.id } }), prisma.rolePermission.createMany({ data: permRows.map((p) => ({ roleId: role.id, permissionId: p.id })) })]);
    invalidatePermissionCache();
    await audit(req, { action: 'role.updated', entityType: 'Role', entityId: key, description: `updated permissions for role ${role.name}`, organizationId: null });
    ok(res, { id: role.key, name: role.name, description: role.description ?? '', builtIn: role.builtIn, baseRole: role.baseRole, permissions: permRows.map((p) => p.key) });
  },
);

rolesRouter.delete('/:key', requireSuperAdmin, async (req, res) => {
  const role = await prisma.role.findUnique({ where: { key: P(req).key }, include: { _count: { select: { users: true } } } });
  if (!role) throw ApiError.notFound('Role');
  if (role.builtIn) throw ApiError.badRequest('Built-in roles cannot be deleted');
  if (role._count.users) throw ApiError.conflict('Reassign users before deleting this role');
  await prisma.role.delete({ where: { id: role.id } });
  invalidatePermissionCache();
  await audit(req, { action: 'role.deleted', entityType: 'Role', entityId: role.key, description: `deleted role ${role.name}`, organizationId: null });
  noContent(res);
});

/* ── Subscriptions (billing provider integration is a placeholder) ── */
subscriptionsRouter.get('/plans', async (_req, res) => ok(res, await prisma.subscriptionPlan.findMany({ orderBy: { priceMonthlyInPaise: 'asc' } })));
subscriptionsRouter.get('/', requireSuperAdmin, async (_req, res) => ok(res, await prisma.subscription.findMany({ include: { plan: true, organization: { select: { name: true, status: true } } } })));
/**
 * Plan changes update entitlements immediately. When a billing provider (Stripe, Razorpay…)
 * is connected, create/modify the provider subscription here and store its id in externalRef.
 */
subscriptionsRouter.post('/:orgId/change-plan', requireSuperAdmin, validate({ body: z.object({ plan: z.enum(['FREE', 'BASIC', 'PROFESSIONAL', 'ENTERPRISE']) }) }), async (req, res) => {
  const plan = await prisma.subscriptionPlan.findUniqueOrThrow({ where: { code: req.body.plan } });
  const sub = await prisma.subscription.update({ where: { organizationId: P(req).orgId }, data: { planId: plan.id }, include: { plan: true } });
  await audit(req, { action: 'subscription.changed', entityType: 'Subscription', entityId: P(req).orgId, description: `changed plan to ${plan.name}`, organizationId: P(req).orgId });
  ok(res, sub);
});
