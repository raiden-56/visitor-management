import type { WorkspaceData } from '@/features/demo-mode/data/demoDataset';
import type {
  Department,
  EntityStatus,
  Facility,
  Incident,
  Organization,
  OrgSettings,
  PlatformSettings,
  RoleDefinition,
  SessionUser,
  User,
  Visit,
  Visitor,
} from '@/types';
import { http } from './http';

export interface SystemHealth {
  status: 'ok' | 'degraded' | 'down';
  version: string;
  uptimeSeconds: number;
  checkedAt: string;
  components: { name: string; status: 'ok' | 'degraded' | 'down'; latencyMs?: number; detail?: string }[];
  recentErrors: { at: string; message: string; route?: string }[];
}

export interface PublicFacility {
  organization: { name: string; brandColor: string };
  facility: { name: string; address: string | null; code: string };
  departments: { id: string; name: string }[];
  policy: {
    photoRequired: boolean;
    emailRequired: boolean;
    maxVisitHours: number;
    consentText: string;
    allowUnknownHost: boolean;
    welcomeMessage: string;
    selfCheckIn: boolean;
    selfCheckOut: boolean;
    admitWithoutApproval: boolean;
  };
}
export type KioskLookup = { token?: string; phone?: string };
export interface KioskResult {
  result: 'CHECKED_IN' | 'ALREADY_IN' | 'PENDING' | 'CHECKED_OUT';
  name: string;
  host?: string;
  at?: string;
  passToken?: string;
}
export interface PublicHost {
  id: string;
  name: string;
  department: string;
}
export interface SelfRegistration {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  company?: string;
  gender: Visitor['gender'];
  visitorType: Visitor['visitorType'];
  purpose: Visit['purpose'];
  hostUserId?: string;
  departmentId?: string;
  durationHours: number;
  notes?: string;
  consent: true;
}

/** Typed REST endpoints. Mirrors server/src/modules/* routes. */
export const api = {
  auth: {
    login: (email: string, password: string, remember: boolean) =>
      http.post<{ user: SessionUser; accessToken: string }>('/auth/login', { email, password, remember }),
    logout: () => http.post<void>('/auth/logout'),
    me: () => http.get<SessionUser>('/auth/me'),
    forgotPassword: (email: string) => http.post<void>('/auth/forgot-password', { email }),
    resetPassword: (token: string, password: string) => http.post<void>('/auth/reset-password', { token, password }),
  },
  bootstrap: () => http.get<WorkspaceData>('/bootstrap'),
  visitors: {
    create: (v: Partial<Visitor>) => http.post<Visitor>('/visitors', v),
    update: (id: string, v: Partial<Visitor>) => http.put<Visitor>(`/visitors/${id}`, v),
    remove: (id: string) => http.del<void>(`/visitors/${id}`),
    uploadPhoto: (id: string, blob: Blob) => {
      const f = new FormData();
      f.append('photo', blob, 'photo.jpg');
      return http.upload<{ photoUrl: string }>(`/visitors/${id}/photo`, f);
    },
  },
  visits: {
    create: (v: Partial<Visit> & { isInvitation?: boolean }) => http.post<Visit>('/visits', v),
    update: (id: string, v: Partial<Visit>) => http.put<Visit>(`/visits/${id}`, v),
    setStatus: (id: string, status: Visit['status'], reason?: string) => http.patch<Visit>(`/visits/${id}/status`, { status, reason }),
    remove: (id: string) => http.del<void>(`/visits/${id}`),
    byToken: (token: string) => http.get<{ visit: Visit; visitor: Visitor; host: Pick<User, 'firstName' | 'lastName'>; department: Pick<Department, 'id' | 'name'>; facility: Facility; organization: Organization }>(`/passes/${token}`),
  },
  approvals: {
    approve: (visitId: string, comments?: string) => http.post<Visit>(`/approvals/${visitId}/approve`, { comments }),
    reject: (visitId: string, comments: string) => http.post<Visit>(`/approvals/${visitId}/reject`, { comments }),
    requestInfo: (visitId: string, comments: string) => http.post<Visit>(`/approvals/${visitId}/request-info`, { comments }),
  },
  desk: {
    checkIn: (visitId: string) => http.post<Visit>('/checkin', { visitId }),
    checkOut: (visitId: string, note?: string) => http.post<Visit>('/checkout', { visitId, note }),
    incident: (i: Omit<Incident, 'id' | 'createdAt' | 'reportedBy'>) => http.post<Incident>('/incidents', i),
  },
  users: {
    create: (u: Partial<User>) => http.post<User>('/users', u),
    update: (id: string, u: Partial<User>) => http.put<User>(`/users/${id}`, u),
    setStatus: (id: string, status: EntityStatus) => http.patch<User>(`/users/${id}/status`, { status }),
    remove: (id: string) => http.del<void>(`/users/${id}`),
    resetPassword: (id: string) => http.post<void>(`/users/${id}/reset-password`),
  },
  departments: {
    save: (d: Department) => (d.id.startsWith('new_') ? http.post<Department>('/departments', d) : http.put<Department>(`/departments/${d.id}`, d)),
    remove: (id: string) => http.del<void>(`/departments/${id}`),
  },
  organizations: {
    save: (o: Organization) => (o.id.startsWith('new_') ? http.post<Organization>('/organizations', o) : http.put<Organization>(`/organizations/${o.id}`, o)),
    setStatus: (id: string, status: EntityStatus) => http.patch<Organization>(`/organizations/${id}/status`, { status }),
    remove: (id: string) => http.del<void>(`/organizations/${id}`),
  },
  facilities: {
    save: (f: Facility) => (f.id.startsWith('new_') ? http.post<Facility>('/facilities', f) : http.put<Facility>(`/facilities/${f.id}`, f)),
  },
  settings: {
    save: (s: OrgSettings) => http.put<OrgSettings>('/settings', s),
  },
  roles: {
    save: (r: RoleDefinition) => http.put<RoleDefinition>(`/roles/${r.id}`, r),
    remove: (id: string) => http.del<void>(`/roles/${id}`),
  },
  platform: {
    saveSettings: (s: PlatformSettings) => http.put<PlatformSettings>('/platform/settings', s),
    health: () => http.get<SystemHealth>('/health/details'),
  },
  /** Unauthenticated self-registration endpoints (lobby QR / kiosk). */
  public: {
    facility: (org: string, fac: string) => http.get<PublicFacility>(`/public/facilities/${encodeURIComponent(org)}/${encodeURIComponent(fac)}`),
    hosts: (org: string, fac: string, q: string) => http.get<PublicHost[]>(`/public/facilities/${encodeURIComponent(org)}/${encodeURIComponent(fac)}/hosts?q=${encodeURIComponent(q)}`),
    register: (org: string, fac: string, data: SelfRegistration, photo?: Blob | null) => {
      const f = new FormData();
      f.append('data', JSON.stringify(data));
      if (photo) f.append('photo', photo, 'photo.jpg');
      return http.upload<{ passToken: string; duplicate: boolean }>(`/public/facilities/${encodeURIComponent(org)}/${encodeURIComponent(fac)}/register`, f);
    },
    kiosk: (org: string, fac: string, kind: 'check-in' | 'check-out', lookup: KioskLookup) =>
      http.post<KioskResult>(`/public/facilities/${encodeURIComponent(org)}/${encodeURIComponent(fac)}/${kind}`, lookup),
  },
  notifications: {
    markRead: (ids: string[] | 'all') => http.post<void>('/notifications/read', { ids }),
  },
};
