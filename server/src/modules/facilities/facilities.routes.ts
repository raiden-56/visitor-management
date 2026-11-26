import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../database/prisma';
import { requirePermission } from '../../middleware/auth';
import { assertTenant, tenantFor, tenantWhere } from '../../middleware/tenant';
import { validate } from '../../middleware/validate';
import { audit } from '../../services/audit';
import { toDepartmentDto, toFacilityDto } from '../../services/mappers';
import { ApiError, noContent, ok, P } from '../../utils/http';

export const facilitiesRouter = Router();
export const departmentsRouter = Router();

const time = z.string().regex(/^\d{2}:\d{2}$/);
const facilityBody = z.object({
  organizationId: z.string().optional(),
  name: z.string().trim().min(1).max(120),
  code: z.string().trim().toUpperCase().min(2).max(10),
  address: z.string().trim().max(200).optional(),
  city: z.string().trim().max(60).optional(),
  timezone: z.string().max(60).optional(),
  contactPhone: z.string().max(20).optional(),
  adminUserId: z.string().nullable().optional(),
  workingHours: z.object({ start: time, end: time, days: z.string().max(40) }).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).optional(),
});

const toRow = (b: Partial<z.infer<typeof facilityBody>>) => {
  const { workingHours, organizationId: _o, ...rest } = b;
  return { ...rest, ...(workingHours ? { openTime: workingHours.start, closeTime: workingHours.end, workingDays: workingHours.days } : {}) };
};

facilitiesRouter.get('/', requirePermission('facilities:view'), async (req, res) => {
  ok(res, (await prisma.facility.findMany({ where: tenantWhere(req), orderBy: { name: 'asc' } })).map(toFacilityDto));
});

facilitiesRouter.post('/', requirePermission('facilities:create'), validate({ body: facilityBody }), async (req, res) => {
  const b = req.body as z.infer<typeof facilityBody>;
  const f = await prisma.facility.create({ data: { ...toRow(b), name: b.name, code: b.code, organizationId: tenantFor(req, b.organizationId) } });
  await audit(req, { action: 'facility.created', entityType: 'Facility', entityId: f.id, description: `created facility ${f.name}`, organizationId: f.organizationId });
  ok(res, toFacilityDto(f), 201);
});

/** Admins may edit their own facilities (hours, contact); Super Admins any. */
facilitiesRouter.put('/:id', validate({ body: facilityBody.partial() }), async (req, res) => {
  const a = req.auth!;
  if (!a.permissions.has('facilities:edit') && !a.permissions.has('settings:edit')) throw ApiError.forbidden();
  const f = assertTenant(req, await prisma.facility.findUnique({ where: { id: P(req).id } }), 'Facility');
  const updated = await prisma.facility.update({ where: { id: f.id }, data: toRow(req.body) });
  await audit(req, { action: 'facility.updated', entityType: 'Facility', entityId: f.id, description: `updated facility ${updated.name}`, organizationId: f.organizationId });
  ok(res, toFacilityDto(updated));
});

const deptBody = z.object({ name: z.string().trim().min(1).max(80), code: z.string().trim().toUpperCase().min(1).max(6), floor: z.string().trim().max(80).optional().nullable(), headUserId: z.string().optional().nullable(), organizationId: z.string().optional() });

departmentsRouter.get('/', async (req, res) => {
  ok(res, (await prisma.department.findMany({ where: tenantWhere(req), orderBy: { name: 'asc' } })).map(toDepartmentDto));
});

departmentsRouter.post('/', requirePermission('departments:create'), validate({ body: deptBody }), async (req, res) => {
  const { organizationId, ...b } = req.body as z.infer<typeof deptBody>;
  const d = await prisma.department.create({ data: { ...b, organizationId: tenantFor(req, organizationId) } });
  await audit(req, { action: 'department.created', entityType: 'Department', entityId: d.id, description: `created department ${d.name}`, organizationId: d.organizationId });
  ok(res, toDepartmentDto(d), 201);
});

departmentsRouter.put('/:id', requirePermission('departments:edit'), validate({ body: deptBody.partial() }), async (req, res) => {
  const d = assertTenant(req, await prisma.department.findUnique({ where: { id: P(req).id } }), 'Department');
  const { organizationId: _o, ...b } = req.body as Partial<z.infer<typeof deptBody>>;
  const updated = await prisma.department.update({ where: { id: d.id }, data: b });
  await audit(req, { action: 'department.updated', entityType: 'Department', entityId: d.id, description: `updated department ${updated.name}`, organizationId: d.organizationId });
  ok(res, toDepartmentDto(updated));
});

departmentsRouter.delete('/:id', requirePermission('departments:delete'), async (req, res) => {
  const d = assertTenant(req, await prisma.department.findUnique({ where: { id: P(req).id }, include: { _count: { select: { users: true, visits: true } } } }), 'Department');
  if (d._count.users) throw ApiError.conflict('Move members to another department first');
  if (d._count.visits) throw ApiError.conflict('This department has visit history and cannot be deleted');
  await prisma.department.delete({ where: { id: d.id } });
  await audit(req, { action: 'department.deleted', entityType: 'Department', entityId: d.id, description: `deleted department ${d.name}`, organizationId: d.organizationId });
  noContent(res);
});
