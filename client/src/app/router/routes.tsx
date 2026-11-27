import { lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import AppShell from '@/components/layout/AppShell';
import { DEMO_ENABLED, GUEST_ONLY } from '@/app/config/runtime';
import LoginPage from '@/features/auth/LoginPage';
import { PublicOnly, RequirePermission, RequireRole, RequireSession } from './guards';
import { RootLayout } from './RootLayout';
import { BASE_PATH } from '@/utils/url';

const p = <T extends Record<string, React.ComponentType>>(loader: () => Promise<T>, name: keyof T) =>
  lazy(() => loader().then((m) => ({ default: m[name] as React.ComponentType })));

// Public
const DemoLanding = lazy(() => import('@/features/demo-mode/DemoLanding'));
const ForgotPassword = p(() => import('@/features/auth/PasswordPages'), 'ForgotPasswordPage');
const ResetPassword = p(() => import('@/features/auth/PasswordPages'), 'ResetPasswordPage');
const PublicPass = lazy(() => import('@/features/visitor-pass/PublicPassPage'));
const SelfRegister = lazy(() => import('@/features/self-service/SelfRegisterPage'));
const KioskLauncher = lazy(() => import('@/features/self-service/KioskLauncher'));
// Utility
const Forbidden = p(() => import('@/features/utility/UtilityPages'), 'ForbiddenPage');
const NotFound = p(() => import('@/features/utility/UtilityPages'), 'NotFoundPage');
const Offline = p(() => import('@/features/utility/UtilityPages'), 'OfflinePage');
const Maintenance = p(() => import('@/features/utility/UtilityPages'), 'MaintenancePage');
// App
const Overview = lazy(() => import('@/features/dashboard/OverviewPage'));
const Visitors = lazy(() => import('@/features/visitors/VisitorsPage'));
const VisitorProfile = lazy(() => import('@/features/visitors/VisitorProfilePage'));
const RegisterVisitor = lazy(() => import('@/features/visitors/RegisterVisitorPage'));
const History = lazy(() => import('@/features/visitors/HistoryPage'));
const PassPage = lazy(() => import('@/features/visitor-pass/PassPage'));
const Invitations = lazy(() => import('@/features/invitations/InvitationsPage'));
const InviteVisitor = lazy(() => import('@/features/invitations/InviteVisitorPage'));
const Approvals = lazy(() => import('@/features/approvals/ApprovalsPage'));
const Desk = lazy(() => import('@/features/checkin/DeskPage'));
const Expected = lazy(() => import('@/features/checkin/ExpectedPage'));
const Users = lazy(() => import('@/features/users/UsersPage'));
const UserDetail = lazy(() => import('@/features/users/UserDetailPage'));
const Departments = lazy(() => import('@/features/departments/DepartmentsPage'));
const Reports = lazy(() => import('@/features/reports/ReportsPage'));
const ActivityLogs = lazy(() => import('@/features/audit/ActivityLogsPage'));
const Settings = lazy(() => import('@/features/settings/SettingsPage'));
const Preferences = lazy(() => import('@/features/settings/PreferencesPage'));
const Notifications = lazy(() => import('@/features/notifications/NotificationsPage'));
const Profile = lazy(() => import('@/features/profile/ProfilePage'));
// Platform
const PlatformOverview = lazy(() => import('@/features/super-admin/PlatformOverview'));
const Organizations = lazy(() => import('@/features/organizations/OrganizationsPage'));
const OrganizationDetail = lazy(() => import('@/features/organizations/OrganizationDetailPage'));
const Facilities = lazy(() => import('@/features/facilities/FacilitiesPage'));
const FacilityDetail = lazy(() => import('@/features/facilities/FacilityDetailPage'));
const Roles = lazy(() => import('@/features/super-admin/RolesPage'));
const Subscriptions = lazy(() => import('@/features/super-admin/SubscriptionsPage'));
const PlatformAnalytics = lazy(() => import('@/features/super-admin/PlatformAnalytics'));
const SystemHealth = lazy(() => import('@/features/super-admin/SystemHealthPage'));
const PlatformSettings = lazy(() => import('@/features/super-admin/PlatformSettingsPage'));

const guard = (permission: Parameters<typeof RequirePermission>[0]['permission'], el: React.ReactNode) => <RequirePermission permission={permission}>{el}</RequirePermission>;

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      { path: '/', element: <Navigate to="/login" replace /> },
      { path: '/login', element: <PublicOnly><LoginPage /></PublicOnly> },
      // Password recovery needs the API, which a guest-only build does not have
      { path: '/forgot-password', element: GUEST_ONLY ? <Navigate to="/login" replace /> : <ForgotPassword /> },
      { path: '/reset-password', element: GUEST_ONLY ? <Navigate to="/login" replace /> : <ResetPassword /> },
      { path: '/demo', element: DEMO_ENABLED ? <PublicOnly><DemoLanding /></PublicOnly> : <Navigate to="/login" replace /> },
      { path: '/pass/:token', element: <PublicPass /> },
      { path: '/visit/:orgCode/:facilityCode', element: <SelfRegister /> },
      { path: '/kiosk', element: <KioskLauncher /> },
      { path: '/403', element: <Forbidden /> },
      { path: '/offline', element: <Offline /> },
      { path: '/maintenance', element: <Maintenance /> },
      {
        element: <RequireSession />,
        children: [
          {
            element: <RequireRole roles={['USER', 'ADMIN']} />,
            children: [
              {
                path: '/app',
                element: <AppShell />,
                children: [
                  { index: true, element: <Navigate to="overview" replace /> },
                  { path: 'overview', element: <Overview /> },
                  { path: 'visitors', element: guard('visitors:view', <Visitors />) },
                  { path: 'visitors/new', element: guard('visitors:create', <RegisterVisitor />) },
                  { path: 'visitors/:visitorId', element: guard('visitors:view', <VisitorProfile />) },
                  { path: 'visits/:visitId/pass', element: <PassPage /> },
                  { path: 'history', element: <History /> },
                  { path: 'invitations', element: <Invitations /> },
                  { path: 'invitations/new', element: guard('visits:create', <InviteVisitor />) },
                  { path: 'approvals', element: guard('approvals:view', <Approvals />) },
                  { path: 'desk', element: guard('checkin:view', <Desk />) },
                  { path: 'expected', element: guard('visits:view', <Expected />) },
                  { path: 'inside', element: guard('visits:view', <Expected initialTab="inside" />) },
                  { path: 'users', element: guard('users:view', <Users />) },
                  { path: 'users/:userId', element: guard('users:view', <UserDetail />) },
                  { path: 'departments', element: guard('departments:view', <Departments />) },
                  { path: 'reports', element: guard('reports:view', <Reports />) },
                  { path: 'activity', element: guard('audit:view', <ActivityLogs />) },
                  { path: 'settings', element: guard('settings:view', <Settings />) },
                  { path: 'preferences', element: <Preferences /> },
                  { path: 'notifications', element: <Notifications /> },
                  { path: 'profile', element: <Profile /> },
                  { path: '*', element: <NotFound /> },
                ],
              },
            ],
          },
          {
            element: <RequireRole roles={['SUPER_ADMIN']} />,
            children: [
              {
                path: '/platform',
                element: <AppShell />,
                children: [
                  { index: true, element: <Navigate to="overview" replace /> },
                  { path: 'overview', element: <PlatformOverview /> },
                  { path: 'organizations', element: <Organizations /> },
                  { path: 'organizations/:orgId', element: <OrganizationDetail /> },
                  { path: 'facilities', element: <Facilities /> },
                  { path: 'facilities/:facilityId', element: <FacilityDetail /> },
                  { path: 'users', element: <Users platform /> },
                  { path: 'roles', element: <Roles /> },
                  { path: 'subscriptions', element: <Subscriptions /> },
                  { path: 'analytics', element: <PlatformAnalytics /> },
                  { path: 'audit', element: <ActivityLogs platform /> },
                  { path: 'health', element: <SystemHealth /> },
                  { path: 'settings', element: <PlatformSettings /> },
                  { path: '*', element: <NotFound /> },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
], { basename: BASE_PATH || '/' });
