import type { OrgSettings, PlatformSettings } from '@/types';

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  branding: { productName: 'GateFlow', supportEmail: 'support@gateflow.example', allowTenantBranding: true },
  auth: { sessionMinutes: 30, refreshDays: 7, passwordMinLength: 10, requireSymbols: false, lockoutAttempts: 5, mfaForAdmins: false, ssoGoogle: false, ssoMicrosoft: false },
  notifications: { emailProvider: 'SMTP', emailFrom: 'no-reply@gateflow.example', smsProvider: 'NONE', whatsappProvider: 'NONE' },
  storage: { provider: 'LOCAL', maxPhotoMb: 5, bucket: '' },
  audit: { retentionDays: 365, exportEnabled: true, logIpAddresses: true },
  maintenanceMode: false,
};

/** Fill in sections/keys added after a tenant's settings were saved. */
export function withSettingDefaults(s: Partial<OrgSettings> | undefined): OrgSettings {
  const out = {} as Record<string, unknown>;
  for (const [k, d] of Object.entries(DEFAULT_ORG_SETTINGS)) out[k] = { ...(d as object), ...((s as Record<string, object> | undefined)?.[k] ?? {}) };
  return out as unknown as OrgSettings;
}

export const DEFAULT_ORG_SETTINGS: OrgSettings = {
  general: { timezone: 'Asia/Kolkata', dateFormat: 'DD MMM YYYY', language: 'en-IN' },
  visitor: {
    defaultVisitorType: 'GUEST',
    photoRequired: true,
    idDocumentCollection: 'OFF',
    maxVisitHours: 8,
    emailRequired: false,
    consentText:
      'Your name, photo and contact details are collected to manage your visit and for site security. They are retained for 90 days and then deleted.',
  },
  approval: {
    mode: 'POLICY',
    autoApproveTypes: ['DELIVERY', 'EMPLOYEE_GUEST'],
    hostSelfApprove: true,
    adminCanApprove: true,
    escalateAfterMinutes: 120,
  },
  checkin: { earlyArrivalMinutes: 60, autoCheckoutHour: 21, requirePhotoAtCheckin: true },
  selfService: { enabled: true, allowUnknownHost: true, welcomeMessage: 'Welcome! Register below and your host will be notified.', selfCheckIn: true, selfCheckOut: true, admitWithoutApproval: false },
  notifications: { email: true, sms: false, whatsapp: false, inApp: true, notifyHostOnCheckout: true },
  security: { sessionMinutes: 30, passwordMinLength: 10, mfaReady: false, auditRetentionDays: 365, visitorRetentionDays: 90 },
  branding: { appName: 'GateFlow', primaryColor: '#246B45', passFooter: 'Wear this pass visibly at all times. Return to reception on exit.' },
};
