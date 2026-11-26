import { prisma } from '../database/prisma';

/** Default organization settings — kept in sync with client/src/features/settings/defaultSettings.ts */
export const DEFAULT_ORG_SETTINGS = {
  general: { timezone: 'Asia/Kolkata', dateFormat: 'DD MMM YYYY', language: 'en-IN' },
  visitor: {
    defaultVisitorType: 'GUEST',
    photoRequired: true,
    idDocumentCollection: 'OFF' as 'OFF' | 'OPTIONAL' | 'REQUIRED',
    maxVisitHours: 8,
    emailRequired: false,
    consentText: 'Your name, photo and contact details are collected to manage your visit and for site security. They are retained for 90 days and then deleted.',
  },
  approval: { mode: 'POLICY' as 'ALL' | 'POLICY' | 'NONE', autoApproveTypes: ['DELIVERY', 'EMPLOYEE_GUEST'] as string[], hostSelfApprove: true, adminCanApprove: true, escalateAfterMinutes: 120 },
  checkin: { earlyArrivalMinutes: 60, autoCheckoutHour: 21, requirePhotoAtCheckin: true },
  selfService: { enabled: true, allowUnknownHost: true, welcomeMessage: 'Welcome! Register below and your host will be notified.', selfCheckIn: true, selfCheckOut: true, admitWithoutApproval: false },
  notifications: { email: true, sms: false, whatsapp: false, inApp: true, notifyHostOnCheckout: true },
  security: { sessionMinutes: 30, passwordMinLength: 10, mfaReady: false, auditRetentionDays: 365, visitorRetentionDays: 90 },
  branding: { appName: 'GateFlow', primaryColor: '#246B45', passFooter: 'Wear this pass visibly at all times. Return to reception on exit.' },
};
export type OrgSettings = typeof DEFAULT_ORG_SETTINGS;

export const DEFAULT_PLATFORM_SETTINGS = {
  branding: { productName: 'GateFlow', supportEmail: 'support@gateflow.example', allowTenantBranding: true },
  auth: { sessionMinutes: 30, refreshDays: 7, passwordMinLength: 10, requireSymbols: false, lockoutAttempts: 5, mfaForAdmins: false, ssoGoogle: false, ssoMicrosoft: false },
  notifications: { emailProvider: 'SMTP', emailFrom: 'no-reply@gateflow.example', smsProvider: 'NONE', whatsappProvider: 'NONE' },
  storage: { provider: 'LOCAL', maxPhotoMb: 5, bucket: '' },
  audit: { retentionDays: 365, exportEnabled: true, logIpAddresses: true },
  maintenanceMode: false,
};

export async function getOrgSettings(organizationId: string): Promise<OrgSettings> {
  const row = await prisma.organizationSetting.findUnique({ where: { organizationId_key: { organizationId, key: 'org' } } });
  const v = (row?.value ?? {}) as Partial<OrgSettings>;
  // Deep-merge one level so new default keys appear for existing tenants
  return Object.fromEntries(Object.entries(DEFAULT_ORG_SETTINGS).map(([k, d]) => [k, { ...(d as object), ...((v as Record<string, object>)[k] ?? {}) }])) as OrgSettings;
}

export async function getPlatformSettings() {
  const row = await prisma.systemSetting.findUnique({ where: { key: 'platform' } });
  return { ...DEFAULT_PLATFORM_SETTINGS, ...((row?.value as object) ?? {}) } as typeof DEFAULT_PLATFORM_SETTINGS;
}

/** Same rules as the client's decideInitialStatus (client/src/features/visits/domain.ts). */
export function decideInitialStatus(s: OrgSettings, input: { visitorType: string; createdBy: string; hostUserId: string; isInvitation: boolean }) {
  const ok = input.isInvitation ? ('INVITED' as const) : ('APPROVED' as const);
  if (s.approval.mode === 'NONE') return { status: ok, reason: 'Approval is not required by organization policy' };
  if (s.approval.mode === 'POLICY') {
    if (s.approval.autoApproveTypes.includes(input.visitorType)) return { status: ok, reason: 'Auto-approved for this visitor type' };
    if (s.approval.hostSelfApprove && input.createdBy === input.hostUserId) return { status: ok, reason: 'Registered by the host — pre-approved' };
  }
  return { status: 'PENDING_APPROVAL' as const, reason: 'Requires approval from the host' };
}
