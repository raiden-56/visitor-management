import { Box } from '@mui/material';
import { useMemo, useState } from 'react';
import { useAppSelector } from '@/app/store';
import { BarsChart, DonutChart, TrendChart } from '@/components/charts/Charts';
import { PageHeader, Panel } from '@/components/common/Layout';
import { KpiStrip } from '@/components/common/Stats';
import { FilterSelect } from '@/components/tables/DataTable';
import { useLookups } from '@/hooks';
import { averageDuration, byPurpose, byVisitorType, dailyTrend, hourlyTraffic, periodCounts } from '@/features/reports/analytics';
import { formatDuration } from '@/features/visits/domain';

export default function PlatformAnalytics() {
  const all = useAppSelector((s) => s.workspace.visits);
  const users = useAppSelector((s) => s.workspace.users);
  const orgs = useAppSelector((s) => s.workspace.organizations);
  const l = useLookups();
  const [org, setOrg] = useState('ALL');
  const visits = useMemo(() => (org === 'ALL' ? all : all.filter((v) => v.organizationId === org)), [all, org]);
  const last30 = visits.filter((v) => Date.parse(v.expectedStart) > Date.now() - 30 * 86_400_000 && Date.parse(v.expectedStart) < Date.now());
  const p = periodCounts(visits, 30);
  const active = users.filter((u) => u.lastLoginAt && Date.parse(u.lastLoginAt) > Date.now() - 7 * 86_400_000).length;
  return (
    <>
      <PageHeader title="Platform Analytics" description="Usage across tenants. Visitor personal data is never aggregated across organizations." actions={<FilterSelect label="Organization" value={org} onChange={setOrg} options={orgs.map((o) => ({ value: o.id, label: o.name }))} width={220} />} />
      <KpiStrip items={[{ label: 'Visits (30d)', value: p.cur, delta: { value: p.delta, label: 'vs prior 30d' } }, { label: 'Weekly active users', value: active, hint: `of ${users.length} users` }, { label: 'Avg. visit duration', value: formatDuration(averageDuration(last30)) }, { label: 'Check-in rate', value: `${last30.length ? Math.round((last30.filter((v) => v.actualCheckIn).length / last30.length) * 100) : 0}%` }]} />
      <Panel title="Visitor registration trend" sx={{ mt: 5 }}>
        <TrendChart data={dailyTrend(visits, 45)} series={[{ key: 'visits', name: 'Registered' }, { key: 'attended', name: 'Attended', color: '#C9A227' }, { key: 'noShow', name: 'No-shows', color: '#B5546B' }]} height={260} />
      </Panel>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 5, mt: 5 }}>
        <Panel title="Usage by hour" subtitle="Average check-ins"><BarsChart data={hourlyTraffic(last30)} highlightMax /></Panel>
        <Panel title="Organization-wise visitors" subtitle="Last 30 days"><BarsChart data={orgs.map((o) => ({ label: o.name, value: all.filter((v) => v.organizationId === o.id && Date.parse(v.expectedStart) > Date.now() - 30 * 86_400_000).length }))} layout="vertical" color="#2F6566" /></Panel>
        <Panel title="Visitor types"><DonutChart data={byVisitorType(last30, l.visitors)} height={170} /></Panel>
        <Panel title="Visit purposes"><DonutChart data={byPurpose(last30)} height={170} /></Panel>
      </Box>
    </>
  );
}
