import { Box, Button, Stack, Typography } from '@mui/material';
import { Pencil, UserX } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { useAppSelector } from '@/app/store';
import { selectRoles } from '@/app/store/selectors';
import { ActivityTimeline } from '@/components/common/ActivityTimeline';
import { UserAvatar } from '@/components/common/Avatars';
import { DetailList, PageHeader, Panel } from '@/components/common/Layout';
import { EmptyState } from '@/components/common/States';
import { KpiStrip } from '@/components/common/Stats';
import { Badge, EntityStatusBadge } from '@/components/common/StatusBadge';
import { useCan, useLookups } from '@/hooks';
import { VisitTable } from '@/features/visits/VisitTable';
import { fmtDate, fromNow } from '@/utils/format';
import { UserDialog } from './UserDialog';
import type { Visit } from '@/types';

export default function UserDetailPage() {
  const { userId } = useParams();
  const user = useAppSelector((s) => s.workspace.users.find((u) => u.id === userId));
  const roles = useAppSelector(selectRoles);
  const visits = useAppSelector((s) => s.workspace.visits.filter((v) => v.hostUserId === userId));
  const logs = useAppSelector((s) => s.workspace.auditLogs.filter((a) => a.userId === userId).slice(0, 25));
  const l = useLookups();
  const canEdit = useCan('users:edit');
  const [edit, setEdit] = useState(false);
  const filter = useMemo(() => (v: Visit) => v.hostUserId === userId, [userId]);
  if (!user) return <EmptyState icon={UserX} title="User not found" action={<Button component={RouterLink} to="/app/users" variant="outlined">Back to users</Button>} />;
  const role = roles.find((r) => r.id === user.role);

  return (
    <>
      <PageHeader crumbs={[{ label: 'Users', to: '/app/users' }, { label: `${user.firstName} ${user.lastName}` }]} />
      <Panel sx={{ mb: 5 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} gap={5} alignItems={{ sm: 'center' }}>
          <UserAvatar user={user} size={72} />
          <Box sx={{ flex: 1 }}>
            <Stack direction="row" gap={2} alignItems="center" flexWrap="wrap">
              <Typography variant="h3" component="h1">{user.firstName} {user.lastName}</Typography>
              <EntityStatusBadge status={user.status} />
              <Badge tone="info" dot={false}>{role?.name ?? user.role}</Badge>
            </Stack>
            <Typography color="text.secondary">{user.designation} · {user.departmentId ? l.departments[user.departmentId]?.name : 'No department'}</Typography>
          </Box>
          {canEdit && <Button variant="outlined" startIcon={<Pencil size={15} />} onClick={() => setEdit(true)}>Edit</Button>}
        </Stack>
      </Panel>
      <KpiStrip
        items={[
          { label: 'Visits hosted', value: visits.length },
          { label: 'This month', value: visits.filter((v) => new Date(v.expectedStart).getMonth() === new Date().getMonth()).length },
          { label: 'Pending approval', value: visits.filter((v) => v.status === 'PENDING_APPROVAL').length },
          { label: 'Last sign-in', value: user.lastLoginAt ? fromNow(user.lastLoginAt) : 'Never' },
        ]}
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 5, mt: 5 }}>
        <Panel title="Details">
          <DetailList items={[{ label: 'Email', value: user.email }, { label: 'Phone', value: user.phone }, { label: 'Facility', value: user.facilityId ? l.facilities[user.facilityId]?.name : '—' }, { label: 'Member since', value: fmtDate(user.createdAt) }, { label: 'Role description', value: role?.description }]} />
        </Panel>
        <Panel title="User activity">
          {logs.length ? <ActivityTimeline dense items={logs.map((a) => ({ id: a.id, title: a.description, at: a.createdAt, meta: a.ipAddress }))} /> : <Typography variant="body2" color="text.secondary">No recorded activity.</Typography>}
        </Panel>
      </Box>
      <Typography variant="h5" sx={{ mt: 8, mb: 4 }}>Visits hosted</Typography>
      <VisitTable filter={filter} exportName={`visits-${user.lastName.toLowerCase()}`} empty={{ icon: UserX, title: 'No visits hosted yet' }} />
      <UserDialog user={edit ? user : null} onClose={() => setEdit(false)} />
    </>
  );
}
