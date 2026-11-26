/**
 * Development seed. Creates permissions, roles, plans, one sample tenant with users,
 * visitors and visits. Refuses to run in production.
 *
 *   npm run db:seed
 */
import { PrismaClient, type BaseRole, type VisitStatus, type VisitorType, type VisitPurpose } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { randomInt } from 'node:crypto';
import 'dotenv/config';

const prisma = new PrismaClient();

if (process.env.NODE_ENV === 'production' && process.env.ALLOW_PROD_SEED !== 'true') {
  console.error('Refusing to seed a production database.');
  process.exit(1);
}

const PASSWORD = process.env.SEED_PASSWORD ?? 'GateFlow@2026';
const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';
const token = () => Array.from({ length: 22 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

// Mirrors client/src/app/config/permissions.ts
const MODULES: Record<string, string[]> = {
  visitors: ['view', 'create', 'edit', 'delete'],
  visits: ['view', 'create', 'edit', 'delete'],
  approvals: ['view', 'approve'],
  checkin: ['view', 'create'],
  users: ['view', 'create', 'edit', 'delete'],
  departments: ['view', 'create', 'edit', 'delete'],
  reports: ['view', 'create'],
  settings: ['view', 'edit'],
  audit: ['view'],
  organizations: ['view', 'create', 'edit', 'delete'],
  facilities: ['view', 'create', 'edit', 'delete'],
  roles: ['view', 'create', 'edit', 'delete'],
  subscriptions: ['view', 'edit'],
  platform: ['view', 'edit'],
};
const ALL = Object.entries(MODULES).flatMap(([m, as]) => as.map((a) => `${m}:${a}`));
const pick = (m: string, as: string[]) => as.map((a) => `${m}:${a}`);

const ROLES: { key: string; name: string; baseRole: BaseRole; builtIn: boolean; description: string; permissions: string[] }[] = [
  { key: 'USER', name: 'User', baseRole: 'USER', builtIn: true, description: 'Employees who host and invite visitors.', permissions: ['visitors:view', 'visitors:create', 'visits:view', 'visits:create', 'visits:edit', 'approvals:view', 'approvals:approve'] },
  {
    key: 'ADMIN',
    name: 'Admin',
    baseRole: 'ADMIN',
    builtIn: true,
    description: 'Facility or organization administrators.',
    permissions: [...pick('visitors', MODULES.visitors), ...pick('visits', MODULES.visits), ...pick('approvals', MODULES.approvals), ...pick('checkin', MODULES.checkin), ...pick('users', ['view', 'create', 'edit']), ...pick('departments', MODULES.departments), ...pick('reports', MODULES.reports), ...pick('settings', MODULES.settings), 'audit:view', 'facilities:view'],
  },
  { key: 'SUPER_ADMIN', name: 'Super Admin', baseRole: 'SUPER_ADMIN', builtIn: true, description: 'Platform owners with global control.', permissions: ALL },
  { key: 'CUSTOM_RECEPTION', name: 'Reception', baseRole: 'ADMIN', builtIn: false, description: 'Front-desk staff: check-in, check-out and walk-ins.', permissions: ['visitors:view', 'visitors:create', 'visits:view', 'visits:create', 'checkin:view', 'checkin:create', 'approvals:view'] },
];

async function main() {
  console.log('Seeding GateFlow…');

  for (const key of ALL) {
    const [module, action] = key.split(':');
    await prisma.permission.upsert({ where: { key }, create: { key, module, action }, update: {} });
  }
  const perms = await prisma.permission.findMany();
  for (const r of ROLES) {
    const role = await prisma.role.upsert({ where: { key: r.key }, create: { key: r.key, name: r.name, baseRole: r.baseRole, builtIn: r.builtIn, description: r.description }, update: {} });
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({ data: perms.filter((p) => r.permissions.includes(p.key)).map((p) => ({ roleId: role.id, permissionId: p.id })) });
  }

  const plans = [
    { code: 'FREE' as const, name: 'Free', priceMonthlyInPaise: 0, userLimit: 5, visitorLimit: 100, facilityLimit: 1, features: ['Visitor registration', 'QR passes'] },
    { code: 'BASIC' as const, name: 'Basic', priceMonthlyInPaise: 249900, userLimit: 25, visitorLimit: 1000, facilityLimit: 2, features: ['Approval workflows', 'Exports'] },
    { code: 'PROFESSIONAL' as const, name: 'Professional', priceMonthlyInPaise: 799900, userLimit: 150, visitorLimit: 10000, facilityLimit: 10, features: ['SMS & WhatsApp', 'Custom roles', 'Branding'] },
    { code: 'ENTERPRISE' as const, name: 'Enterprise', priceMonthlyInPaise: 2499900, userLimit: 100000, visitorLimit: 1000000, facilityLimit: 1000, features: ['SSO', 'Data residency', 'SLA'] },
  ];
  for (const p of plans) await prisma.subscriptionPlan.upsert({ where: { code: p.code }, create: p, update: p });
  const pro = await prisma.subscriptionPlan.findUniqueOrThrow({ where: { code: 'PROFESSIONAL' } });

  const existing = await prisma.organization.findUnique({ where: { code: 'NWT' } });
  if (existing) {
    console.log('Sample tenant already exists — skipping tenant data.');
    return;
  }

  const org = await prisma.organization.create({
    data: {
      name: 'Northwind Technologies',
      code: 'NWT',
      industry: 'Software & IT services',
      address: 'Tower B, Embassy Tech Zone, Hinjewadi Phase 2',
      city: 'Pune',
      contactEmail: 'facilities@northwind.example',
      contactPhone: '+91 20 6741 2200',
      subscription: { create: { planId: pro.id, renewsAt: new Date(Date.now() + 74 * 86_400_000) } },
    },
  });
  const fac = await prisma.facility.create({ data: { organizationId: org.id, name: 'Pune HQ', code: 'PNQ-HQ', address: 'Tower B, Embassy Tech Zone, Hinjewadi Phase 2, Pune 411057', city: 'Pune', openTime: '08:30', closeTime: '19:00' } });
  const deptNames = [['Engineering', 'ENG'], ['Human Resources', 'HR'], ['Finance', 'FIN'], ['Operations', 'OPS'], ['IT', 'IT'], ['Administration', 'ADM']];
  const depts = await Promise.all(deptNames.map(([name, code]) => prisma.department.create({ data: { organizationId: org.id, name, code } })));

  const hash = await bcrypt.hash(PASSWORD, 12);
  const roleId = async (key: string) => (await prisma.role.findUniqueOrThrow({ where: { key } })).id;
  const mkUser = async (first: string, last: string, email: string, role: string, deptIdx: number | null, designation: string, orgScoped = true) =>
    prisma.user.create({
      data: { firstName: first, lastName: last, email, designation, passwordHash: hash, organizationId: orgScoped ? org.id : null, facilityId: orgScoped ? fac.id : null, departmentId: deptIdx === null ? null : depts[deptIdx].id, roles: { create: { roleId: await roleId(role) } } },
    });

  await mkUser('Aditi', 'Rao', 'superadmin@gateflow.example', 'SUPER_ADMIN', null, 'Platform Owner', false);
  const admin = await mkUser('Vikram', 'Desai', 'admin@northwind.example', 'ADMIN', 5, 'Facility Administrator');
  const host = await mkUser('Priya', 'Menon', 'user@northwind.example', 'USER', 0, 'Engineering Manager');
  const reception = await mkUser('Amit', 'Verma', 'reception@northwind.example', 'CUSTOM_RECEPTION', 5, 'Front Desk Executive');
  const hr = await mkUser('Kavya', 'Pillai', 'kavya.pillai@northwind.example', 'USER', 1, 'Talent Acquisition Lead');
  await prisma.organizationSetting.create({ data: { organizationId: org.id, key: 'org', value: { approval: { mode: 'POLICY', autoApproveTypes: ['DELIVERY', 'EMPLOYEE_GUEST'], hostSelfApprove: true, adminCanApprove: true, escalateAfterMinutes: 120 }, visitor: { photoRequired: false, idDocumentCollection: 'OFF', maxVisitHours: 8, emailRequired: false, defaultVisitorType: 'GUEST', consentText: 'Your name, photo and contact details are collected to manage your visit and for site security. They are retained for 90 days and then deleted.' } } } });

  const people: [string, string, VisitorType, string][] = [
    ['Rajesh', 'Kumar', 'CLIENT', 'Orion Fintech'],
    ['Ananya', 'Sharma', 'VENDOR', 'Trident Analytics'],
    ['Rahul', 'Patil', 'CONTRACTOR', 'Zenith HVAC Solutions'],
    ['Sneha', 'Reddy', 'CLIENT', 'Nilgiri Cloud Labs'],
    ['Arjun', 'Nair', 'INTERVIEW', ''],
    ['Imran', 'Khan', 'DELIVERY', 'Vayu Couriers'],
  ];
  const visitors = await Promise.all(
    people.map(([f, l, t, c], i) =>
      prisma.visitor.create({ data: { visitorCode: `GV-${48100 + i * 7}`, organizationId: org.id, facilityId: fac.id, firstName: f, lastName: l, phone: `+91 98${randomInt(100, 999)} ${randomInt(10000, 99999)}`, company: c || null, visitorType: t, createdById: admin.id, consentAt: new Date(), country: 'India' } }),
    ),
  );

  const H = 3_600_000;
  const now = Date.now();
  const plan: [number, VisitStatus, VisitPurpose, string][] = [
    [-26 * H, 'CHECKED_OUT', 'MEETING', host.id],
    [-50 * H, 'CHECKED_OUT', 'MAINTENANCE', admin.id],
    [-1 * H, 'CHECKED_IN', 'MEETING', host.id],
    [2 * H, 'APPROVED', 'BUSINESS', host.id],
    [3 * H, 'PENDING_APPROVAL', 'MEETING', host.id],
    [26 * H, 'INVITED', 'INTERVIEW', hr.id],
  ];
  for (const [i, [offset, status, purpose, hostId]] of plan.entries()) {
    const start = new Date(now + offset);
    const end = new Date(start.getTime() + 1.5 * H);
    const checkedIn = status === 'CHECKED_IN' || status === 'CHECKED_OUT';
    const v = visitors[i];
    await prisma.visit.create({
      data: {
        visitCode: `GF-${41000 + i * 13}`,
        organizationId: org.id,
        facilityId: fac.id,
        visitorId: v.id,
        hostUserId: hostId,
        departmentId: (await prisma.user.findUniqueOrThrow({ where: { id: hostId } })).departmentId!,
        purpose,
        visitDate: start,
        expectedStart: start,
        expectedEnd: end,
        status,
        actualCheckIn: checkedIn ? start : null,
        actualCheckOut: status === 'CHECKED_OUT' ? new Date(start.getTime() + 70 * 60_000) : null,
        checkInById: checkedIn ? reception.id : null,
        createdById: admin.id,
        pass: { create: { token: token() } },
        events: { create: [{ type: 'REGISTERED', actorId: admin.id, at: new Date(start.getTime() - 20 * H) }, ...(status === 'PENDING_APPROVAL' ? [] : [{ type: 'APPROVED', actorId: hostId, at: new Date(start.getTime() - 19 * H) }]), ...(checkedIn ? [{ type: 'CHECKED_IN', actorId: reception.id, at: start }] : [])] },
        ...(status === 'PENDING_APPROVAL' ? { approvals: { create: { status: 'PENDING' } } } : {}),
      },
    });
  }
  await prisma.notification.create({ data: { organizationId: org.id, userId: host.id, kind: 'APPROVAL', title: 'Approval required', body: `${visitors[4].firstName} ${visitors[4].lastName} requested a visit with you.`, link: '/app/approvals' } });

  console.log(`\nSeeded. Development sign-ins (password: ${PASSWORD}):`);
  console.table([
    { role: 'Super Admin', email: 'superadmin@gateflow.example' },
    { role: 'Admin', email: 'admin@northwind.example' },
    { role: 'User (host)', email: 'user@northwind.example' },
    { role: 'Reception', email: 'reception@northwind.example' },
  ]);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
