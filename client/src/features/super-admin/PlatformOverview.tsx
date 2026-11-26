import { Box, Button, Stack, Typography } from '@mui/material';
import { Activity, ArrowRight, Building, Building2, CreditCard, Plus, Users, UsersRound } from 'lucide-react';
import { useMemo } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { useAppSelector } from '@/app/store';
import { PLANS, formatINR } from '@/app/config/plans';
import { ActivityTimeline } from '@/components/common/ActivityTimeline';
import { PersonAvatar } from '@/components/common/Avatars';
import { Panel } from '@/components/common/Layout';
import { KpiStrip, Meter } from '@/components/common/Stats';
import { Badge, EntityStatusBadge } from '@/components/common/StatusBadge';
import { BarsChart, DonutChart, TrendChart } from '@/components/charts/Charts';
import { useLookups } from '@/hooks';
import { dailyTrend, periodCounts } from '@/features/reports/analytics';
import { actorName } from '@/utils/format';
import { palette, font } from '@/theme/tokens';
import dayjs from 'dayjs';

export default function PlatformOverview() {
  const w = useAppSelector((s) => s.workspace);
  const l = useLookups();
  const navigate = useNavigate();

  const m = useMemo(() => {
    const activeUsers = w.users.filter((u) => u.status === 'ACTIVE');
    const activeOrgs = w.organizations.filter((o) => o.status === 'ACTIVE');
    const newOrgs = w.organizations.filter((o) => Date.parse(o.createdAt) > Date.now() - 90 * 86_400_000);
    const mrr = activeOrgs.reduce((s, o) => s + PLANS[o.plan].priceMonthly, 0);
    const byOrg = w.organizations.map((o) => ({ label: o.code, value: w.visits.filter((v) => v.organizationId === o.id && Date.parse(v.expectedStart) > Date.now() - 30 * 86_400_000).length }));
    // Cumulative organization growth by month (from createdAt)
    const months = Array.from({ length: 12 }, (_, i) => dayjs().subtract(11 - i, 'month'));
    const growth = months.map((mo) => ({ label: mo.format('MMM'), orgs: w.organizations.filter((o) => dayjs(o.createdAt).isBefore(mo.endOf('month'))).length, users: w.users.filter((u) => dayjs(u.createdAt).isBefore(mo.endOf('month'))).length }));
    return { activeUsers, activeOrgs, newOrgs, mrr, byOrg, growth, visits30: periodCounts(w.visits, 30) };
  }, [w]);

  const recent = w.auditLogs.slice(0, 8);

  return (
    <Box>
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'flex-end' }} gap={4} sx={{ mb: 7 }}>
        <Box>
          <Typography sx={{ fontFamily: font.mono, fontSize: 12, color: 'primary.main' }}>Platform console</Typography>
          <Typography variant="h2" sx={{ fontSize: { xs: 28, md: 34 }, mt: 1 }}>Platform overview</Typography>
        </Box>
        <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => navigate('/platform/organizations', { state: { create: true } })}>New organization</Button>
      </Stack>

      <KpiStrip
        items={[
          { label: 'Organizations', value: w.organizations.length, icon: Building2, hint: `${m.activeOrgs.length} active · ${m.newOrgs.length} new in 90d`, to: '/platform/organizations' },
          { label: 'Facilities', value: w.facilities.length, icon: Building, hint: `${w.facilities.filter((f) => f.status === 'ACTIVE').length} active`, to: '/platform/facilities' },
          { label: 'Users', value: w.users.length, icon: Users, hint: `${m.activeUsers.length} active · ${w.users.length - m.activeUsers.length} inactive`, to: '/platform/users' },
          { label: 'Visitors (30d)', value: m.visits30.cur, icon: UsersRound, delta: { value: m.visits30.delta, label: 'vs prior 30d' }, to: '/platform/analytics' },
        ]}
      />

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0,2fr) minmax(0,1fr)' }, gap: 5, mt: 5 }}>
        <Panel title="Visitor registrations" subtitle="All tenants, last 30 days">
          <TrendChart data={dailyTrend(w.visits, 30)} series={[{ key: 'visits', name: 'Visits' }, { key: 'attended', name: 'Attended', color: '#C9A227' }]} height={250} />
        </Panel>
        <Box sx={{ borderRadius: '14px', bgcolor: palette.deepGreen, color: '#F7F7F3', p: 5, display: 'flex', flexDirection: 'column' }}>
          <Stack direction="row" alignItems="center" gap={2}><CreditCard size={16} color={palette.lime} /><Typography variant="subtitle2" sx={{ color: '#fff' }}>Active subscriptions</Typography></Stack>
          <Typography sx={{ fontSize: 34, fontWeight: 650, letterSpacing: '-0.03em', mt: 3, color: '#fff' }} className="tabular">{formatINR(m.mrr)}<Typography component="span" sx={{ fontSize: 14, color: 'rgba(255,255,255,.6)', ml: 1 }}>/ month</Typography></Typography>
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,.6)' }}>List-price recurring revenue across {m.activeOrgs.length} active organizations</Typography>
          <Stack gap={3} sx={{ mt: 5 }}>
            {(Object.keys(PLANS) as (keyof typeof PLANS)[]).map((p) => {
              const n = w.organizations.filter((o) => o.plan === p).length;
              return (
                <Box key={p}>
                  <Stack direction="row" justifyContent="space-between"><Typography variant="caption" sx={{ color: 'rgba(255,255,255,.8)' }}>{PLANS[p].name}</Typography><Typography variant="caption" sx={{ color: '#fff' }} className="tabular">{n}</Typography></Stack>
                  <Box sx={{ mt: 1 }}><Meter value={n} max={w.organizations.length} color={palette.lime} /></Box>
                </Box>
              );
            })}
          </Stack>
          <Button component={RouterLink} to="/platform/subscriptions" endIcon={<ArrowRight size={14} />} sx={{ mt: 'auto', pt: 5, color: palette.lime, alignSelf: 'flex-start' }}>Manage plans</Button>
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr', lg: '1.2fr 1fr 1fr' }, gap: 5, mt: 5 }}>
        <Panel title="Platform growth" subtitle="Cumulative, last 12 months">
          <TrendChart data={m.growth} series={[{ key: 'users', name: 'Users', color: '#4C8C8C' }, { key: 'orgs', name: 'Organizations' }]} height={220} />
        </Panel>
        <Panel title="Visitors by organization" subtitle="Last 30 days"><BarsChart data={m.byOrg} height={220} highlightMax /></Panel>
        <Panel title="Organization status">
          <DonutChart data={[{ label: 'Active', value: m.activeOrgs.length }, { label: 'Suspended', value: w.organizations.filter((o) => o.status === 'SUSPENDED').length }, { label: 'Inactive', value: w.organizations.filter((o) => o.status === 'INACTIVE').length }].filter((d) => d.value)} height={150} centerLabel="tenants" />
        </Panel>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0,1.3fr) minmax(0,1fr)' }, gap: 5, mt: 5 }}>
        <Panel title="Organizations" action={<Button size="small" component={RouterLink} to="/platform/organizations" endIcon={<ArrowRight size={14} />}>All</Button>} padded={false}>
          {w.organizations.map((o) => (
            <Stack key={o.id} direction="row" alignItems="center" gap={3} component={RouterLink} to={`/platform/organizations/${o.id}`} sx={{ px: 5, py: 3, borderTop: 1, borderColor: 'divider', textDecoration: 'none', color: 'inherit', '&:hover': { bgcolor: 'surface.sunken' } }}>
              <Box sx={{ width: 34, height: 34, borderRadius: '9px', bgcolor: o.brandColor, color: '#fff', display: 'grid', placeItems: 'center', fontSize: 11, fontWeight: 700, fontFamily: font.mono }}>{o.code}</Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2" fontWeight={600} noWrap>{o.name}</Typography>
                <Typography variant="caption" color="text.secondary">{o.city} · {w.facilities.filter((f) => f.organizationId === o.id).length} facilities · {w.users.filter((u) => u.organizationId === o.id).length} users</Typography>
              </Box>
              <Badge tone="neutral" dot={false} size="xs">{PLANS[o.plan].name}</Badge>
              <EntityStatusBadge status={o.status} />
            </Stack>
          ))}
        </Panel>
        <Panel title="Recent platform activity" action={<Button size="small" component={RouterLink} to="/platform/audit" startIcon={<Activity size={14} />}>Audit</Button>}>
          <ActivityTimeline dense items={recent.map((a) => ({ id: a.id, title: <Stack direction="row" gap={1.5} alignItems="center" component="span"><PersonAvatar name={actorName(a.userId, l.users)} size={18} /><span><b>{actorName(a.userId, l.users)}</b> {a.description}</span></Stack>, at: a.createdAt, meta: a.organizationId ? l.organizations[a.organizationId]?.code : 'Platform' }))} />
        </Panel>
      </Box>
    </Box>
  );
}
