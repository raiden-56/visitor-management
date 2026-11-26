import { Box, Button, Stack, Tab, Tabs, Typography } from '@mui/material';
import { Ban, Building2, CheckCircle2, Pencil, Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { PLANS, formatINR } from '@/app/config/plans';
import { UserAvatar } from '@/components/common/Avatars';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { DetailList, PageHeader, Panel } from '@/components/common/Layout';
import { EmptyState } from '@/components/common/States';
import { KpiStrip, Meter } from '@/components/common/Stats';
import { Badge, EntityStatusBadge } from '@/components/common/StatusBadge';
import { TrendChart } from '@/components/charts/Charts';
import { useAsyncAction } from '@/hooks';
import { deleteOrganization, setOrganizationStatus } from '@/services/actions';
import { dailyTrend } from '@/features/reports/analytics';
import { blankUser, UserDialog } from '@/features/users/UserDialog';
import { fmtDate, fromNow } from '@/utils/format';
import { font } from '@/theme/tokens';
import type { User } from '@/types';
import { OrganizationDialog } from './OrganizationDialog';

export default function OrganizationDetailPage() {
  const { orgId } = useParams();
  const w = useAppSelector((s) => s.workspace);
  const org = w.organizations.find((o) => o.id === orgId);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { run } = useAsyncAction();
  const { confirm, dialog } = useConfirm();
  const [tab, setTab] = useState(0);
  const [edit, setEdit] = useState(false);
  const [newUser, setNewUser] = useState<User | null>(null);
  if (!org) return <EmptyState icon={Building2} title="Organization not found" action={<Button component={RouterLink} to="/platform/organizations" variant="outlined">All organizations</Button>} />;

  const facilities = w.facilities.filter((f) => f.organizationId === org.id);
  const users = w.users.filter((u) => u.organizationId === org.id);
  const visits = w.visits.filter((v) => v.organizationId === org.id);
  const admins = users.filter((u) => u.role === 'ADMIN');
  const plan = PLANS[org.plan];
  const month = visits.filter((v) => Date.parse(v.expectedStart) > Date.now() - 30 * 86_400_000).length;

  const toggle = async () => {
    const suspend = org.status === 'ACTIVE';
    const r = await confirm({ title: suspend ? `Suspend ${org.name}?` : `Reactivate ${org.name}?`, description: suspend ? 'All users of this organization are signed out and cannot sign in. Visitor passes stop validating. Data is kept.' : 'Users can sign in again and passes validate.', confirmLabel: suspend ? 'Suspend' : 'Reactivate', tone: suspend ? 'danger' : 'primary', reason: suspend ? { label: 'Reason', required: true, options: ['Subscription lapsed', 'Customer request', 'Security concern', 'Terms violation'] } : undefined });
    if (r === null) return;
    await run(() => dispatch(setOrganizationStatus(org.id, suspend ? 'SUSPENDED' : 'ACTIVE')), suspend ? 'Organization suspended' : 'Organization reactivated');
  };

  return (
    <>
      <PageHeader crumbs={[{ label: 'Organizations', to: '/platform/organizations' }, { label: org.name }]} />
      <Panel sx={{ mb: 5 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} gap={5} alignItems={{ md: 'center' }}>
          <Box sx={{ width: 64, height: 64, borderRadius: '14px', bgcolor: org.brandColor, color: '#fff', display: 'grid', placeItems: 'center', fontFamily: font.mono, fontWeight: 700 }}>{org.code}</Box>
          <Box sx={{ flex: 1 }}>
            <Stack direction="row" gap={2} alignItems="center" flexWrap="wrap"><Typography variant="h3" component="h1">{org.name}</Typography><EntityStatusBadge status={org.status} /><Badge tone="neutral" dot={false}>{plan.name}</Badge></Stack>
            <Typography color="text.secondary">{org.industry} · {org.city} · since {fmtDate(org.createdAt)}</Typography>
          </Box>
          <Stack direction="row" gap={2} flexWrap="wrap">
            <Button variant="outlined" startIcon={<Pencil size={15} />} onClick={() => setEdit(true)}>Edit</Button>
            <Button variant="outlined" color={org.status === 'ACTIVE' ? 'error' : 'primary'} startIcon={org.status === 'ACTIVE' ? <Ban size={15} /> : <CheckCircle2 size={15} />} onClick={toggle}>{org.status === 'ACTIVE' ? 'Suspend' : 'Activate'}</Button>
          </Stack>
        </Stack>
      </Panel>
      <KpiStrip items={[{ label: 'Facilities', value: facilities.length }, { label: 'Users', value: users.length, hint: `limit ${plan.limits.users >= 100000 ? 'unlimited' : plan.limits.users}` }, { label: 'Visits (30d)', value: month, hint: `limit ${plan.limits.visitorsPerMonth >= 1e6 ? 'unlimited' : plan.limits.visitorsPerMonth.toLocaleString()}` }, { label: 'Renews', value: fmtDate(org.renewsAt) }]} />
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ my: 5 }}>
        <Tab label="Overview" />
        <Tab label={`Facilities (${facilities.length})`} />
        <Tab label={`Users (${users.length})`} />
      </Tabs>
      {tab === 0 && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.4fr 1fr' }, gap: 5 }}>
          <Panel title="Visitor volume" subtitle="Last 30 days"><TrendChart data={dailyTrend(visits, 30)} series={[{ key: 'visits', name: 'Visits' }]} height={220} /></Panel>
          <Stack gap={5}>
            <Panel title="Details"><DetailList items={[{ label: 'Contact email', value: org.contactEmail }, { label: 'Contact number', value: org.contactPhone }, { label: 'Address', value: org.address }, { label: 'Plan price', value: `${formatINR(plan.priceMonthly)}/mo` }]} /></Panel>
            <Panel title="Plan usage">
              {[['Users', users.length, plan.limits.users], ['Facilities', facilities.length, plan.limits.facilities], ['Visits this month', month, plan.limits.visitorsPerMonth]].map(([l, v, max]) => (
                <Box key={l as string} sx={{ mb: 4 }}><Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}><Typography variant="caption">{l}</Typography><Typography variant="caption" className="tabular">{v} / {(max as number) >= 100000 ? '∞' : (max as number).toLocaleString()}</Typography></Stack><Meter value={v as number} max={max as number} color={(v as number) / (max as number) > 0.85 ? 'warning.main' : 'primary.main'} /></Box>
              ))}
            </Panel>
            <Panel title="Organization admins" action={<Button size="small" startIcon={<UserPlus size={14} />} onClick={() => setNewUser({ ...blankUser(org.id, facilities[0]?.id), role: 'ADMIN' })}>Assign</Button>}>
              {admins.length ? admins.map((a) => <Stack key={a.id} direction="row" gap={3} alignItems="center" sx={{ py: 1.5 }}><UserAvatar user={a} size={28} /><Box><Typography variant="body2" fontWeight={550}>{a.firstName} {a.lastName}</Typography><Typography variant="caption" color="text.secondary">{a.email}</Typography></Box></Stack>) : <Typography variant="body2" color="text.secondary">No admins assigned.</Typography>}
            </Panel>
            <Panel title="Danger zone" sx={{ borderColor: 'rgba(201,74,67,.35)' }}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Deleting removes all facilities, users, visitors and visit history for this organization. This cannot be undone.</Typography>
              <Button color="error" variant="outlined" startIcon={<Trash2 size={15} />} onClick={async () => { const r = await confirm({ title: `Delete ${org.name}?`, description: `${users.length} users, ${facilities.length} facilities and ${visits.length} visits will be permanently deleted.`, confirmLabel: 'Delete organization', tone: 'danger', typeToConfirm: org.code }); if (r === null) return; const ok = await run(() => dispatch(deleteOrganization(org.id)), 'Organization deleted'); if (ok !== undefined) navigate('/platform/organizations'); }}>Delete organization</Button>
            </Panel>
          </Stack>
        </Box>
      )}
      {tab === 1 && (
        <Panel padded={false}>
          {facilities.length ? facilities.map((f) => (
            <Stack key={f.id} direction="row" alignItems="center" gap={4} component={RouterLink} to={`/platform/facilities/${f.id}`} sx={{ px: 5, py: 3.5, borderTop: 1, borderColor: 'divider', textDecoration: 'none', color: 'inherit', '&:hover': { bgcolor: 'surface.sunken' } }}>
              <Typography sx={{ fontFamily: font.mono, fontSize: 12, width: 72 }}>{f.code}</Typography>
              <Box sx={{ flex: 1 }}><Typography variant="body2" fontWeight={600}>{f.name}</Typography><Typography variant="caption" color="text.secondary">{f.address}</Typography></Box>
              <EntityStatusBadge status={f.status} />
            </Stack>
          )) : <EmptyState icon={Building2} title="No facilities" compact />}
        </Panel>
      )}
      {tab === 2 && (
        <Panel padded={false}>
          {users.map((u) => (
            <Stack key={u.id} direction="row" alignItems="center" gap={3} sx={{ px: 5, py: 3, borderTop: 1, borderColor: 'divider' }}>
              <UserAvatar user={u} size={30} />
              <Box sx={{ flex: 1, minWidth: 0 }}><Typography variant="body2" fontWeight={600}>{u.firstName} {u.lastName}</Typography><Typography variant="caption" color="text.secondary">{u.email}</Typography></Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'none', sm: 'block' } }}>{u.lastLoginAt ? fromNow(u.lastLoginAt) : 'Never signed in'}</Typography>
              <Badge tone="neutral" dot={false} size="xs">{u.role.replace('CUSTOM_', '').replace('_', ' ').toLowerCase()}</Badge>
              <EntityStatusBadge status={u.status} />
            </Stack>
          ))}
        </Panel>
      )}
      <OrganizationDialog org={edit ? org : null} onClose={() => setEdit(false)} />
      <UserDialog user={newUser} onClose={() => setNewUser(null)} platform />
      {dialog}
    </>
  );
}
