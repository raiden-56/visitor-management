import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../../config/env';
import { prisma } from '../../database/prisma';
import { requirePermission } from '../../middleware/auth';
import { assertTenant, tenantFor, tenantWhere } from '../../middleware/tenant';
import { validate } from '../../middleware/validate';
import { audit } from '../../services/audit';
import { toVisitorDto } from '../../services/mappers';
import { newPhotoKey, sniffImage, storage } from '../../services/storage';
import { visitorCode } from '../../utils/crypto';
import { ApiError, noContent, ok, P } from '../../utils/http';
import { pageMeta, paginationQuery, toPrismaPage } from '../../utils/pagination';

export const visitorsRouter = Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 } });

const phone = z.string().trim().regex(/^\+?\d[\d\s-]{7,15}\d$/, 'Invalid phone number');
const opt = (max: number) => z.string().trim().max(max).optional().nullable();
export const visitorBody = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'UNDISCLOSED']).default('UNDISCLOSED'),
  phone,
  email: z.string().trim().email().optional().nullable().or(z.literal('')),
  address: opt(160),
  city: opt(60),
  state: opt(60),
  country: opt(60),
  company: opt(80),
  designation: opt(80),
  visitorType: z.enum(['GUEST', 'VENDOR', 'CLIENT', 'CONTRACTOR', 'INTERVIEW', 'DELIVERY', 'EMPLOYEE_GUEST', 'OTHER']).default('GUEST'),
  idDocType: z.enum(['NONE', 'AADHAAR', 'PAN', 'PASSPORT', 'DRIVING_LICENCE', 'VOTER_ID', 'COMPANY_ID']).default('NONE'),
  // Only the last 4 characters are accepted — full ID numbers never reach the database.
  idDocLast4: z.string().trim().max(4).optional().nullable(),
  vehicleNumber: opt(16),
  emergencyContact: opt(20),
  archived: z.boolean().optional(),
  organizationId: z.string().optional(),
  facilityId: z.string().optional(),
});

const clean = (b: z.infer<typeof visitorBody>) => {
  const { organizationId: _o, facilityId: _f, ...rest } = b;
  return { ...rest, email: rest.email || null };
};

visitorsRouter.get('/', requirePermission('visitors:view'), validate({ query: paginationQuery.extend({ archived: z.coerce.boolean().optional(), type: z.string().optional() }) }), async (req, res) => {
  const q = req.query as unknown as z.infer<typeof paginationQuery> & { archived?: boolean; type?: string };
  const where = {
    ...tenantWhere(req),
    archived: q.archived ?? false,
    ...(q.type ? { visitorType: q.type as never } : {}),
    ...(q.q ? { OR: [{ firstName: { contains: q.q, mode: 'insensitive' as const } }, { lastName: { contains: q.q, mode: 'insensitive' as const } }, { phone: { contains: q.q } }, { company: { contains: q.q, mode: 'insensitive' as const } }, { visitorCode: { contains: q.q, mode: 'insensitive' as const } }] } : {}),
  };
  const [rows, total] = await Promise.all([prisma.visitor.findMany({ where, orderBy: { createdAt: q.order }, ...toPrismaPage(q) }), prisma.visitor.count({ where })]);
  ok(res, rows.map(toVisitorDto), 200, pageMeta(q, total));
});

visitorsRouter.get('/:id', requirePermission('visitors:view'), async (req, res) => {
  ok(res, toVisitorDto(assertTenant(req, await prisma.visitor.findUnique({ where: { id: P(req).id } }), 'Visitor')));
});

visitorsRouter.post('/', requirePermission('visitors:create'), validate({ body: visitorBody }), async (req, res) => {
  const b = req.body as z.infer<typeof visitorBody>;
  const organizationId = tenantFor(req, b.organizationId);
  const facilityId = b.facilityId ?? req.auth!.facilityId ?? (await prisma.facility.findFirst({ where: { organizationId } }))?.id;
  if (!facilityId) throw ApiError.badRequest('No facility configured');
  assertTenant(req, await prisma.facility.findUnique({ where: { id: facilityId } }), 'Facility');
  const v = await prisma.visitor.create({ data: { ...clean(b), visitorCode: visitorCode(), organizationId, facilityId, createdById: req.auth!.userId, consentAt: new Date() } });
  await audit(req, { action: 'visitor.registered', entityType: 'Visitor', entityId: v.visitorCode, description: `registered visitor ${v.firstName} ${v.lastName}`, organizationId });
  ok(res, toVisitorDto(v), 201);
});

visitorsRouter.put('/:id', requirePermission('visitors:create'), validate({ body: visitorBody.partial() }), async (req, res) => {
  const existing = assertTenant(req, await prisma.visitor.findUnique({ where: { id: P(req).id } }), 'Visitor');
  // Hosts may update visitors they register again; editing other records needs visitors:edit
  if (!req.auth!.permissions.has('visitors:edit') && existing.createdById !== req.auth!.userId) throw ApiError.forbidden();
  const v = await prisma.visitor.update({ where: { id: existing.id }, data: clean(req.body as z.infer<typeof visitorBody>) });
  await audit(req, { action: 'visitor.updated', entityType: 'Visitor', entityId: v.visitorCode, description: `updated visitor ${v.firstName} ${v.lastName}`, organizationId: v.organizationId });
  ok(res, toVisitorDto(v));
});

/** Right-to-erasure: deletes the visitor, their photo and all visits. */
visitorsRouter.delete('/:id', requirePermission('visitors:delete'), async (req, res) => {
  const v = assertTenant(req, await prisma.visitor.findUnique({ where: { id: P(req).id } }), 'Visitor');
  if (v.photoKey) await storage.remove(v.photoKey);
  await prisma.visitor.delete({ where: { id: v.id } });
  await audit(req, { action: 'visitor.deleted', entityType: 'Visitor', entityId: v.visitorCode, description: `permanently deleted visitor record ${v.visitorCode}`, organizationId: v.organizationId });
  noContent(res);
});

visitorsRouter.post('/:id/photo', requirePermission('visitors:create'), upload.single('photo'), async (req, res) => {
  const v = assertTenant(req, await prisma.visitor.findUnique({ where: { id: P(req).id } }), 'Visitor');
  if (!req.file) throw ApiError.badRequest('No file uploaded');
  const type = sniffImage(req.file.buffer);
  if (!type) throw ApiError.badRequest('Only JPEG, PNG or WebP images are accepted');
  const key = newPhotoKey(v.organizationId, type.split('/')[1]);
  await storage.put(key, req.file.buffer, type);
  if (v.photoKey) await storage.remove(v.photoKey);
  await prisma.visitor.update({ where: { id: v.id }, data: { photoKey: key } });
  ok(res, { photoUrl: storage.signedUrl(key) });
});
