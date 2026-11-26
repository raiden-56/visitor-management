import { Router, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { env } from '../../config/env';
import { prisma } from '../../database/prisma';
import { authenticate, signAccessToken } from '../../middleware/auth';
import { authLimiter, requireCsrfHeader } from '../../middleware/security';
import { validate } from '../../middleware/validate';
import { audit } from '../../services/audit';
import { providers } from '../../services/notifications';
import { getPlatformSettings } from '../../services/settings';
import { randomToken, sha256 } from '../../utils/crypto';
import { ApiError, noContent, ok } from '../../utils/http';

export const authRouter = Router();

const REFRESH_COOKIE = 'gf_rt';
const DUMMY_HASH = bcrypt.hashSync('timing-equalizer-not-a-password', 12);
const cookieOpts = (maxAgeMs: number) => ({ httpOnly: true, secure: env.isProd, sameSite: 'strict' as const, path: '/api/auth', maxAge: maxAgeMs });

async function sessionUser(userId: string) {
  const u = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { roles: { include: { role: true } } } });
  const role = u.roles[0].role;
  return { id: u.id, name: `${u.firstName} ${u.lastName}`, email: u.email, role: role.key, baseRole: role.baseRole, organizationId: u.organizationId, facilityId: u.facilityId ?? undefined };
}

async function issueRefresh(req: Request, res: Response, userId: string, family: string, remember: boolean) {
  const token = randomToken();
  const days = remember ? env.REFRESH_TOKEN_TTL_DAYS : 1;
  await prisma.refreshToken.create({ data: { userId, family, tokenHash: sha256(token), expiresAt: new Date(Date.now() + days * 86_400_000), userAgent: req.headers['user-agent']?.slice(0, 200), ipAddress: req.ip } });
  res.cookie(REFRESH_COOKIE, `${token}.${remember ? 1 : 0}`, cookieOpts(days * 86_400_000));
}

const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(200), remember: z.boolean().default(false) });

authRouter.post('/login', authLimiter, validate({ body: loginSchema }), async (req, res) => {
  const { email, password, remember } = req.body as z.infer<typeof loginSchema>;
  const platform = await getPlatformSettings();
  const user = await prisma.user.findUnique({ where: { email }, include: { organization: true, roles: { include: { role: true } } } });
  const generic = ApiError.unauthorized('Incorrect email or password');

  if (!user) {
    await bcrypt.compare(password, DUMMY_HASH); // equalize timing so unknown emails aren't detectable
    throw generic;
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) throw new ApiError(423, 'LOCKED', 'Too many failed attempts. Try again in 15 minutes.');
  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    const fails = user.failedLoginCount + 1;
    const lock = fails >= platform.auth.lockoutAttempts;
    await prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: lock ? 0 : fails, lockedUntil: lock ? new Date(Date.now() + 15 * 60_000) : null } });
    await audit(null, { action: 'auth.failed_login', entityType: 'Auth', entityId: user.id, description: lock ? `${fails} failed sign-in attempts — account locked` : 'failed sign-in attempt', organizationId: user.organizationId });
    throw generic;
  }
  if (user.status !== 'ACTIVE') throw ApiError.forbidden('Your account is not active. Contact your administrator.');
  if (user.organization && user.organization.status !== 'ACTIVE') throw ApiError.forbidden('Your organization is suspended.');
  if (platform.maintenanceMode && user.roles[0]?.role.baseRole !== 'SUPER_ADMIN') throw new ApiError(503, 'MAINTENANCE', 'GateFlow is under maintenance. Please try again later.');

  await prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
  await issueRefresh(req, res, user.id, randomToken(12), remember);
  req.auth = { userId: user.id, organizationId: user.organizationId } as Request['auth'];
  await audit(req, { action: 'auth.login', entityType: 'Auth', entityId: user.id, description: 'signed in' });
  ok(res, { user: await sessionUser(user.id), accessToken: signAccessToken(user.id, user.roles[0].role.key) });
});

/** Rotating refresh: each refresh token is single-use; reuse of a revoked token revokes the whole family. */
authRouter.post('/refresh', requireCsrfHeader, async (req, res) => {
  const raw = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  if (!raw) throw ApiError.unauthorized();
  const [token, rememberFlag] = raw.split('.');
  const row = await prisma.refreshToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!row) throw ApiError.unauthorized();
  if (row.revokedAt) {
    await prisma.refreshToken.updateMany({ where: { family: row.family, revokedAt: null }, data: { revokedAt: new Date() } });
    res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
    throw ApiError.unauthorized('Session revoked');
  }
  if (row.expiresAt < new Date()) throw ApiError.unauthorized('Session expired');
  const user = await prisma.user.findUnique({ where: { id: row.userId }, include: { roles: { include: { role: true } }, organization: true } });
  if (!user || user.status !== 'ACTIVE' || (user.organization && user.organization.status !== 'ACTIVE')) throw ApiError.unauthorized();
  await prisma.refreshToken.update({ where: { id: row.id }, data: { revokedAt: new Date() } });
  await issueRefresh(req, res, user.id, row.family, rememberFlag === '1');
  ok(res, { accessToken: signAccessToken(user.id, user.roles[0].role.key) });
});

authRouter.post('/logout', requireCsrfHeader, async (req, res) => {
  const raw = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  if (raw) {
    const row = await prisma.refreshToken.findUnique({ where: { tokenHash: sha256(raw.split('.')[0]) } });
    if (row) await prisma.refreshToken.updateMany({ where: { family: row.family }, data: { revokedAt: new Date() } });
  }
  res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
  noContent(res);
});

authRouter.get('/me', authenticate, async (req, res) => ok(res, await sessionUser(req.auth!.userId)));

authRouter.post('/forgot-password', authLimiter, validate({ body: z.object({ email: z.string().trim().toLowerCase().email() }) }), async (req, res) => {
  const user = await prisma.user.findUnique({ where: { email: req.body.email } });
  if (user && user.status === 'ACTIVE') {
    const token = randomToken(32);
    await prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 30 * 60_000) } });
    await providers.email.send(user.email, 'Reset your GateFlow password', `Use this link within 30 minutes:\n${env.APP_URL}/reset-password?token=${token}`);
  }
  // Same response whether or not the account exists (no user enumeration)
  noContent(res);
});

const passwordSchema = z.string().min(10).max(200).regex(/[A-Z]/, 'Include an uppercase letter').regex(/[0-9]/, 'Include a number');

authRouter.post('/reset-password', authLimiter, validate({ body: z.object({ token: z.string().min(20), password: passwordSchema }) }), async (req, res) => {
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: sha256(req.body.token) } });
  if (!row || row.usedAt || row.expiresAt < new Date()) throw ApiError.badRequest('This reset link is invalid or has expired');
  await prisma.$transaction([
    prisma.user.update({ where: { id: row.userId }, data: { passwordHash: await bcrypt.hash(req.body.password, 12), passwordChangedAt: new Date(), failedLoginCount: 0, lockedUntil: null } }),
    prisma.passwordResetToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
    prisma.refreshToken.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  noContent(res);
});
