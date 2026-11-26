import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../../database/prisma';
import { requirePermission } from '../../middleware/auth';
import { tenantWhere } from '../../middleware/tenant';
import { validate } from '../../middleware/validate';
import { ok } from '../../utils/http';

export const reportsRouter = Router();
reportsRouter.use(requirePermission('reports:view'));

const range = z.object({ from: z.coerce.date(), to: z.coerce.date(), departmentId: z.string().optional(), facilityId: z.string().optional() });
type Range = z.infer<typeof range>;

const where = (req: Request, r: Range) => ({
  ...tenantWhere(req),
  expectedStart: { gte: r.from, lte: r.to },
  ...(r.departmentId ? { departmentId: r.departmentId } : {}),
  ...(r.facilityId ? { facilityId: r.facilityId } : {}),
});

/** Visits per day with attendance. */
reportsRouter.get('/visitors', validate({ query: range }), async (req, res) => {
  const r = req.query as unknown as Range;
  const visits = await prisma.visit.findMany({ where: where(req, r), select: { expectedStart: true, status: true } });
  const days = new Map<string, { date: string; visits: number; attended: number; noShow: number }>();
  for (const v of visits) {
    const d = v.expectedStart.toISOString().slice(0, 10);
    const row = days.get(d) ?? { date: d, visits: 0, attended: 0, noShow: 0 };
    row.visits++;
    if (v.status === 'CHECKED_IN' || v.status === 'CHECKED_OUT') row.attended++;
    if (v.status === 'NO_SHOW') row.noShow++;
    days.set(d, row);
  }
  ok(res, [...days.values()].sort((a, b) => a.date.localeCompare(b.date)));
});

/** Check-ins by hour of day. */
reportsRouter.get('/traffic', validate({ query: range }), async (req, res) => {
  const r = req.query as unknown as Range;
  const visits = await prisma.visit.findMany({ where: { ...where(req, r), actualCheckIn: { not: null } }, select: { actualCheckIn: true } });
  const hours = Array.from({ length: 24 }, (_, h) => ({ hour: h, checkIns: 0 }));
  visits.forEach((v) => hours[v.actualCheckIn!.getHours()].checkIns++);
  ok(res, hours);
});

reportsRouter.get('/departments', validate({ query: range }), async (req, res) => {
  const r = req.query as unknown as Range;
  const groups = await prisma.visit.groupBy({ by: ['departmentId'], where: where(req, r), _count: { _all: true } });
  const depts = await prisma.department.findMany({ where: { id: { in: groups.map((g) => g.departmentId) } } });
  ok(res, groups.map((g) => ({ departmentId: g.departmentId, name: depts.find((d) => d.id === g.departmentId)?.name ?? 'Unknown', visits: g._count._all })).sort((a, b) => b.visits - a.visits));
});

reportsRouter.get('/visit-duration', validate({ query: range }), async (req, res) => {
  const r = req.query as unknown as Range;
  const visits = await prisma.visit.findMany({ where: { ...where(req, r), actualCheckIn: { not: null }, actualCheckOut: { not: null } }, select: { visitCode: true, actualCheckIn: true, actualCheckOut: true, expectedStart: true, expectedEnd: true } });
  const rows = visits.map((v) => ({ visitCode: v.visitCode, minutes: Math.round((v.actualCheckOut!.getTime() - v.actualCheckIn!.getTime()) / 60_000), scheduledMinutes: Math.round((v.expectedEnd.getTime() - v.expectedStart.getTime()) / 60_000) })).sort((a, b) => b.minutes - a.minutes);
  const avg = rows.length ? Math.round(rows.reduce((s, x) => s + x.minutes, 0) / rows.length) : null;
  ok(res, { averageMinutes: avg, visits: rows });
});
