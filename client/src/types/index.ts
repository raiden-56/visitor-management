export type Role = 'USER' | 'ADMIN' | 'SUPER_ADMIN';
export type RoleId = Role | `CUSTOM_${string}`;

export type VisitStatus =
  | 'INVITED'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'CHECKED_IN'
  | 'CHECKED_OUT'
  | 'NO_SHOW'
  | 'CANCELLED'
  | 'EXPIRED';

export type Gender = 'MALE' | 'FEMALE' | 'OTHER' | 'UNDISCLOSED';

export type VisitorType =
  | 'GUEST'
  | 'VENDOR'
  | 'CLIENT'
  | 'CONTRACTOR'
  | 'INTERVIEW'
  | 'DELIVERY'
  | 'EMPLOYEE_GUEST'
  | 'OTHER';

export type VisitPurpose =
  | 'MEETING'
  | 'INTERVIEW'
  | 'BUSINESS'
  | 'DELIVERY'
  | 'MAINTENANCE'
  | 'TRAINING'
  | 'PERSONAL'
  | 'OTHER';

export type IdDocType = 'NONE' | 'AADHAAR' | 'PAN' | 'PASSPORT' | 'DRIVING_LICENCE' | 'VOTER_ID' | 'COMPANY_ID';

export type EntityStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
export type PlanId = 'FREE' | 'BASIC' | 'PROFESSIONAL' | 'ENTERPRISE';

export interface Organization {
  id: string;
  name: string;
  code: string;
  industry: string;
  address: string;
  city: string;
  contactEmail: string;
  contactPhone: string;
  status: EntityStatus;
  plan: PlanId;
  renewsAt: string;
  createdAt: string;
  brandColor: string;
}

export interface Facility {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  address: string;
  city: string;
  timezone: string;
  contactPhone: string;
  adminUserId?: string;
  workingHours: { start: string; end: string; days: string };
  status: EntityStatus;
  createdAt: string;
}

export interface Department {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  headUserId?: string;
  floor?: string;
}

export interface User {
  id: string;
  organizationId: string | null;
  facilityId?: string;
  departmentId?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: RoleId;
  status: EntityStatus;
  designation: string;
  lastLoginAt?: string;
  createdAt: string;
}

export interface Visitor {
  id: string;
  visitorCode: string;
  firstName: string;
  lastName: string;
  gender: Gender;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  company?: string;
  designation?: string;
  photoUrl?: string;
  visitorType: VisitorType;
  idDocType?: IdDocType;
  /** Only the last 4 characters are retained client-side. */
  idDocLast4?: string;
  vehicleNumber?: string;
  emergencyContact?: string;
  organizationId: string;
  facilityId: string;
  createdAt: string;
  createdBy: string;
  archived?: boolean;
}

export type VisitEventType =
  | 'REGISTERED'
  | 'INVITED'
  | 'APPROVAL_REQUESTED'
  | 'APPROVED'
  | 'REJECTED'
  | 'INFO_REQUESTED'
  | 'CHECKED_IN'
  | 'CHECKED_OUT'
  | 'CANCELLED'
  | 'RESCHEDULED'
  | 'EXTENDED'
  | 'NO_SHOW'
  | 'EXPIRED'
  | 'NOTE'
  | 'INCIDENT';

export interface VisitEvent {
  id: string;
  type: VisitEventType;
  at: string;
  actorId?: string;
  note?: string;
}

export interface Visit {
  id: string;
  visitCode: string;
  visitorId: string;
  hostUserId: string;
  departmentId: string;
  facilityId: string;
  organizationId: string;
  purpose: VisitPurpose;
  expectedStart: string;
  expectedEnd: string;
  actualCheckIn?: string;
  actualCheckOut?: string;
  status: VisitStatus;
  notes?: string;
  groupSize: number;
  /** Opaque, non-sensitive token encoded in the QR code. */
  passToken: string;
  createdAt: string;
  createdBy: string;
  checkInBy?: string;
  checkOutBy?: string;
  rejectionReason?: string;
  invitationChannel?: 'EMAIL' | 'SMS' | 'WHATSAPP' | 'LINK';
  timeline: VisitEvent[];
}

export interface Incident {
  id: string;
  visitId: string;
  reportedBy: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  description: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  /** null = broadcast to admins of the org */
  userId: string | null;
  audience?: Role;
  title: string;
  body: string;
  kind: 'APPROVAL' | 'CHECK_IN' | 'CHECK_OUT' | 'INVITE' | 'REJECTED' | 'APPROVED' | 'SYSTEM' | 'CANCELLED' | 'WAITING';
  read: boolean;
  createdAt: string;
  link?: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  organizationId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  description: string;
  ipAddress?: string;
  createdAt: string;
}

export type PermissionModule =
  | 'visitors'
  | 'visits'
  | 'approvals'
  | 'checkin'
  | 'users'
  | 'departments'
  | 'reports'
  | 'settings'
  | 'audit'
  | 'organizations'
  | 'facilities'
  | 'roles'
  | 'subscriptions'
  | 'platform';

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete' | 'approve';
export type Permission = `${PermissionModule}:${PermissionAction}`;

export interface RoleDefinition {
  id: RoleId;
  name: string;
  description: string;
  builtIn: boolean;
  /** Which experience the role lands in */
  baseRole: Role;
  permissions: Permission[];
}

export interface SubscriptionPlan {
  id: PlanId;
  name: string;
  priceMonthly: number;
  limits: { users: number; visitorsPerMonth: number; facilities: number };
  features: string[];
}

export type ApprovalMode = 'ALL' | 'POLICY' | 'NONE';

export interface OrgSettings {
  general: { timezone: string; dateFormat: string; language: string };
  visitor: {
    defaultVisitorType: VisitorType;
    photoRequired: boolean;
    idDocumentCollection: 'OFF' | 'OPTIONAL' | 'REQUIRED';
    maxVisitHours: number;
    emailRequired: boolean;
    consentText: string;
  };
  approval: {
    mode: ApprovalMode;
    autoApproveTypes: VisitorType[];
    hostSelfApprove: boolean;
    adminCanApprove: boolean;
    escalateAfterMinutes: number;
  };
  checkin: { earlyArrivalMinutes: number; autoCheckoutHour: number; requirePhotoAtCheckin: boolean };
  /** Public self-registration (lobby QR poster / kiosk). Self-registered visits always need approval. */
  selfService: {
    enabled: boolean;
    allowUnknownHost: boolean;
    welcomeMessage: string;
    /** Visitors with an approved pass/invitation can check themselves in at the entrance kiosk */
    selfCheckIn: boolean;
    /** Visitors can sign themselves out at the kiosk ("I'm leaving") */
    selfCheckOut: boolean;
    /** Visitor-book mode: self-registered visitors are admitted immediately and the host is told they've arrived */
    admitWithoutApproval: boolean;
  };
  notifications: { email: boolean; sms: boolean; whatsapp: boolean; inApp: boolean; notifyHostOnCheckout: boolean };
  security: { sessionMinutes: number; passwordMinLength: number; mfaReady: boolean; auditRetentionDays: number; visitorRetentionDays: number };
  branding: { appName: string; primaryColor: string; passFooter: string };
}

export interface PlatformSettings {
  branding: { productName: string; supportEmail: string; allowTenantBranding: boolean };
  auth: { sessionMinutes: number; refreshDays: number; passwordMinLength: number; requireSymbols: boolean; lockoutAttempts: number; mfaForAdmins: boolean; ssoGoogle: boolean; ssoMicrosoft: boolean };
  notifications: { emailProvider: 'NONE' | 'SMTP' | 'SES' | 'SENDGRID'; emailFrom: string; smsProvider: 'NONE' | 'TWILIO' | 'MSG91' | 'GUPSHUP'; whatsappProvider: 'NONE' | 'META_CLOUD' | 'GUPSHUP' };
  storage: { provider: 'LOCAL' | 'S3' | 'CLOUDINARY'; maxPhotoMb: number; bucket: string };
  audit: { retentionDays: number; exportEnabled: boolean; logIpAddresses: boolean };
  maintenanceMode: boolean;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: RoleId;
  baseRole: Role;
  organizationId: string | null;
  facilityId?: string;
}
