import { lazy } from 'react';
import { useSessionUser } from '@/hooks';

const UserDashboard = lazy(() => import('./UserDashboard'));
const AdminDashboard = lazy(() => import('./AdminDashboard'));

export default function OverviewPage() {
  const user = useSessionUser();
  return user?.baseRole === 'USER' ? <UserDashboard /> : <AdminDashboard />;
}
