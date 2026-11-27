import {
  Activity,
  BadgeCheck,
  BarChart3,
  Bell,
  Building,
  Building2,
  CalendarClock,
  ClipboardCheck,
  CreditCard,
  DoorOpen,
  Gauge,
  History,
  LayoutGrid,
  Mail,
  ScrollText,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  UserCircle,
  Users,
  UsersRound,
  Network,
  type LucideIcon,
} from 'lucide-react';
import type { Permission, Role } from '@/types';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  permission?: Permission;
  /** Shown in mobile bottom navigation */
  primary?: boolean;
  badge?: 'approvals' | 'notifications' | 'inside';
  section?: string;
}

export const NAVIGATION: Record<Role, NavItem[]> = {
  USER: [
    { label: 'Overview', to: '/app/overview', icon: LayoutGrid, primary: true },
    { label: 'My Visitors', to: '/app/visitors', icon: UsersRound, primary: true },
    { label: 'Invitations', to: '/app/invitations', icon: Mail, primary: true },
    { label: 'Pending Approvals', to: '/app/approvals', icon: ClipboardCheck, badge: 'approvals', primary: true },
    { label: 'Visitor History', to: '/app/history', icon: History },
    { label: 'Notifications', to: '/app/notifications', icon: Bell, badge: 'notifications', section: 'Account' },
    { label: 'Profile', to: '/app/profile', icon: UserCircle, section: 'Account' },
    { label: 'Settings', to: '/app/preferences', icon: SlidersHorizontal, section: 'Account' },
  ],
  ADMIN: [
    { label: 'Overview', to: '/app/overview', icon: LayoutGrid, primary: true },
    { label: 'Visitor Management', to: '/app/visitors', icon: UsersRound, permission: 'visitors:view', primary: true },
    { label: 'Check-In / Out', to: '/app/desk', icon: DoorOpen, permission: 'checkin:view', primary: true },
    { label: 'Expected Visitors', to: '/app/expected', icon: CalendarClock, permission: 'visits:view' },
    { label: 'Approval Queue', to: '/app/approvals', icon: ClipboardCheck, permission: 'approvals:view', badge: 'approvals', primary: true },
    { label: 'Users', to: '/app/users', icon: Users, permission: 'users:view', section: 'Organization' },
    { label: 'Departments', to: '/app/departments', icon: Network, permission: 'departments:view', section: 'Organization' },
    { label: 'Reports', to: '/app/reports', icon: BarChart3, permission: 'reports:view', section: 'Organization' },
    { label: 'Activity Logs', to: '/app/activity', icon: ScrollText, permission: 'audit:view', section: 'Organization' },
    { label: 'Settings', to: '/app/settings', icon: Settings, permission: 'settings:view', section: 'Organization' },
  ],
  SUPER_ADMIN: [
    { label: 'Platform Overview', to: '/platform/overview', icon: Gauge, primary: true },
    { label: 'Organizations', to: '/platform/organizations', icon: Building2, primary: true },
    { label: 'Facilities', to: '/platform/facilities', icon: Building },
    { label: 'Users', to: '/platform/users', icon: Users, primary: true },
    { label: 'Roles & Permissions', to: '/platform/roles', icon: ShieldCheck, section: 'Governance' },
    { label: 'Subscriptions', to: '/platform/subscriptions', icon: CreditCard, section: 'Governance' },
    { label: 'Analytics', to: '/platform/analytics', icon: BarChart3, section: 'Insights', primary: true },
    { label: 'Audit Logs', to: '/platform/audit', icon: BadgeCheck, section: 'Insights' },
    { label: 'System Health', to: '/platform/health', icon: Activity, section: 'Insights' },
    { label: 'Platform Settings', to: '/platform/settings', icon: Settings, section: 'Insights' },
  ],
};

/**
 * Guest sessions (demo) are not tied to one role, so they get every screen in one list:
 * the Admin workspace, the pages only the User menu links to, and the platform console.
 * `/app` entries keep their permission and are checked against the Admin role.
 */
export const GUEST_NAVIGATION: NavItem[] = [
  ...NAVIGATION.ADMIN.filter((i) => !i.section),
  ...NAVIGATION.USER.filter((i) => ['/app/invitations', '/app/history'].includes(i.to)).map((i) => ({ ...i, primary: false })),
  ...NAVIGATION.ADMIN.filter((i) => i.section),
  ...NAVIGATION.SUPER_ADMIN.map((i) => ({ ...i, primary: false, section: i.section ?? 'Platform', label: i.to === '/platform/users' ? 'All Users' : i.label })),
  ...NAVIGATION.USER.filter((i) => i.section === 'Account').map((i) => ({ ...i, label: i.to === '/app/preferences' ? 'Preferences' : i.label })),
];

/** The role whose sample persona a guest adopts inside an area guarded for `roles`. */
export const guestPersonaFor = (roles: Role[]): Role => (roles.includes('ADMIN') ? 'ADMIN' : roles[0]);

export const homePath = (role: Role) => (role === 'SUPER_ADMIN' ? '/platform/overview' : '/app/overview');
