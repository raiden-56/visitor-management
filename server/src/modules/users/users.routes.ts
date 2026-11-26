import { Router, type Request } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { env } from '../../config/env';
import { prisma } from '../../database/prisma';
import { requirePermission } from '../../middleware/auth';
import { assertTenant, tenantFor, tenantWhere } from '../../middleware/tenant';
import { validate } from '../../middleware/validate';
import { audit } from '../../services/audit';
import { toUserDto } from '../../services/mappers';
import { providers } from '../../services/notifications';
import { randomToken, sha256 } from '../../utils/crypto';
import { ApiError, noContent, ok, P } from '../../utils/http';

export const usersRouter = Router();
const include = { roles: { include: { role: true } } } as const;

const body = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().max(20).optional().nullable(),
  designation: z.string().trim().max(80).optional().nullable(),
  role: z.string().min(1),
  organizationId: z.string().nullable().optional(),
  facilityId: z.string().nullable().optional(),
  departmentId: z.string().nullable().optional(),
});

/** Role assignment scope: only Super Admins may grant Super Admin-based roles. */
async function resolveRole(req: Request, key: string) {
  const role = await prisma.role.findUnique({ where: { key } });
  if (!role) throw ApiError.badRequest('Unknown role');
  if (role.baseRole === 'SUPER_ADMIN' && req.auth!.baseRole !== 'SUPER_ADMIN') throw ApiError.forbidden('You cannot assign this role');
  return role;
}

async function sendInvite(userId: string, email: string) {
  const token = randomToken(32);
  await prisma.passwordResetToken.create({ data: { userId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 72 * 3_600_000) } });
  await providers.email.send(email, "You've been invited to GateFlow", `Set your password within 72 hours:\n${env.APP_URL}/reset-password?token=${token}`);
}

usersRouter.get('/', requirePermission('users:view'), async (req, res) => {
  const rows = await prisma.user.findMany({ where: tenantWhere(req), include, orderBy: { firstName: 'asc' } });
  ok(res, rows.map(toUserDto));
});

usersRouter.get('/:id', requirePermission('users:view'), async (req, res) => {
  ok(res, toUserDto(assertTenant(req, await prisma.user.findUnique({ where: { id: P(req).id }, include }), 'User')));
});

usersRouter.post('/', requirePermission('users:create'), validate({ body }), async (req, res) => {
  const b = req.body as z.infer<typeof body>;
  const role = await resolveRole(req, b.role);
  const organizationId = role.baseRole === 'SUPER_ADMIN' ? null : tenantFor(req, b.organizationId);
  const user = await prisma.user.create({
    data: {
      firstName: b.firstName,
      lastName: b.lastName,
      email: b.email,
      phone: b.phone,
      designation: b.designation,
      organizationId,
      facilityId: b.facilityId,
      departmentId: b.departmentId,
      // Unusable random password until the invitee sets one
      passwordHash: await bcrypt.hash(randomToken(32), 10),
      roles: { create: { roleId: role.id } },
    },
    include,
  });
  await sendInvite(user.id, user.email);
  await audit(req, { action: 'user.created', entityType: 'User', entityId: user.id, description: `created user ${user.firstName} ${user.lastName} (${role.name})`, organizationId });
  ok(res, toUserDto(user), 201);
});

usersRouter.put('/:id', validate({ body: body.partial() }), async (req, res) => {
  const existing = assertTenant(req, await prisma.user.findUnique({ where: { id: P(req).id }, include }), 'User');
  const self = existing.id === req.auth!.userId;
  if (!self && !req.auth!.permissions.has('users:edit')) throw ApiError.forbidden();
  const b = req.body as Partial<z.infer<typeof body>>;
  // Users editing their own profile can change only personal fields
  const data: Record<string, unknown> = { firstName: b.firstName, lastName: b.lastName, phone: b.phone, designation: b.designation };
  if (req.auth!.permissions.has('users:edit')) {
    Object.assign(data, { departmentId: b.departmentId, facilityId: b.facilityId, email: b.email });
    if (b.role && b.role !== existing.roles[0]?.role.key) {
      if (existing.roles[0]?.role.baseRole === 'SUPER_ADMIN' && req.auth!.baseRole !== 'SUPER_ADMIN') throw ApiError.forbidden();
      const role = await resolveRole(req, b.role);
      await prisma.userRole.deleteMany({ where: { userId: existing.id } });
      await prisma.userRole.create({ data: { userId: existing.id, roleId: role.id } });
    }
  }
  const user = await prisma.user.update({ where: { id: existing.id }, data, include });
  await audit(req, { action: 'user.updated', entityType: 'User', entityId: user.id, description: `updated user ${user.firstName} ${user.lastName}`, organizationId: user.organizationId });
  ok(res, toUserDto(user));
});

usersRouter.patch('/:id/status', requirePermission('users:edit'), validate({ body: z.object({ status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']) }) }), async (req, res) => {
  const u = assertTenant(req, await prisma.user.findUnique({ where: { id: P(req).id }, include }), 'User');
  if (u.id === req.auth!.userId) throw ApiError.badRequest('You cannot change your own status');
  if (u.roles[0]?.role.baseRole === 'SUPER_ADMIN' && req.auth!.baseRole !== 'SUPER_ADMIN') throw ApiError.forbidden();
  const updated = await prisma.user.update({ where: { id: u.id }, data: { status: req.body.status }, include });
  if (req.body.status !== 'ACTIVE') await prisma.refreshToken.updateMany({ where: { userId: u.id, revokedAt: null }, data: { revokedAt: new Date() } });
  await audit(req, { action: `user.${req.body.status.toLowerCase()}`, entityType: 'User', entityId: u.id, description: `set ${u.firstName} ${u.lastName} to ${req.body.status.toLowerCase()}`, organizationId: u.organizationId });
  ok(res, toUserDto(updated));
});

usersRouter.post('/:id/reset-password', async (req, res) => {
  const u = assertTenant(req, await prisma.user.findUnique({ where: { id: P(req).id } }), 'User');
  if (u.id !== req.auth!.userId && !req.auth!.permissions.has('users:edit')) throw ApiError.forbidden();
  await sendInvite(u.id, u.email);
  await audit(req, { action: 'user.password_reset', entityType: 'User', entityId: u.id, description: `sent a password reset link to ${u.email}`, organizationId: u.organizationId });
  noContent(res);
});

usersRouter.delete('/:id', requirePermission('users:delete'), async (req, res) => {
  const u = assertTenant(req, await prisma.user.findUnique({ where: { id: P(req).id } }), 'User');
  if (u.id === req.auth!.userId) throw ApiError.badRequest('You cannot delete yourself');
  const hosted = await prisma.visit.count({ where: { hostUserId: u.id } });
  if (hosted) throw ApiError.conflict('This user hosts visits. Deactivate them instead to keep history intact.');
  await prisma.user.delete({ where: { id: u.id } });
  await audit(req, { action: 'user.deleted', entityType: 'User', entityId: u.id, description: `deleted user ${u.email}`, organizationId: u.organizationId });
  noContent(res);
});
