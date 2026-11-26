import type { Permission, PermissionAction, PermissionModule, RoleDefinition, RoleId } from '@/types';

export const MODULES: { id: PermissionModule; label: string; actions: PermissionAction[]; platformOnly?: boolean }[] = [
  { id: 'visitors', label: 'Visitors', actions: ['view', 'create', 'edit', 'delete'] },
  { id: 'visits', label: 'Visits', actions: ['view', 'create', 'edit', 'delete'] },
  { id: 'approvals', label: 'Approvals', actions: ['view', 'approve'] },
  { id: 'checkin', label: 'Check-in desk', actions: ['view', 'create'] },
  { id: 'users', label: 'Users', actions: ['view', 'create', 'edit', 'delete'] },
  { id: 'departments', label: 'Departments', actions: ['view', 'create', 'edit', 'delete'] },
  { id: 'reports', label: 'Reports', actions: ['view', 'create'] },
  { id: 'settings', label: 'Settings', actions: ['view', 'edit'] },
  { id: 'audit', label: 'Audit logs', actions: ['view'] },
  { id: 'organizations', label: 'Organizations', actions: ['view', 'create', 'edit', 'delete'], platformOnly: true },
  { id: 'facilities', label: 'Facilities', actions: ['view', 'create', 'edit', 'delete'] },
  { id: 'roles', label: 'Roles & permissions', actions: ['view', 'create', 'edit', 'delete'], platformOnly: true },
  { id: 'subscriptions', label: 'Subscriptions', actions: ['view', 'edit'], platformOnly: true },
  { id: 'platform', label: 'Platform settings', actions: ['view', 'edit'], platformOnly: true },
];

const all = (m: PermissionModule, actions: PermissionAction[]): Permission[] => actions.map((a) => `${m}:${a}` as Permission);

export const ALL_PERMISSIONS: Permission[] = MODULES.flatMap((m) => all(m.id, m.actions));

/**
 * Permissions that can never be removed from Super Admin — prevents a
 * platform owner from locking themselves out of role management.
 */
export const LOCKED_SUPER_ADMIN: Permission[] = ['roles:view', 'roles:edit', 'platform:view', 'platform:edit'];

export const DEFAULT_ROLES: RoleDefinition[] = [
  {
    id: 'USER',
    name: 'User',
    description: 'Employees who host and invite visitors.',
    builtIn: true,
    baseRole: 'USER',
    permissions: [
      'visitors:view',
      'visitors:create',
      'visits:view',
      'visits:create',
      'visits:edit',
      'approvals:view',
      'approvals:approve',
    ],
  },
  {
    id: 'ADMIN',
    name: 'Admin',
    description: 'Facility or organization administrators.',
    builtIn: true,
    baseRole: 'ADMIN',
    permissions: [
      ...all('visitors', ['view', 'create', 'edit', 'delete']),
      ...all('visits', ['view', 'create', 'edit', 'delete']),
      ...all('approvals', ['view', 'approve']),
      ...all('checkin', ['view', 'create']),
      ...all('users', ['view', 'create', 'edit']),
      ...all('departments', ['view', 'create', 'edit', 'delete']),
      ...all('reports', ['view', 'create']),
      ...all('settings', ['view', 'edit']),
      'audit:view',
      'facilities:view',
    ],
  },
  {
    id: 'SUPER_ADMIN',
    name: 'Super Admin',
    description: 'Platform owners with global control.',
    builtIn: true,
    baseRole: 'SUPER_ADMIN',
    permissions: [...ALL_PERMISSIONS],
  },
  {
    id: 'CUSTOM_RECEPTION',
    name: 'Reception',
    description: 'Front-desk staff: check-in, check-out and walk-in registration.',
    builtIn: false,
    baseRole: 'ADMIN',
    permissions: ['visitors:view', 'visitors:create', 'visits:view', 'visits:create', 'checkin:view', 'checkin:create', 'approvals:view'],
  },
];

export function hasPermission(roles: RoleDefinition[], roleId: RoleId | undefined, p: Permission): boolean {
  if (!roleId) return false;
  const def = roles.find((r) => r.id === roleId);
  return !!def?.permissions.includes(p);
}
