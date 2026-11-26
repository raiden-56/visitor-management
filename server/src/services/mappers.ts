import type { Department, Facility, Organization, Prisma, Subscription, SubscriptionPlan, User, Visitor } from '@prisma/client';
import { storage } from './storage';

/** Map DB rows to the DTO shapes used by the web client (client/src/types). */

export const toUserDto = (u: User & { roles: { role: { key: string } }[] }) => ({
  id: u.id,
  organizationId: u.organizationId,
  facilityId: u.facilityId ?? undefined,
  departmentId: u.departmentId ?? undefined,
  firstName: u.firstName,
  lastName: u.lastName,
  email: u.email,
  phone: u.phone ?? '',
  role: u.roles[0]?.role.key ?? 'USER',
  status: u.status,
  designation: u.designation ?? '',
  lastLoginAt: u.lastLoginAt?.toISOString(),
  createdAt: u.createdAt.toISOString(),
});

export const toVisitorDto = (v: Visitor) => ({
  id: v.id,
  visitorCode: v.visitorCode,
  firstName: v.firstName,
  lastName: v.lastName,
  gender: v.gender,
  phone: v.phone,
  email: v.email ?? undefined,
  address: v.address ?? undefined,
  city: v.city ?? undefined,
  state: v.state ?? undefined,
  country: v.country ?? undefined,
  company: v.company ?? undefined,
  designation: v.designation ?? undefined,
  photoUrl: v.photoKey ? storage.signedUrl(v.photoKey) : undefined,
  visitorType: v.visitorType,
  idDocType: v.idDocType,
  idDocLast4: v.idDocLast4 ?? undefined,
  vehicleNumber: v.vehicleNumber ?? undefined,
  emergencyContact: v.emergencyContact ?? undefined,
  organizationId: v.organizationId,
  facilityId: v.facilityId,
  createdAt: v.createdAt.toISOString(),
  createdBy: v.createdById,
  archived: v.archived,
});

export const visitInclude = { events: { orderBy: { at: 'asc' } }, pass: true, invitation: true } satisfies Prisma.VisitInclude;
export type VisitWithRelations = Prisma.VisitGetPayload<{ include: typeof visitInclude }>;

export const toVisitDto = (v: VisitWithRelations) => ({
  id: v.id,
  visitCode: v.visitCode,
  visitorId: v.visitorId,
  hostUserId: v.hostUserId,
  departmentId: v.departmentId,
  facilityId: v.facilityId,
  organizationId: v.organizationId,
  purpose: v.purpose,
  expectedStart: v.expectedStart.toISOString(),
  expectedEnd: v.expectedEnd.toISOString(),
  actualCheckIn: v.actualCheckIn?.toISOString(),
  actualCheckOut: v.actualCheckOut?.toISOString(),
  status: v.status,
  notes: v.notes ?? undefined,
  groupSize: v.groupSize,
  passToken: v.pass && !v.pass.revokedAt ? v.pass.token : '',
  createdAt: v.createdAt.toISOString(),
  createdBy: v.createdById,
  checkInBy: v.checkInById ?? undefined,
  checkOutBy: v.checkOutById ?? undefined,
  rejectionReason: v.rejectionReason ?? undefined,
  invitationChannel: v.invitation?.channel,
  timeline: v.events.map((e) => ({ id: e.id, type: e.type, at: e.at.toISOString(), actorId: e.actorId ?? undefined, note: e.note ?? undefined })),
});

export const toOrgDto = (o: Organization & { subscription: (Subscription & { plan: SubscriptionPlan }) | null }) => ({
  id: o.id,
  name: o.name,
  code: o.code,
  industry: o.industry ?? '',
  address: o.address ?? '',
  city: o.city ?? '',
  contactEmail: o.contactEmail,
  contactPhone: o.contactPhone ?? '',
  status: o.status,
  plan: o.subscription?.plan.code ?? 'FREE',
  renewsAt: (o.subscription?.renewsAt ?? new Date()).toISOString(),
  createdAt: o.createdAt.toISOString(),
  brandColor: o.brandColor,
});

export const toFacilityDto = (f: Facility) => ({
  id: f.id,
  organizationId: f.organizationId,
  name: f.name,
  code: f.code,
  address: f.address ?? '',
  city: f.city ?? '',
  timezone: f.timezone,
  contactPhone: f.contactPhone ?? '',
  adminUserId: f.adminUserId ?? undefined,
  workingHours: { start: f.openTime, end: f.closeTime, days: f.workingDays },
  status: f.status,
  createdAt: f.createdAt.toISOString(),
});

export const toDepartmentDto = (d: Department) => ({ id: d.id, organizationId: d.organizationId, name: d.name, code: d.code, floor: d.floor ?? undefined, headUserId: d.headUserId ?? undefined });
