import { Router, type Request } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import type { VisitStatus } from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../database/prisma';
import { audit } from '../../services/audit';
import { notify } from '../../services/notifications';
import { getOrgSettings } from '../../services/settings';
import { newPhotoKey, sniffImage, storage } from '../../services/storage';
import { passToken, visitCode, visitorCode } from '../../utils/crypto';
import { ApiError, ok, P } from '../../utils/http';

/**
 * Visitor self-registration (lobby QR poster / kiosk). Unauthenticated, so:
 *  - the facility must be ACTIVE, its organization ACTIVE, and self-service enabled
 *  - the host directory is never listed; only a short, rate-limited name search is offered
 *  - self-registered visits ALWAYS require approval — strangers are never auto-admitted
 *  - repeat submissions from the same phone on the same day return the existing pass
 */
export const publicRouter = Router();
export const SELF_SERVICE_ACTOR = 'self-service';

const readLimiter = rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false });
const searchLimiter = rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false });
const submitLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: { code: 'RATE_LIMITED', message: 'Too many registrations from this device. Please ask reception for help.' } } });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 } });

async function loadFacility(req: Request) {
  const { orgCode, facilityCode } = P(req);
  const org = await prisma.organization.findUnique({ where: { code: orgCode.toUpperCase() } });
  if (!org || org.status !== 'ACTIVE') throw ApiError.notFound('Registration page');
  const facility = await prisma.facility.findUnique({ where: { organizationId_code: { organizationId: org.id, code: facilityCode.toUpperCase() } } });
  if (!facility || facility.status !== 'ACTIVE') throw ApiError.notFound('Registration page');
  const settings = await getOrgSettings(org.id);
  if (!settings.selfService.enabled) throw new ApiError(403, 'SELF_SERVICE_DISABLED', 'Self-registration is not available here. Please see reception.');
  return { org, facility, settings };
}

publicRouter.get('/facilities/:orgCode/:facilityCode', readLimiter, async (req, res) => {
  const { org, facility, settings } = await loadFacility(req);
  const departments = await prisma.department.findMany({ where: { organizationId: org.id }, select: { id: true, name: true }, orderBy: { name: 'asc' } });
  ok(res, {
    organization: { name: org.name, brandColor: org.brandColor },
    facility: { name: facility.name, address: facility.address, code: facility.code },
    departments,
    policy: {
      photoRequired: settings.visitor.photoRequired,
      emailRequired: settings.visitor.emailRequired,
      maxVisitHours: settings.visitor.maxVisitHours,
      consentText: settings.visitor.consentText,
      allowUnknownHost: settings.selfService.allowUnknownHost,
      welcomeMessage: settings.selfService.welcomeMessage,
      selfCheckIn: settings.selfService.selfCheckIn,
      selfCheckOut: settings.selfService.selfCheckOut,
      admitWithoutApproval: settings.selfService.admitWithoutApproval,
    },
  });
});

/** Host lookup: min 2 characters, max 5 results, names + department only. */
publicRouter.get('/facilities/:orgCode/:facilityCode/hosts', searchLimiter, async (req, res) => {
  const { org } = await loadFacility(req);
  const q = String(req.query.q ?? '').trim();
  if (q.length < 2 || q.length > 40) return ok(res, []);
  const users = await prisma.user.findMany({
    where: {
      organizationId: org.id,
      status: 'ACTIVE',
      OR: [{ firstName: { startsWith: q, mode: 'insensitive' } }, { lastName: { startsWith: q, mode: 'insensitive' } }],
    },
    select: { id: true, firstName: true, lastName: true, department: { select: { name: true } } },
    take: 5,
  });
  ok(res, users.map((u) => ({ id: u.id, name: `${u.firstName} ${u.lastName}`, department: u.department?.name ?? '' })));
});

const body = z
  .object({
    firstName: z.string().trim().min(1).max(60),
    lastName: z.string().trim().min(1).max(60),
    phone: z.string().trim().regex(/^\+?\d[\d\s-]{7,15}\d$/, 'Invalid phone number'),
    email: z.string().trim().email().optional().or(z.literal('')),
    company: z.string().trim().max(80).optional(),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'UNDISCLOSED']).default('UNDISCLOSED'),
    visitorType: z.enum(['GUEST', 'VENDOR', 'CLIENT', 'CONTRACTOR', 'INTERVIEW', 'DELIVERY', 'OTHER']),
    purpose: z.enum(['MEETING', 'INTERVIEW', 'BUSINESS', 'DELIVERY', 'MAINTENANCE', 'TRAINING', 'PERSONAL', 'OTHER']),
    hostUserId: z.string().optional(),
    departmentId: z.string().optional(),
    durationHours: z.coerce.number().min(0.5).max(12).default(1),
    notes: z.string().trim().max(300).optional(),
    consent: z.literal(true),
  })
  .refine((b) => b.hostUserId || b.departmentId, { message: 'Choose who you are visiting', path: ['hostUserId'] });

publicRouter.post('/facilities/:orgCode/:facilityCode/register', submitLimiter, upload.single('photo'), async (req, res) => {
  const { org, facility, settings } = await loadFacility(req);
  const parsed = body.safeParse(typeof req.body.data === 'string' ? JSON.parse(req.body.data) : req.body);
  if (!parsed.success) throw ApiError.badRequest('Validation failed', parsed.error.flatten());
  const b = parsed.data;
  if (settings.visitor.emailRequired && !b.email) throw ApiError.badRequest('Email is required');
  if (settings.visitor.photoRequired && !req.file) throw ApiError.badRequest('A photo is required');
  const photoType = req.file ? sniffImage(req.file.buffer) : null;
  if (req.file && !photoType) throw ApiError.badRequest('Only JPEG, PNG or WebP photos are accepted');

  // Resolve the host: a chosen employee, else the department head, else the facility admin
  let hostId: string | null = null;
  let departmentId = b.departmentId ?? null;
  if (b.hostUserId) {
    const h = await prisma.user.findUnique({ where: { id: b.hostUserId } });
    if (!h || h.organizationId !== org.id || h.status !== 'ACTIVE') throw ApiError.badRequest('Host not found');
    hostId = h.id;
    departmentId = h.departmentId ?? departmentId;
  } else {
    if (!settings.selfService.allowUnknownHost) throw ApiError.badRequest('Please choose the person you are visiting');
    const d = departmentId ? await prisma.department.findFirst({ where: { id: departmentId, organizationId: org.id } }) : null;
    if (!d) throw ApiError.badRequest('Invalid department');
    hostId = d.headUserId ?? facility.adminUserId;
  }
  if (!hostId) hostId = (await prisma.user.findFirst({ where: { organizationId: org.id, status: 'ACTIVE', roles: { some: { role: { baseRole: 'ADMIN' } } } } }))?.id ?? null;
  if (!departmentId) departmentId = (await prisma.department.findFirst({ where: { organizationId: org.id } }))?.id ?? null;
  if (!hostId || !departmentId) throw new ApiError(409, 'NO_HOST', 'Self-registration is not fully set up here. Please see reception.');

  // Idempotency: same phone, same facility, still-active visit today → return that pass
  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  const digits = b.phone.replace(/\D/g, '').slice(-10);
  const existing = await prisma.visit.findFirst({
    where: { facilityId: facility.id, expectedStart: { gte: dayStart }, status: { in: ['PENDING_APPROVAL', 'APPROVED', 'INVITED', 'CHECKED_IN'] }, visitor: { phone: { endsWith: digits } } },
    include: { pass: true },
  });
  if (existing?.pass) return ok(res, { passToken: existing.pass.token, duplicate: true });

  const start = new Date();
  const end = new Date(start.getTime() + Math.min(b.durationHours, settings.visitor.maxVisitHours) * 3_600_000);
  // Visitor-book mode: admitted on registration (opt-in per organization). Otherwise always pending.
  const admit = settings.selfService.admitWithoutApproval;
  const result = await prisma.$transaction(async (tx) => {
    const visitor = await tx.visitor.create({
      data: {
        visitorCode: visitorCode(),
        organizationId: org.id,
        facilityId: facility.id,
        firstName: b.firstName,
        lastName: b.lastName,
        phone: b.phone,
        email: b.email || null,
        company: b.company || null,
        gender: b.gender,
        visitorType: b.visitorType,
        createdById: SELF_SERVICE_ACTOR,
        consentAt: new Date(),
      },
    });
    const visit = await tx.visit.create({
      data: {
        visitCode: visitCode(),
        organizationId: org.id,
        facilityId: facility.id,
        visitorId: visitor.id,
        hostUserId: hostId!,
        departmentId: departmentId!,
        purpose: b.purpose,
        visitDate: start,
        expectedStart: start,
        expectedEnd: end,
        notes: b.notes,
        status: admit ? 'CHECKED_IN' : 'PENDING_APPROVAL',
        actualCheckIn: admit ? start : null,
        createdById: SELF_SERVICE_ACTOR,
        pass: { create: { token: passToken() } },
        ...(admit ? {} : { approvals: { create: { status: 'PENDING' } } }),
        events: {
          create: admit
            ? [{ type: 'REGISTERED', note: 'Self-registered at the entrance kiosk' }, { type: 'CHECKED_IN', note: 'Admitted on registration (visitor-book mode)' }]
            : [{ type: 'REGISTERED', note: 'Self-registered at the entrance kiosk' }, { type: 'APPROVAL_REQUESTED' }],
        },
      },
      include: { pass: true, host: true },
    });
    const name = `${visitor.firstName} ${visitor.lastName}`;
    const who = `${name}${visitor.company ? ` (${visitor.company})` : ''}`;
    if (admit) {
      await notify({ organizationId: org.id, userId: hostId, kind: 'CHECK_IN', title: 'Your visitor has arrived', body: `${who} signed in at the ${facility.name} entrance to see you.`, link: `/app/visitors/${visitor.id}` }, tx, visit.host.email);
      await notify({ organizationId: org.id, audience: 'ADMIN', kind: 'CHECK_IN', title: 'Visitor signed in at entrance', body: `${who} signed in at ${facility.name}.`, link: '/app/inside' }, tx);
    } else {
      await notify({ organizationId: org.id, userId: hostId, kind: 'APPROVAL', title: 'Visitor at reception needs approval', body: `${who} self-registered to see you.`, link: '/app/approvals' }, tx, visit.host.email);
      await notify({ organizationId: org.id, audience: 'ADMIN', kind: 'WAITING', title: 'Walk-in visitor waiting', body: `${name} self-registered at ${facility.name} and is waiting for approval.`, link: '/app/approvals' }, tx);
    }
    await audit(req, { action: 'visitor.self_registered', entityType: 'Visit', entityId: visit.visitCode, description: `${name} self-registered at ${facility.name}`, organizationId: org.id, facilityId: facility.id }, tx);
    return { visitor, visit };
  });

  if (req.file && photoType) {
    const key = newPhotoKey(org.id, photoType.split('/')[1]);
    await storage.put(key, req.file.buffer, photoType);
    await prisma.visitor.update({ where: { id: result.visitor.id }, data: { photoKey: key } });
  }
  ok(res, { passToken: result.visit.pass!.token, duplicate: false }, 201);
});

/* ── Kiosk self check-in / sign-out (replaces the in/out columns of a paper visitor book) ── */

const lookupBody = z.object({ token: z.string().trim().max(200).optional(), phone: z.string().trim().max(20).optional() }).refine((b) => b.token || b.phone, 'Scan your pass or enter your mobile number');

/** Finds today's visit at this facility by pass token (QR) or by the last 10 digits of the phone. */
async function findKioskVisit(facilityId: string, b: z.infer<typeof lookupBody>, statuses: VisitStatus[]) {
  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  const token = b.token?.match(/([a-z0-9]{12,40})\/?$/i)?.[1];
  const digits = b.phone?.replace(/\D/g, '').slice(-10);
  if (!token && (!digits || digits.length < 10)) throw ApiError.badRequest('Enter your full mobile number');
  const where = {
    facilityId,
    status: { in: statuses },
    ...(token ? { pass: { token, revokedAt: null } } : { visitor: { phone: { endsWith: digits } }, expectedStart: { gte: new Date(dayStart.getTime() - 86_400_000) } }),
  };
  return prisma.visit.findFirst({ where, include: { visitor: true, host: true }, orderBy: { expectedStart: 'asc' } });
}

// Only a first name and last initial are returned, so the kiosk can't be used to look people up.
const kioskName = (v: { firstName: string; lastName: string }) => `${v.firstName} ${v.lastName.charAt(0)}.`;

publicRouter.post('/facilities/:orgCode/:facilityCode/check-in', submitLimiter, async (req, res) => {
  const { org, facility, settings } = await loadFacility(req);
  if (!settings.selfService.selfCheckIn) throw ApiError.forbidden('Please check in at reception.');
  const parsed = lookupBody.safeParse(req.body);
  if (!parsed.success) throw ApiError.badRequest(parsed.error.issues[0]?.message ?? "Invalid request");
  const b = parsed.data;
  const v = await findKioskVisit(facility.id, b, ['APPROVED', 'INVITED', 'PENDING_APPROVAL', 'CHECKED_IN']);
  if (!v) throw ApiError.notFound('Visit for today');
  if (v.status === 'CHECKED_IN') return ok(res, { result: 'ALREADY_IN', name: kioskName(v.visitor), at: v.actualCheckIn });
  if (v.status === 'PENDING_APPROVAL') return ok(res, { result: 'PENDING', name: kioskName(v.visitor), host: v.host.firstName });
  if (v.expectedEnd.getTime() < Date.now() - 4 * 3_600_000) throw ApiError.conflict('This pass has expired. Please see reception.');
  const r = await prisma.visit.updateMany({ where: { id: v.id, status: { in: ['APPROVED', 'INVITED'] } }, data: { status: 'CHECKED_IN', actualCheckIn: new Date() } });
  if (!r.count) throw ApiError.conflict('Please try again.');
  await prisma.visitEvent.create({ data: { visitId: v.id, type: 'CHECKED_IN', note: 'Self check-in at entrance kiosk' } });
  await notify({ organizationId: org.id, userId: v.hostUserId, kind: 'CHECK_IN', title: 'Your visitor has arrived', body: `${v.visitor.firstName} ${v.visitor.lastName} checked in at the ${facility.name} entrance.`, link: `/app/visitors/${v.visitorId}` }, prisma, settings.notifications.email ? v.host.email : undefined);
  await audit(req, { action: 'visit.checked_in', entityType: 'Visit', entityId: v.visitCode, description: `${v.visitor.firstName} ${v.visitor.lastName} checked in at the entrance kiosk`, organizationId: org.id, facilityId: facility.id });
  ok(res, { result: 'CHECKED_IN', name: kioskName(v.visitor), host: v.host.firstName, passToken: (await prisma.visitorPass.findUnique({ where: { visitId: v.id } }))?.token });
});

publicRouter.post('/facilities/:orgCode/:facilityCode/check-out', submitLimiter, async (req, res) => {
  const { org, facility, settings } = await loadFacility(req);
  if (!settings.selfService.selfCheckOut) throw ApiError.forbidden('Please sign out at reception.');
  const parsed = lookupBody.safeParse(req.body);
  if (!parsed.success) throw ApiError.badRequest(parsed.error.issues[0]?.message ?? "Invalid request");
  const b = parsed.data;
  const v = await findKioskVisit(facility.id, b, ['CHECKED_IN']);
  if (!v) throw ApiError.notFound('Signed-in visit');
  const r = await prisma.visit.updateMany({ where: { id: v.id, status: 'CHECKED_IN' }, data: { status: 'CHECKED_OUT', actualCheckOut: new Date() } });
  if (!r.count) throw ApiError.conflict('Please try again.');
  await prisma.visitEvent.create({ data: { visitId: v.id, type: 'CHECKED_OUT', note: 'Signed out at entrance kiosk' } });
  if (settings.notifications.notifyHostOnCheckout) await notify({ organizationId: org.id, userId: v.hostUserId, kind: 'CHECK_OUT', title: 'Visitor checked out', body: `${v.visitor.firstName} ${v.visitor.lastName} signed out at the entrance.` });
  await audit(req, { action: 'visit.checked_out', entityType: 'Visit', entityId: v.visitCode, description: `${v.visitor.firstName} ${v.visitor.lastName} signed out at the entrance kiosk`, organizationId: org.id, facilityId: facility.id });
  ok(res, { result: 'CHECKED_OUT', name: kioskName(v.visitor) });
});
