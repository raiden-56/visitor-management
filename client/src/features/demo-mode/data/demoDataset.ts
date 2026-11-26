/**
 * GateFlow demo dataset.
 *
 * Everything in this file is fictional sample data used only by Guest Mode.
 * It never touches the API and is regenerated on "Reset demo data".
 * Dates are generated relative to the moment the demo starts so the
 * dashboards always look current.
 */
import { DEFAULT_ROLES } from '@/app/config/permissions';
import { DEFAULT_ORG_SETTINGS, DEFAULT_PLATFORM_SETTINGS } from '@/features/settings/defaultSettings';
import type {
  AppNotification,
  AuditLog,
  Department,
  Facility,
  Gender,
  Incident,
  Organization,
  OrgSettings,
  PlatformSettings,
  RoleDefinition,
  User,
  Visit,
  VisitEvent,
  VisitPurpose,
  VisitStatus,
  Visitor,
  VisitorType,
} from '@/types';
import { between, chance, mulberry32, pick, seededToken, type Rng } from '@/utils/random';

export const DEMO_IDS = {
  org: 'org_nwt',
  facility: 'fac_pune',
  user: 'u_priya',
  admin: 'u_vikram',
  superAdmin: 'u_aditi',
} as const;

export interface WorkspaceData {
  organizations: Organization[];
  facilities: Facility[];
  departments: Department[];
  users: User[];
  visitors: Visitor[];
  visits: Visit[];
  notifications: AppNotification[];
  auditLogs: AuditLog[];
  incidents: Incident[];
  roles: RoleDefinition[];
  settings: Record<string, OrgSettings>;
  platformSettings: PlatformSettings;
}

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const iso = (ms: number) => new Date(ms).toISOString();
const startOfDay = (ms: number) => {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

const organizations = (now: number): Organization[] => [
  {
    id: 'org_nwt',
    name: 'Northwind Technologies',
    code: 'NWT',
    industry: 'Software & IT services',
    address: 'Tower B, Embassy Tech Zone, Hinjewadi Phase 2',
    city: 'Pune',
    contactEmail: 'facilities@northwind.example',
    contactPhone: '+91 20 6741 2200',
    status: 'ACTIVE',
    plan: 'PROFESSIONAL',
    renewsAt: iso(now + 74 * DAY),
    createdAt: iso(now - 410 * DAY),
    brandColor: '#246B45',
  },
  {
    id: 'org_spl',
    name: 'Sahyadri Pharma',
    code: 'SPL',
    industry: 'Pharmaceuticals',
    address: 'Plot 14, Genome Valley, Shamirpet',
    city: 'Hyderabad',
    contactEmail: 'security@sahyadripharma.example',
    contactPhone: '+91 40 2348 9100',
    status: 'ACTIVE',
    plan: 'ENTERPRISE',
    renewsAt: iso(now + 211 * DAY),
    createdAt: iso(now - 290 * DAY),
    brandColor: '#2F6566',
  },
  {
    id: 'org_clx',
    name: 'Coastal Logistics',
    code: 'CLX',
    industry: 'Logistics & warehousing',
    address: 'Survey 88, Ennore Express Highway',
    city: 'Chennai',
    contactEmail: 'admin@coastallogistics.example',
    contactPhone: '+91 44 2573 6610',
    status: 'ACTIVE',
    plan: 'BASIC',
    renewsAt: iso(now + 19 * DAY),
    createdAt: iso(now - 120 * DAY),
    brandColor: '#9C5B3B',
  },
  {
    id: 'org_irv',
    name: 'Indus Retail Ventures',
    code: 'IRV',
    industry: 'Retail',
    address: '3rd Floor, Shivalik Plaza, Ambawadi',
    city: 'Ahmedabad',
    contactEmail: 'it@indusretail.example',
    contactPhone: '+91 79 2630 4455',
    status: 'SUSPENDED',
    plan: 'FREE',
    renewsAt: iso(now - 6 * DAY),
    createdAt: iso(now - 64 * DAY),
    brandColor: '#6B6F9E',
  },
];

const facilities = (now: number): Facility[] => [
  { id: 'fac_pune', organizationId: 'org_nwt', name: 'Pune HQ', code: 'PNQ-HQ', address: 'Tower B, Embassy Tech Zone, Hinjewadi Phase 2, Pune 411057', city: 'Pune', timezone: 'Asia/Kolkata', contactPhone: '+91 20 6741 2200', adminUserId: 'u_vikram', workingHours: { start: '08:30', end: '19:00', days: 'Mon–Fri' }, status: 'ACTIVE', createdAt: iso(now - 410 * DAY) },
  { id: 'fac_blr', organizationId: 'org_nwt', name: 'Bengaluru Tech Park', code: 'BLR-WF', address: 'Block 4, Prestige Shantiniketan, Whitefield, Bengaluru 560048', city: 'Bengaluru', timezone: 'Asia/Kolkata', contactPhone: '+91 80 4719 3300', workingHours: { start: '09:00', end: '18:30', days: 'Mon–Fri' }, status: 'ACTIVE', createdAt: iso(now - 220 * DAY) },
  { id: 'fac_hyd', organizationId: 'org_spl', name: 'Genome Valley Plant', code: 'HYD-GV', address: 'Plot 14, Genome Valley, Shamirpet, Hyderabad 500078', city: 'Hyderabad', timezone: 'Asia/Kolkata', contactPhone: '+91 40 2348 9100', adminUserId: 'u_arvind', workingHours: { start: '07:00', end: '22:00', days: 'Mon–Sat' }, status: 'ACTIVE', createdAt: iso(now - 290 * DAY) },
  { id: 'fac_bom', organizationId: 'org_spl', name: 'Mumbai Corporate Office', code: 'BOM-BKC', address: '11th Floor, One BKC, Bandra Kurla Complex, Mumbai 400051', city: 'Mumbai', timezone: 'Asia/Kolkata', contactPhone: '+91 22 6112 0400', workingHours: { start: '09:30', end: '18:30', days: 'Mon–Fri' }, status: 'ACTIVE', createdAt: iso(now - 180 * DAY) },
  { id: 'fac_maa', organizationId: 'org_clx', name: 'Ennore Warehouse', code: 'MAA-EN', address: 'Survey 88, Ennore Express Highway, Chennai 600057', city: 'Chennai', timezone: 'Asia/Kolkata', contactPhone: '+91 44 2573 6610', adminUserId: 'u_suresh', workingHours: { start: '06:00', end: '22:00', days: 'All days' }, status: 'ACTIVE', createdAt: iso(now - 120 * DAY) },
  { id: 'fac_amd', organizationId: 'org_irv', name: 'Ambawadi Office', code: 'AMD-01', address: '3rd Floor, Shivalik Plaza, Ambawadi, Ahmedabad 380015', city: 'Ahmedabad', timezone: 'Asia/Kolkata', contactPhone: '+91 79 2630 4455', workingHours: { start: '10:00', end: '19:00', days: 'Mon–Sat' }, status: 'INACTIVE', createdAt: iso(now - 64 * DAY) },
];

const departments = (): Department[] => [
  { id: 'dep_eng', organizationId: 'org_nwt', name: 'Engineering', code: 'ENG', headUserId: 'u_priya', floor: '5th floor' },
  { id: 'dep_hr', organizationId: 'org_nwt', name: 'Human Resources', code: 'HR', headUserId: 'u_neha', floor: '2nd floor' },
  { id: 'dep_fin', organizationId: 'org_nwt', name: 'Finance', code: 'FIN', headUserId: 'u_karan', floor: '3rd floor' },
  { id: 'dep_ops', organizationId: 'org_nwt', name: 'Operations', code: 'OPS', headUserId: 'u_meera', floor: '1st floor' },
  { id: 'dep_it', organizationId: 'org_nwt', name: 'IT', code: 'IT', headUserId: 'u_siddharth', floor: '4th floor' },
  { id: 'dep_admin', organizationId: 'org_nwt', name: 'Administration', code: 'ADM', headUserId: 'u_vikram', floor: 'Ground floor' },
  { id: 'dep_spl_qa', organizationId: 'org_spl', name: 'Quality Assurance', code: 'QA' },
  { id: 'dep_spl_rnd', organizationId: 'org_spl', name: 'Research & Development', code: 'RND' },
  { id: 'dep_clx_ops', organizationId: 'org_clx', name: 'Warehouse Operations', code: 'WHO' },
];

const users = (now: number): User[] => {
  const u = (
    id: string,
    first: string,
    last: string,
    role: User['role'],
    dept: string | undefined,
    designation: string,
    org: string | null = 'org_nwt',
    status: User['status'] = 'ACTIVE',
    fac: string | undefined = 'fac_pune',
    lastLoginHrs = 3,
    phone = '',
  ): User => ({
    id,
    organizationId: org,
    facilityId: org ? fac : undefined,
    departmentId: dept,
    firstName: first,
    lastName: last,
    email: `${first}.${last}`.toLowerCase().replace(/\s/g, '') + (org ? `@${org.slice(4)}.example` : '@gateflow.example'),
    phone: phone || `+91 98${(id.length * 7919).toString().padStart(3, '0').slice(0, 3)} ${String(10000 + id.charCodeAt(2) * 97).slice(0, 5)}`,
    role,
    status,
    designation,
    lastLoginAt: iso(now - lastLoginHrs * HOUR),
    createdAt: iso(now - (300 - lastLoginHrs * 3) * DAY),
  });
  return [
    u('u_priya', 'Priya', 'Menon', 'USER', 'dep_eng', 'Engineering Manager', 'org_nwt', 'ACTIVE', 'fac_pune', 1, '+91 98220 41873'),
    u('u_vikram', 'Vikram', 'Desai', 'ADMIN', 'dep_admin', 'Facility Administrator', 'org_nwt', 'ACTIVE', 'fac_pune', 0.5, '+91 98901 22764'),
    u('u_aditi', 'Aditi', 'Rao', 'SUPER_ADMIN', undefined, 'Platform Owner', null, 'ACTIVE', undefined, 2, '+91 99001 36520'),
    u('u_karan', 'Karan', 'Mehta', 'USER', 'dep_fin', 'Finance Controller', 'org_nwt', 'ACTIVE', 'fac_pune', 26, '+91 98190 55021'),
    u('u_neha', 'Neha', 'Kulkarni', 'USER', 'dep_hr', 'HR Business Partner', 'org_nwt', 'ACTIVE', 'fac_pune', 5, '+91 97640 18832'),
    u('u_kavya', 'Kavya', 'Pillai', 'USER', 'dep_hr', 'Talent Acquisition Lead', 'org_nwt', 'ACTIVE', 'fac_pune', 4, '+91 94470 62219'),
    u('u_siddharth', 'Siddharth', 'Iyer', 'USER', 'dep_it', 'IT Infrastructure Lead', 'org_nwt', 'ACTIVE', 'fac_pune', 9, '+91 98450 70318'),
    u('u_meera', 'Meera', 'Joshi', 'USER', 'dep_ops', 'Operations Manager', 'org_nwt', 'ACTIVE', 'fac_pune', 30, '+91 98600 41127'),
    u('u_rohan', 'Rohan', 'Gupta', 'USER', 'dep_eng', 'Principal Engineer', 'org_nwt', 'ACTIVE', 'fac_blr', 50, '+91 99860 23415'),
    u('u_amit', 'Amit', 'Verma', 'CUSTOM_RECEPTION', 'dep_admin', 'Front Desk Executive', 'org_nwt', 'ACTIVE', 'fac_pune', 0.2, '+91 90280 11964'),
    u('u_farhan', 'Farhan', 'Shaikh', 'ADMIN', 'dep_it', 'Security Supervisor', 'org_nwt', 'ACTIVE', 'fac_blr', 12, '+91 98330 87342'),
    u('u_deepa', 'Deepa', 'Krishnan', 'USER', 'dep_fin', 'Accounts Executive', 'org_nwt', 'INACTIVE', 'fac_pune', 900, '+91 94440 30591'),
    u('u_arvind', 'Arvind', 'Reddy', 'ADMIN', 'dep_spl_qa', 'Site Security Head', 'org_spl', 'ACTIVE', 'fac_hyd', 7, '+91 98490 66123'),
    u('u_lakshmi', 'Lakshmi', 'Subramanian', 'USER', 'dep_spl_rnd', 'Research Scientist', 'org_spl', 'ACTIVE', 'fac_hyd', 20, '+91 99490 55710'),
    u('u_suresh', 'Suresh', 'Babu', 'ADMIN', 'dep_clx_ops', 'Warehouse Manager', 'org_clx', 'ACTIVE', 'fac_maa', 15, '+91 94440 77812'),
    u('u_harsh', 'Harsh', 'Patel', 'ADMIN', undefined, 'IT Manager', 'org_irv', 'SUSPENDED', 'fac_amd', 300, '+91 98250 43319'),
  ];
};

const FIRST_M = ['Rajesh', 'Rahul', 'Arjun', 'Vivek', 'Sanjay', 'Manoj', 'Ankit', 'Nikhil', 'Abhishek', 'Pranav', 'Gaurav', 'Imran', 'Venkatesh', 'Harish', 'Tushar', 'Yash', 'Kunal', 'Sameer', 'Aniket', 'Joseph', 'Mohit', 'Ravi', 'Prakash', 'Dinesh', 'Akash', 'Omkar', 'Naveen', 'Sachin'];
const FIRST_F = ['Ananya', 'Sneha', 'Pooja', 'Divya', 'Shruti', 'Ritu', 'Swati', 'Aishwarya', 'Nandini', 'Ishita', 'Rashmi', 'Tanvi', 'Sana', 'Bhavana', 'Gayatri', 'Kritika', 'Pallavi', 'Madhuri', 'Fatima', 'Revathi', 'Shalini', 'Anjali'];
const LAST = ['Kumar', 'Sharma', 'Patil', 'Reddy', 'Nair', 'Deshmukh', 'Kulkarni', 'Agarwal', 'Bhat', 'Chatterjee', 'Iyer', 'Jain', 'Khan', 'Mishra', 'Naidu', 'Pandey', 'Rao', 'Saxena', 'Shetty', 'Sinha', 'Thakur', 'Varma', 'Ghosh', 'Pawar', 'Menon', 'Hegde', 'Banerjee', 'Gill', 'Fernandes', 'Shinde'];
const COMPANIES = ['Kaveri Systems', 'Bluestone Consulting', 'Meridian Infra Projects', 'Arka Electricals', 'Pinnacle Facility Services', 'Vayu Couriers', 'Trident Analytics', 'Saffron Catering Co.', 'Deccan Security Services', 'Zenith HVAC Solutions', 'Lotus Interiors', 'Nilgiri Cloud Labs', 'Orion Fintech', 'Sparrow Logistics', 'Indigo Staffing', 'Banyan Legal LLP', 'Peacock Media', 'Sahyadri Pharma', 'Konkan Office Supplies', 'Granite Peak Capital'];
const CITIES: [string, string][] = [['Pune', 'Maharashtra'], ['Mumbai', 'Maharashtra'], ['Bengaluru', 'Karnataka'], ['Hyderabad', 'Telangana'], ['Chennai', 'Tamil Nadu'], ['Nashik', 'Maharashtra'], ['Kochi', 'Kerala'], ['Ahmedabad', 'Gujarat'], ['New Delhi', 'Delhi'], ['Kolkata', 'West Bengal'], ['Nagpur', 'Maharashtra'], ['Indore', 'Madhya Pradesh']];
const STREETS = ['Baner Road', 'FC Road', 'MG Road', 'Koregaon Park', 'Andheri East', 'Indiranagar', 'Banjara Hills', 'Anna Nagar', 'Kothrud', 'Aundh', 'Viman Nagar', 'Powai', 'Salt Lake Sector V', 'Gachibowli'];
const DESIGNATIONS: Record<VisitorType, string[]> = {
  GUEST: ['Consultant', 'Advisor', 'Family member'],
  VENDOR: ['Account Manager', 'Sales Executive', 'Regional Manager'],
  CLIENT: ['Director', 'VP Engineering', 'Product Head', 'CTO'],
  CONTRACTOR: ['Site Engineer', 'Electrician', 'Technician', 'Supervisor'],
  INTERVIEW: ['Candidate — SDE II', 'Candidate — Data Analyst', 'Candidate — HR Associate', 'Candidate — QA Engineer'],
  DELIVERY: ['Delivery Associate', 'Courier Partner'],
  EMPLOYEE_GUEST: ['Family member', 'Friend'],
  OTHER: ['Auditor', 'Inspector'],
};
const PURPOSE_FOR: Record<VisitorType, VisitPurpose[]> = {
  GUEST: ['MEETING', 'PERSONAL'],
  VENDOR: ['BUSINESS', 'MEETING'],
  CLIENT: ['MEETING', 'BUSINESS'],
  CONTRACTOR: ['MAINTENANCE'],
  INTERVIEW: ['INTERVIEW'],
  DELIVERY: ['DELIVERY'],
  EMPLOYEE_GUEST: ['PERSONAL'],
  OTHER: ['TRAINING', 'OTHER', 'BUSINESS'],
};
const HOST_FOR: Record<VisitorType, string[]> = {
  GUEST: ['u_priya', 'u_karan', 'u_meera', 'u_rohan'],
  VENDOR: ['u_siddharth', 'u_karan', 'u_meera', 'u_vikram'],
  CLIENT: ['u_priya', 'u_priya', 'u_rohan', 'u_karan'],
  CONTRACTOR: ['u_vikram', 'u_meera', 'u_siddharth'],
  INTERVIEW: ['u_kavya', 'u_neha', 'u_priya'],
  DELIVERY: ['u_vikram', 'u_amit'],
  EMPLOYEE_GUEST: ['u_priya', 'u_neha', 'u_rohan'],
  OTHER: ['u_karan', 'u_neha'],
};
const DEPT_OF: Record<string, string> = {
  u_priya: 'dep_eng', u_karan: 'dep_fin', u_meera: 'dep_ops', u_rohan: 'dep_eng', u_siddharth: 'dep_it', u_vikram: 'dep_admin', u_kavya: 'dep_hr', u_neha: 'dep_hr', u_amit: 'dep_admin',
};
const TYPE_WEIGHTS: [VisitorType, number][] = [['CLIENT', 18], ['VENDOR', 16], ['INTERVIEW', 15], ['GUEST', 12], ['CONTRACTOR', 12], ['DELIVERY', 14], ['EMPLOYEE_GUEST', 6], ['OTHER', 7]];
const NOTES = ['Carrying a laptop — register asset at gate.', 'Meeting room Sahyadri, 5th floor.', 'Escort required beyond lobby.', 'Parking slot B-14 reserved.', 'Bring a printed NDA copy.', '', '', '', 'Prefers vegetarian lunch.', 'Wheelchair access needed at Gate 2.'];

function weighted<T>(rng: Rng, items: [T, number][]): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [item, w] of items) {
    if ((r -= w) <= 0) return item;
  }
  return items[0][0];
}

function makeVisitors(rng: Rng, now: number): Visitor[] {
  const out: Visitor[] = [];
  const used = new Set<string>();
  const anchors: [string, string, Gender, VisitorType, string][] = [
    ['Rajesh', 'Kumar', 'MALE', 'CLIENT', 'Orion Fintech'],
    ['Ananya', 'Sharma', 'FEMALE', 'VENDOR', 'Trident Analytics'],
    ['Rahul', 'Patil', 'MALE', 'CONTRACTOR', 'Zenith HVAC Solutions'],
    ['Sneha', 'Reddy', 'FEMALE', 'CLIENT', 'Nilgiri Cloud Labs'],
    ['Arjun', 'Nair', 'MALE', 'INTERVIEW', ''],
    ['Imran', 'Khan', 'MALE', 'DELIVERY', 'Vayu Couriers'],
    ['Pooja', 'Deshmukh', 'FEMALE', 'VENDOR', 'Saffron Catering Co.'],
    ['Venkatesh', 'Iyer', 'MALE', 'CONTRACTOR', 'Arka Electricals'],
  ];
  for (let i = 0; i < 62; i++) {
    let first: string, last: string, gender: Gender, type: VisitorType, company: string;
    if (i < anchors.length) {
      [first, last, gender, type, company] = anchors[i];
    } else {
      gender = chance(rng, 0.52) ? 'MALE' : chance(rng, 0.96) ? 'FEMALE' : 'UNDISCLOSED';
      first = pick(rng, gender === 'FEMALE' ? FIRST_F : gender === 'MALE' ? FIRST_M : [...FIRST_F, ...FIRST_M]);
      last = pick(rng, LAST);
      if (used.has(first + last)) last = pick(rng, LAST);
      type = weighted(rng, TYPE_WEIGHTS);
      company = type === 'INTERVIEW' || type === 'EMPLOYEE_GUEST' ? '' : type === 'DELIVERY' ? pick(rng, ['Vayu Couriers', 'Sparrow Logistics']) : pick(rng, COMPANIES);
    }
    used.add(first + last);
    const [city, state] = pick(rng, CITIES);
    const phone = `+91 ${pick(rng, ['98', '97', '99', '96', '90', '88', '70'])}${between(rng, 100, 999)} ${between(rng, 10000, 99999)}`;
    const domain = company ? company.toLowerCase().replace(/[^a-z]/g, '').slice(0, 14) + '.example' : 'mail.example';
    out.push({
      id: `vis_${String(i + 1).padStart(3, '0')}`,
      visitorCode: `GV-${48100 + i * 7}`,
      firstName: first,
      lastName: last,
      gender,
      phone,
      email: chance(rng, 0.85) ? `${first}.${last}@${domain}`.toLowerCase() : undefined,
      address: `${between(rng, 2, 220)}, ${pick(rng, STREETS)}`,
      city,
      state,
      country: 'India',
      company: company || undefined,
      designation: pick(rng, DESIGNATIONS[type]),
      visitorType: type,
      idDocType: type === 'CONTRACTOR' ? 'COMPANY_ID' : 'NONE',
      idDocLast4: type === 'CONTRACTOR' ? String(between(rng, 1000, 9999)) : undefined,
      vehicleNumber: chance(rng, 0.3) ? `MH ${between(rng, 10, 14)} ${pick(rng, ['AB', 'CD', 'EK', 'FZ', 'GH'])} ${between(rng, 1000, 9999)}` : undefined,
      emergencyContact: chance(rng, 0.4) ? `+91 9${between(rng, 100000000, 999999999)}` : undefined,
      organizationId: 'org_nwt',
      facilityId: chance(rng, 0.85) ? 'fac_pune' : 'fac_blr',
      createdAt: iso(now - between(rng, 1, 40) * DAY),
      createdBy: 'u_vikram',
    });
  }
  return out;
}

/** Reference "now" for the dataset being generated — events are never in the future. */
let NOW = Date.now();
let EV_SEQ = 0;

function ev(type: VisitEvent['type'], at: number, actorId?: string, note?: string): VisitEvent {
  const t = Math.min(at, NOW - 60_000);
  return { id: `ev_${type.toLowerCase()}_${(EV_SEQ++).toString(36)}`, type, at: iso(t), actorId, note };
}

function buildTimeline(v: Omit<Visit, 'timeline'>, registeredAt: number, decidedBy: string): VisitEvent[] {
  const t: VisitEvent[] = [];
  const invited = v.status === 'INVITED' || v.invitationChannel;
  t.push(ev(invited ? 'INVITED' : 'REGISTERED', registeredAt, v.createdBy, invited ? `Invitation sent via ${(v.invitationChannel ?? 'EMAIL').toLowerCase()}` : undefined));
  const decidedAt = Math.min(registeredAt + 40 * MIN, Date.parse(v.expectedStart) - 5 * MIN, NOW - 3 * MIN);
  if (v.status === 'PENDING_APPROVAL') {
    t.push(ev('APPROVAL_REQUESTED', registeredAt + MIN, v.createdBy));
    return t;
  }
  if (v.status === 'REJECTED') {
    t.push(ev('APPROVAL_REQUESTED', registeredAt + MIN, v.createdBy));
    t.push(ev('REJECTED', decidedAt, decidedBy, v.rejectionReason));
    return t;
  }
  if (v.status !== 'INVITED') t.push(ev('APPROVED', decidedAt, decidedBy));
  if (v.actualCheckIn) t.push(ev('CHECKED_IN', Date.parse(v.actualCheckIn), v.checkInBy ?? 'u_amit'));
  if (v.actualCheckOut) t.push(ev('CHECKED_OUT', Date.parse(v.actualCheckOut), v.checkOutBy ?? 'u_amit'));
  if (v.status === 'CANCELLED') t.push(ev('CANCELLED', decidedAt + 2 * HOUR, v.hostUserId, 'Meeting moved online'));
  if (v.status === 'NO_SHOW') t.push(ev('NO_SHOW', Date.parse(v.expectedEnd), 'u_amit'));
  if (v.status === 'EXPIRED') t.push(ev('EXPIRED', Date.parse(v.expectedEnd)));
  return t;
}

const REJECT_REASONS = ['Visit not aligned with current project scope', 'Host unavailable on the requested date', 'Insufficient details provided', 'Duplicate request'];

function makeVisits(rng: Rng, now: number, visitors: Visitor[]): Visit[] {
  const visits: Visit[] = [];
  const today = startOfDay(now);
  // Frequent visitors get picked more often
  const visitorWeights: [Visitor, number][] = visitors.map((v, i) => [v, i < 8 ? 9 : i < 16 ? 3 : 1]);
  let seq = 4100;

  // A visitor visits at most once per day — avoids duplicate simultaneous check-ins.
  const usedPerDay = new Map<number, Set<string>>();
  const pickVisitor = (day: number, forced?: Visitor) => {
    const used = usedPerDay.get(day) ?? new Set<string>();
    usedPerDay.set(day, used);
    if (forced && used.has(forced.id)) forced = undefined;
    let v = forced ?? weighted(rng, visitorWeights);
    for (let tries = 0; !forced && used.has(v.id) && tries < 40; tries++) v = weighted(rng, visitorWeights);
    for (let i = 0; !forced && used.has(v.id) && i < visitors.length; i++) v = visitors[i];
    used.add(v.id);
    return v;
  };

  const push = (start: number, durationMin: number, status: VisitStatus, opts: Partial<Visit> = {}, forcedVisitor?: Visitor, forcedHost?: string) => {
    const visitor = pickVisitor(startOfDay(start), forcedVisitor);
    const host = forcedHost ?? pick(rng, HOST_FOR[visitor.visitorType]);
    const end = start + durationMin * MIN;
    const registeredAt = Math.min(start - between(rng, 2, 72) * HOUR, now - between(rng, 25, 900) * MIN);
    const createdBy = chance(rng, 0.55) ? host : chance(rng, 0.6) ? 'u_amit' : 'u_vikram';
    seq += between(rng, 1, 9);
    const base: Omit<Visit, 'timeline'> = {
      id: `vst_${seq}`,
      visitCode: `GF-${String(seq).padStart(5, '0')}`,
      visitorId: visitor.id,
      hostUserId: host,
      departmentId: DEPT_OF[host] ?? 'dep_admin',
      facilityId: visitor.facilityId,
      organizationId: 'org_nwt',
      purpose: pick(rng, PURPOSE_FOR[visitor.visitorType]),
      expectedStart: iso(start),
      expectedEnd: iso(end),
      status,
      notes: pick(rng, NOTES) || undefined,
      groupSize: chance(rng, 0.12) ? between(rng, 2, 4) : 1,
      passToken: seededToken(rng),
      createdAt: iso(registeredAt),
      createdBy,
      invitationChannel: createdBy === host && chance(rng, 0.6) ? pick(rng, ['EMAIL', 'SMS', 'WHATSAPP'] as const) : undefined,
      ...opts,
    };
    if (status === 'REJECTED') base.rejectionReason = pick(rng, REJECT_REASONS);
    const decidedBy = host;
    visits.push({ ...base, timeline: buildTimeline(base, registeredAt, decidedBy) });
  };

  const slotStart = (day: number) => {
    const hour = weighted(rng, [[9, 6], [10, 12], [11, 14], [12, 7], [13, 5], [14, 12], [15, 10], [16, 7], [17, 4]]);
    return day + hour * HOUR + pick(rng, [0, 15, 30, 45]) * MIN;
  };

  // Past 60 days (enough history for period-over-period comparisons)
  for (let d = 60; d >= 1; d--) {
    const day = today - d * DAY;
    const dow = new Date(day).getDay();
    const count = dow === 0 ? between(rng, 0, 1) : dow === 6 ? between(rng, 1, 3) : between(rng, 5, 11) + (d < 15 ? 2 : 0);
    for (let i = 0; i < count; i++) {
      const start = slotStart(day);
      const dur = between(rng, 25, 190);
      const status = weighted<VisitStatus>(rng, [['CHECKED_OUT', 80], ['NO_SHOW', 7], ['REJECTED', 5], ['CANCELLED', 5], ['EXPIRED', 3]]);
      if (status === 'CHECKED_OUT') {
        const inAt = start + between(rng, -10, 25) * MIN;
        const outAt = inAt + Math.round(dur * (0.6 + rng() * 0.8)) * MIN;
        push(start, dur, status, { actualCheckIn: iso(inAt), actualCheckOut: iso(outAt), checkInBy: 'u_amit', checkOutBy: chance(rng, 0.8) ? 'u_amit' : 'u_vikram' });
      } else push(start, dur, status);
    }
  }

  // Today: on site, completed, upcoming — relative to "now" so the demo feels live.
  const inside = [70, 18, 140, 45, 190, 95, 30];
  inside.forEach((minsAgo, i) => {
    const inAt = now - minsAgo * MIN;
    const forced = i === 0 ? visitors[0] : i === 1 ? visitors[2] : undefined;
    push(inAt - 5 * MIN, between(rng, 60, 240) + minsAgo, 'CHECKED_IN', { actualCheckIn: iso(inAt), checkInBy: 'u_amit' }, forced, i === 0 ? 'u_priya' : undefined);
  });
  for (let i = 0; i < 6; i++) {
    const inAt = now - between(rng, 150, 330) * MIN;
    push(inAt, between(rng, 30, 90), 'CHECKED_OUT', { actualCheckIn: iso(inAt), actualCheckOut: iso(inAt + between(rng, 25, 120) * MIN), checkInBy: 'u_amit', checkOutBy: 'u_amit' });
  }
  push(now - 3 * HOUR, 60, 'NO_SHOW');
  const upcoming: [number, VisitStatus, number?, string?][] = [
    [25, 'APPROVED', 3, 'u_priya'],
    [40, 'PENDING_APPROVAL', 1, 'u_priya'],
    [55, 'APPROVED'],
    [80, 'INVITED', 4, 'u_priya'],
    [95, 'PENDING_APPROVAL'],
    [120, 'APPROVED'],
    [150, 'PENDING_APPROVAL', 9, 'u_kavya'],
    [180, 'APPROVED', 5],
    [210, 'INVITED'],
    [260, 'APPROVED'],
    [300, 'PENDING_APPROVAL', 11, 'u_priya'],
  ];
  upcoming.forEach(([mins, status, vi, host]) => push(now + mins * MIN, between(rng, 45, 120), status, {}, vi !== undefined ? visitors[vi] : undefined, host));

  // Next 10 days
  for (let d = 1; d <= 10; d++) {
    const day = today + d * DAY;
    const dow = new Date(day).getDay();
    const count = dow === 0 ? 0 : dow === 6 ? 1 : between(rng, 3, 7);
    for (let i = 0; i < count; i++) {
      const status = weighted<VisitStatus>(rng, [['APPROVED', 50], ['PENDING_APPROVAL', 22], ['INVITED', 23], ['CANCELLED', 5]]);
      push(slotStart(day), between(rng, 30, 150), status, {}, undefined, d <= 3 && i === 0 ? 'u_priya' : undefined);
    }
  }

  return visits.sort((a, b) => Date.parse(b.expectedStart) - Date.parse(a.expectedStart));
}

function makeNotifications(now: number, visits: Visit[], visitors: Visitor[]): AppNotification[] {
  const name = (id: string) => {
    const v = visitors.find((x) => x.id === id);
    return v ? `${v.firstName} ${v.lastName}` : 'A visitor';
  };
  const out: AppNotification[] = [];
  const priyaPending = visits.filter((v) => v.hostUserId === 'u_priya' && v.status === 'PENDING_APPROVAL').slice(0, 3);
  priyaPending.forEach((v, i) =>
    out.push({ id: `ntf_p${i}`, userId: 'u_priya', title: 'Approval required', body: `${name(v.visitorId)} requested a visit with you.`, kind: 'APPROVAL', read: false, createdAt: iso(now - (i + 1) * 23 * MIN), link: `/app/approvals` }),
  );
  const inside = visits.filter((v) => v.status === 'CHECKED_IN');
  inside.slice(0, 2).forEach((v, i) =>
    out.push({ id: `ntf_ci${i}`, userId: v.hostUserId, title: 'Your visitor has arrived', body: `${name(v.visitorId)} checked in at reception.`, kind: 'CHECK_IN', read: i > 0, createdAt: v.actualCheckIn!, link: `/app/visitors/${v.visitorId}` }),
  );
  out.push(
    { id: 'ntf_a1', userId: null, audience: 'ADMIN', title: 'Visitor waiting at reception', body: `${name(inside[2]?.visitorId ?? '')} is waiting for host confirmation.`, kind: 'WAITING', read: false, createdAt: iso(now - 12 * MIN), link: '/app/desk' },
    { id: 'ntf_a2', userId: null, audience: 'ADMIN', title: '4 approvals pending', body: 'Requests older than 2 hours will escalate to admins.', kind: 'APPROVAL', read: false, createdAt: iso(now - 50 * MIN), link: '/app/approvals' },
    { id: 'ntf_a3', userId: null, audience: 'ADMIN', title: 'Daily report ready', body: "Yesterday's visitor report is ready to export.", kind: 'SYSTEM', read: true, createdAt: iso(now - 9 * HOUR), link: '/app/reports' },
    { id: 'ntf_s1', userId: null, audience: 'SUPER_ADMIN', title: 'Organization suspended', body: 'Indus Retail Ventures was suspended — subscription lapsed.', kind: 'SYSTEM', read: false, createdAt: iso(now - 5 * HOUR), link: '/platform/organizations/org_irv' },
    { id: 'ntf_s2', userId: null, audience: 'SUPER_ADMIN', title: 'Renewal due in 19 days', body: 'Coastal Logistics (Basic plan) renews soon.', kind: 'SYSTEM', read: false, createdAt: iso(now - 26 * HOUR), link: '/platform/subscriptions' },
    { id: 'ntf_u3', userId: 'u_priya', title: 'Visit cancelled', body: 'Kaveri Systems cancelled tomorrow’s vendor demo.', kind: 'CANCELLED', read: true, createdAt: iso(now - 20 * HOUR) },
  );
  return out;
}

function makeAudit(now: number, visits: Visit[], visitors: Visitor[]): AuditLog[] {
  const name = (id: string) => {
    const v = visitors.find((x) => x.id === id);
    return v ? `${v.firstName} ${v.lastName}` : id;
  };
  const logs: AuditLog[] = [];
  const ip = (s: string) => `10.20.${(s.charCodeAt(2) % 8) + 1}.${(s.charCodeAt(s.length - 1) % 200) + 20}`;
  const actionMap: Partial<Record<VisitEvent['type'], [string, string]>> = {
    REGISTERED: ['visitor.registered', 'registered visitor'],
    INVITED: ['invitation.sent', 'sent an invitation to'],
    APPROVED: ['visit.approved', 'approved the visit of'],
    REJECTED: ['visit.rejected', 'rejected the visit of'],
    CHECKED_IN: ['visit.checked_in', 'checked in'],
    CHECKED_OUT: ['visit.checked_out', 'checked out'],
    CANCELLED: ['visit.cancelled', 'cancelled the visit of'],
  };
  for (const v of visits) {
    if (Date.parse(v.createdAt) < now - 14 * DAY) continue;
    for (const e of v.timeline) {
      const m = actionMap[e.type];
      if (!m || !e.actorId) continue;
      logs.push({ id: `log_${e.id}`, userId: e.actorId, organizationId: 'org_nwt', action: m[0], entityType: 'Visit', entityId: v.visitCode, description: `${m[1]} ${name(v.visitorId)}`, ipAddress: ip(e.actorId), createdAt: e.at });
    }
  }
  logs.push(
    { id: 'log_u1', userId: 'u_vikram', organizationId: 'org_nwt', action: 'user.created', entityType: 'User', entityId: 'u_amit', description: 'created user Amit Verma (Reception)', ipAddress: '10.20.1.44', createdAt: iso(now - 6 * DAY) },
    { id: 'log_u2', userId: 'u_vikram', organizationId: 'org_nwt', action: 'settings.updated', entityType: 'Settings', entityId: 'approval', description: 'updated approval rules: auto-approve Delivery personnel', ipAddress: '10.20.1.44', createdAt: iso(now - 4 * DAY) },
    { id: 'log_u3', userId: 'u_vikram', organizationId: 'org_nwt', action: 'user.deactivated', entityType: 'User', entityId: 'u_deepa', description: 'deactivated user Deepa Krishnan', ipAddress: '10.20.1.44', createdAt: iso(now - 3 * DAY) },
    { id: 'log_s1', userId: 'u_aditi', organizationId: 'org_irv', action: 'organization.suspended', entityType: 'Organization', entityId: 'org_irv', description: 'suspended organization Indus Retail Ventures', ipAddress: '10.0.0.12', createdAt: iso(now - 5 * HOUR) },
    { id: 'log_s2', userId: 'u_aditi', organizationId: 'org_spl', action: 'subscription.upgraded', entityType: 'Subscription', entityId: 'org_spl', description: 'upgraded Sahyadri Pharma to Enterprise', ipAddress: '10.0.0.12', createdAt: iso(now - 9 * DAY) },
    { id: 'log_s3', userId: 'u_harsh', organizationId: 'org_irv', action: 'auth.failed_login', entityType: 'Auth', entityId: 'u_harsh', description: '5 failed sign-in attempts — account locked', ipAddress: '49.36.118.7', createdAt: iso(now - 7 * HOUR) },
    { id: 'log_s4', userId: 'u_arvind', organizationId: 'org_spl', action: 'auth.login', entityType: 'Auth', entityId: 'u_arvind', description: 'signed in', ipAddress: '10.40.2.18', createdAt: iso(now - 7 * HOUR) },
  );
  return logs.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/** Additional visit volume for other tenants, so platform analytics have data. */
function makeOtherTenantVisits(rng: Rng, now: number): { visitors: Visitor[]; visits: Visit[] } {
  const visitors: Visitor[] = [];
  const visits: Visit[] = [];
  const tenants = [
    { org: 'org_spl', fac: 'fac_hyd', host: 'u_lakshmi', dep: 'dep_spl_rnd', perDay: [3, 8] },
    { org: 'org_clx', fac: 'fac_maa', host: 'u_suresh', dep: 'dep_clx_ops', perDay: [2, 6] },
  ];
  let n = 0;
  for (const t of tenants) {
    for (let i = 0; i < 14; i++) {
      const g: Gender = chance(rng, 0.5) ? 'MALE' : 'FEMALE';
      visitors.push({
        id: `vis_${t.org}_${i}`, visitorCode: `GV-${70000 + n++ * 11}`, firstName: pick(rng, g === 'MALE' ? FIRST_M : FIRST_F), lastName: pick(rng, LAST), gender: g,
        phone: `+91 9${between(rng, 100000000, 999999999)}`, visitorType: weighted(rng, TYPE_WEIGHTS), organizationId: t.org, facilityId: t.fac, createdAt: iso(now - 30 * DAY), createdBy: t.host, company: pick(rng, COMPANIES), country: 'India',
      });
    }
    const pool = visitors.filter((v) => v.organizationId === t.org);
    for (let d = 60; d >= 0; d--) {
      const day = startOfDay(now) - d * DAY;
      for (let k = 0; k < between(rng, t.perDay[0], t.perDay[1]); k++) {
        const start = day + between(rng, 9, 17) * HOUR;
        const vis = pick(rng, pool);
        const done = start + 70 * MIN < now;
        visits.push({
          id: `vst_${t.org}_${d}_${k}`, visitCode: `GF-${t.org.slice(4).toUpperCase()}${d}${k}`, visitorId: vis.id, hostUserId: t.host, departmentId: t.dep, facilityId: t.fac, organizationId: t.org,
          purpose: pick(rng, PURPOSE_FOR[vis.visitorType]), expectedStart: iso(start), expectedEnd: iso(start + 90 * MIN), status: done ? 'CHECKED_OUT' : 'APPROVED',
          actualCheckIn: done ? iso(start) : undefined, actualCheckOut: done ? iso(start + 70 * MIN) : undefined, groupSize: 1, passToken: seededToken(rng), createdAt: iso(start - DAY), createdBy: t.host, timeline: [],
        });
      }
    }
  }
  return { visitors, visits };
}

export function createDemoDataset(now = Date.now()): WorkspaceData {
  NOW = now;
  EV_SEQ = 0;
  const rng = mulberry32(20261126);
  const visitors = makeVisitors(rng, now);
  const visits = makeVisits(rng, now, visitors);
  const other = makeOtherTenantVisits(rng, now);
  const inside = visits.filter((v) => v.status === 'CHECKED_IN');
  const settings: Record<string, OrgSettings> = {
    org_nwt: DEFAULT_ORG_SETTINGS,
    org_spl: { ...DEFAULT_ORG_SETTINGS, approval: { ...DEFAULT_ORG_SETTINGS.approval, mode: 'ALL' } },
    org_clx: { ...DEFAULT_ORG_SETTINGS, approval: { ...DEFAULT_ORG_SETTINGS.approval, mode: 'NONE' } },
    org_irv: DEFAULT_ORG_SETTINGS,
  };
  return {
    organizations: organizations(now),
    facilities: facilities(now),
    departments: departments(),
    users: users(now),
    visitors: [...visitors, ...other.visitors],
    visits: [...visits, ...other.visits],
    notifications: makeNotifications(now, visits, visitors),
    auditLogs: makeAudit(now, visits, visitors),
    incidents: inside[3]
      ? [
          { id: 'inc_1', visitId: inside[3].id, reportedBy: 'u_amit', severity: 'LOW', description: 'Visitor attempted to access 4th floor without escort. Redirected to host.', createdAt: iso(now - 40 * MIN) },
          { id: 'inc_2', visitId: visits.find((v) => v.status === 'CHECKED_OUT')!.id, reportedBy: 'u_farhan', severity: 'MEDIUM', description: 'Unregistered laptop carried out — asset verified with host and released.', createdAt: iso(now - 2 * DAY) },
        ]
      : [],
    roles: DEFAULT_ROLES,
    settings,
    platformSettings: DEFAULT_PLATFORM_SETTINGS,
  };
}
