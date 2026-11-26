import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { WorkspaceData } from '@/features/demo-mode/data/demoDataset';
import { DEFAULT_PLATFORM_SETTINGS } from '@/features/settings/defaultSettings';
import type {
  AppNotification,
  AuditLog,
  Department,
  EntityStatus,
  Facility,
  Incident,
  Organization,
  OrgSettings,
  PlatformSettings,
  RoleDefinition,
  User,
  Visit,
  VisitEvent,
  Visitor,
} from '@/types';

export interface WorkspaceState extends WorkspaceData {
  loaded: boolean;
  source: 'demo' | 'live' | null;
}

const empty: WorkspaceState = {
  loaded: false,
  source: null,
  organizations: [],
  facilities: [],
  departments: [],
  users: [],
  visitors: [],
  visits: [],
  notifications: [],
  auditLogs: [],
  incidents: [],
  roles: [],
  settings: {},
  platformSettings: DEFAULT_PLATFORM_SETTINGS,
};

function upsert<T extends { id: string }>(list: T[], item: T, prepend = true) {
  const i = list.findIndex((x) => x.id === item.id);
  if (i >= 0) list[i] = item;
  else if (prepend) list.unshift(item);
  else list.push(item);
}

const slice = createSlice({
  name: 'workspace',
  initialState: empty,
  reducers: {
    hydrate(_s, a: PayloadAction<{ data: WorkspaceData; source: 'demo' | 'live' }>) {
      return { ...a.payload.data, loaded: true, source: a.payload.source };
    },
    clear() {
      return empty;
    },
    upsertVisitor(s, a: PayloadAction<Visitor>) {
      upsert(s.visitors, a.payload);
    },
    removeVisitor(s, a: PayloadAction<string>) {
      s.visitors = s.visitors.filter((v) => v.id !== a.payload);
      s.visits = s.visits.filter((v) => v.visitorId !== a.payload);
    },
    upsertVisit(s, a: PayloadAction<Visit>) {
      upsert(s.visits, a.payload);
    },
    patchVisit(s, a: PayloadAction<{ id: string; changes: Partial<Visit>; event?: VisitEvent }>) {
      const v = s.visits.find((x) => x.id === a.payload.id);
      if (!v) return;
      Object.assign(v, a.payload.changes);
      if (a.payload.event) v.timeline.push(a.payload.event);
    },
    removeVisit(s, a: PayloadAction<string>) {
      s.visits = s.visits.filter((v) => v.id !== a.payload);
    },
    addNotification(s, a: PayloadAction<AppNotification>) {
      s.notifications.unshift(a.payload);
    },
    markNotificationsRead(s, a: PayloadAction<string[] | 'all'>) {
      s.notifications.forEach((n) => {
        if (a.payload === 'all' || a.payload.includes(n.id)) n.read = true;
      });
    },
    removeNotification(s, a: PayloadAction<string>) {
      s.notifications = s.notifications.filter((n) => n.id !== a.payload);
    },
    addAudit(s, a: PayloadAction<AuditLog>) {
      s.auditLogs.unshift(a.payload);
    },
    addIncident(s, a: PayloadAction<Incident>) {
      s.incidents.unshift(a.payload);
    },
    upsertUser(s, a: PayloadAction<User>) {
      upsert(s.users, a.payload);
    },
    setUserStatus(s, a: PayloadAction<{ id: string; status: EntityStatus }>) {
      const u = s.users.find((x) => x.id === a.payload.id);
      if (u) u.status = a.payload.status;
    },
    removeUser(s, a: PayloadAction<string>) {
      s.users = s.users.filter((u) => u.id !== a.payload);
    },
    upsertDepartment(s, a: PayloadAction<Department>) {
      upsert(s.departments, a.payload, false);
    },
    removeDepartment(s, a: PayloadAction<string>) {
      s.departments = s.departments.filter((d) => d.id !== a.payload);
    },
    upsertOrganization(s, a: PayloadAction<Organization>) {
      upsert(s.organizations, a.payload);
    },
    removeOrganization(s, a: PayloadAction<string>) {
      const id = a.payload;
      s.organizations = s.organizations.filter((o) => o.id !== id);
      s.facilities = s.facilities.filter((f) => f.organizationId !== id);
      s.users = s.users.filter((u) => u.organizationId !== id);
      s.visits = s.visits.filter((v) => v.organizationId !== id);
      s.visitors = s.visitors.filter((v) => v.organizationId !== id);
    },
    upsertFacility(s, a: PayloadAction<Facility>) {
      upsert(s.facilities, a.payload, false);
    },
    updateSettings(s, a: PayloadAction<{ orgId: string; settings: OrgSettings }>) {
      s.settings[a.payload.orgId] = a.payload.settings;
    },
    updatePlatformSettings(s, a: PayloadAction<PlatformSettings>) {
      s.platformSettings = a.payload;
    },
    upsertRole(s, a: PayloadAction<RoleDefinition>) {
      const i = s.roles.findIndex((r) => r.id === a.payload.id);
      if (i >= 0) s.roles[i] = a.payload;
      else s.roles.push(a.payload);
    },
    removeRole(s, a: PayloadAction<string>) {
      s.roles = s.roles.filter((r) => r.id !== a.payload || r.builtIn);
    },
  },
});

export const ws = slice.actions;
export default slice.reducer;
