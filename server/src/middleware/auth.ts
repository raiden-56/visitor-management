import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { prisma } from '../database/prisma';
import { ApiError } from '../utils/http';
import type { AuthContext } from '../types/express';

interface AccessClaims {
  sub: string;
  role: string;
}

/** Permission cache: role key → permissions, refreshed every 30 s so role edits apply quickly. */
const permCache = new Map<string, { perms: Set<string>; at: number }>();
export const invalidatePermissionCache = () => permCache.clear();

async function permissionsFor(roleKey: string) {
  const hit = permCache.get(roleKey);
  if (hit && Date.now() - hit.at < 30_000) return hit.perms;
  const role = await prisma.role.findUnique({ where: { key: roleKey }, include: { permissions: { include: { permission: true } } } });
  const perms = new Set(role?.permissions.map((p) => p.permission.key) ?? []);
  permCache.set(roleKey, { perms, at: Date.now() });
  return perms;
}

export function signAccessToken(userId: string, roleKey: string) {
  return jwt.sign({ sub: userId, role: roleKey } satisfies AccessClaims, env.JWT_ACCESS_SECRET, { expiresIn: `${env.ACCESS_TOKEN_TTL_MIN}m`, issuer: 'gateflow', audience: 'gateflow-web' });
}

/** Verifies the bearer token and loads a fresh auth context (status changes take effect immediately). */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) throw ApiError.unauthorized();
  let claims: AccessClaims;
  try {
    claims = jwt.verify(header.slice(7), env.JWT_ACCESS_SECRET, { issuer: 'gateflow', audience: 'gateflow-web' }) as AccessClaims;
  } catch {
    throw ApiError.unauthorized('Session expired');
  }
  const user = await prisma.user.findUnique({
    where: { id: claims.sub },
    include: { roles: { include: { role: true } }, organization: { select: { status: true } } },
  });
  if (!user || user.status !== 'ACTIVE') throw ApiError.unauthorized('Account is not active');
  if (user.organization && user.organization.status !== 'ACTIVE') throw ApiError.forbidden('Your organization is suspended');
  const role = user.roles[0]?.role;
  if (!role) throw ApiError.forbidden('No role assigned');
  const ctx: AuthContext = {
    userId: user.id,
    roleKey: role.key,
    baseRole: role.baseRole,
    organizationId: user.organizationId,
    facilityId: user.facilityId,
    permissions: await permissionsFor(role.key),
  };
  req.auth = ctx;
  next();
}

export const requirePermission =
  (...perms: string[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    const a = req.auth;
    if (!a) throw ApiError.unauthorized();
    if (!perms.every((p) => a.permissions.has(p))) throw ApiError.forbidden();
    next();
  };

export const requireSuperAdmin = (req: Request, _res: Response, next: NextFunction) => {
  if (req.auth?.baseRole !== 'SUPER_ADMIN') throw ApiError.forbidden();
  next();
};
