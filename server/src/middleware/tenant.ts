import type { Request } from 'express';
import { ApiError } from '../utils/http';

/**
 * Tenant isolation. Every tenant-owned query is built with `tenantWhere(req)`.
 * Super Admins may optionally narrow to one organization via ?organizationId=.
 * Everyone else is pinned to their own organization — there is no way to widen it.
 */
export function tenantWhere(req: Request): { organizationId?: string } {
  const a = req.auth!;
  if (a.baseRole === 'SUPER_ADMIN') {
    const q = typeof req.query.organizationId === 'string' ? req.query.organizationId : undefined;
    return q ? { organizationId: q } : {};
  }
  if (!a.organizationId) throw ApiError.forbidden('No organization');
  return { organizationId: a.organizationId };
}

/** Organization a new record should belong to. */
export function tenantFor(req: Request, requested?: string | null): string {
  const a = req.auth!;
  if (a.baseRole === 'SUPER_ADMIN') {
    if (!requested) throw ApiError.badRequest('organizationId is required');
    return requested;
  }
  if (!a.organizationId) throw ApiError.forbidden('No organization');
  if (requested && requested !== a.organizationId) throw ApiError.forbidden();
  return a.organizationId;
}

/** Asserts a loaded record belongs to the caller's tenant (404 rather than 403 to avoid leaking existence). */
export function assertTenant<T extends { organizationId: string | null }>(req: Request, row: T | null | undefined, entity: string): T {
  if (!row) throw ApiError.notFound(entity);
  const a = req.auth!;
  if (a.baseRole !== 'SUPER_ADMIN' && row.organizationId !== a.organizationId) throw ApiError.notFound(entity);
  return row;
}
