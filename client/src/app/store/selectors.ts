import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from './index';
import { DEFAULT_ROLES, hasPermission } from '@/app/config/permissions';
import type { Permission, Visit } from '@/types';
import { DEFAULT_ORG_SETTINGS, withSettingDefaults } from '@/features/settings/defaultSettings';

const byId = <T extends { id: string }>(list: T[]) => Object.fromEntries(list.map((x) => [x.id, x])) as Record<string, T>;

export const selectSession = (s: RootState) => s.session;
export const selectUser = (s: RootState) => s.session.user;
export const selectWorkspace = (s: RootState) => s.workspace;

export const selectLookups = createSelector(
  [(s: RootState) => s.workspace.users, (s: RootState) => s.workspace.visitors, (s: RootState) => s.workspace.departments, (s: RootState) => s.workspace.facilities, (s: RootState) => s.workspace.organizations],
  (users, visitors, departments, facilities, organizations) => ({
    users: byId(users),
    visitors: byId(visitors),
    departments: byId(departments),
    facilities: byId(facilities),
    organizations: byId(organizations),
  }),
);

export const selectRoles = (s: RootState) => (s.workspace.roles.length ? s.workspace.roles : DEFAULT_ROLES);

export const selectCan = (p: Permission) => (s: RootState) => hasPermission(selectRoles(s), s.session.user?.role, p);

/**
 * Tenant + role scoping. Mirrors the server's query scoping:
 *   - Super Admin: all tenants
 *   - Admin: own organization
 *   - User: visits they host or created
 */
export const selectScopedVisits = createSelector([(s: RootState) => s.workspace.visits, selectUser], (visits, user): Visit[] => {
  if (!user) return [];
  if (user.baseRole === 'SUPER_ADMIN') return visits;
  const org = visits.filter((v) => v.organizationId === user.organizationId);
  if (user.baseRole === 'ADMIN') return org;
  return org.filter((v) => v.hostUserId === user.id || v.createdBy === user.id);
});

export const selectOrgVisitors = createSelector([(s: RootState) => s.workspace.visitors, selectUser], (visitors, user) => {
  if (!user) return [];
  if (user.baseRole === 'SUPER_ADMIN') return visitors;
  return visitors.filter((v) => v.organizationId === user.organizationId);
});

export const selectOrgUsers = createSelector([(s: RootState) => s.workspace.users, selectUser], (users, user) => {
  if (!user) return [];
  if (user.baseRole === 'SUPER_ADMIN') return users;
  return users.filter((u) => u.organizationId === user.organizationId);
});

export const selectOrgDepartments = createSelector([(s: RootState) => s.workspace.departments, selectUser], (deps, user) =>
  user?.baseRole === 'SUPER_ADMIN' ? deps : deps.filter((d) => d.organizationId === user?.organizationId),
);

export const selectMyNotifications = createSelector([(s: RootState) => s.workspace.notifications, selectUser], (list, user) => {
  if (!user) return [];
  return list.filter((n) => n.userId === user.id || (n.userId === null && n.audience === user.baseRole));
});

export const selectPendingApprovals = createSelector([selectScopedVisits, selectUser, (s: RootState) => s.workspace.settings], (visits, user, settings) => {
  if (!user) return [];
  const pending = visits.filter((v) => v.status === 'PENDING_APPROVAL' && Date.parse(v.expectedEnd) > Date.now());
  if (user.baseRole === 'USER') return pending.filter((v) => v.hostUserId === user.id);
  const adminCanApprove = (settings[user.organizationId ?? ''] ?? DEFAULT_ORG_SETTINGS).approval.adminCanApprove;
  return adminCanApprove ? pending : pending.filter((v) => v.hostUserId === user.id);
});

export const selectOrgSettings = createSelector([(s: RootState) => s.workspace.settings, (s: RootState) => s.session.user?.organizationId], (all, orgId) =>
  withSettingDefaults(all[orgId ?? ''] ?? DEFAULT_ORG_SETTINGS),
);
