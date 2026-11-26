import { Box, Button, Stack, Typography } from '@mui/material';
import { Building, Pencil } from 'lucide-react';
import { useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { useAppSelector } from '@/app/store';
import { DetailList, PageHeader, Panel } from '@/components/common/Layout';
import { EmptyState } from '@/components/common/States';
import { KpiStrip } from '@/components/common/Stats';
import { EntityStatusBadge } from '@/components/common/StatusBadge';
import { BarsChart, TrendChart } from '@/components/charts/Charts';
import { useLookups } from '@/hooks';
import { averageDuration, dailyTrend, hourlyTraffic } from '@/features/reports/analytics';
import { formatDuration } from '@/features/visits/domain';
import { fmtDate, fullName } from '@/utils/format';
import { FacilityDialog } from './FacilitiesPage';

export default function FacilityDetailPage() {
  const { facilityId } = useParams();
  const facility = useAppSelector((s) => s.workspace.facilities.find((f) => f.id === facilityId));
  const visits = useAppSelector((s) => s.workspace.visits.filter((v) => v.facilityId === facilityId));
  const users = useAppSelector((s) => s.workspace.users.filter((u) => u.facilityId === facilityId));
  const l = useLookups();
  const [edit, setEdit] = useState(false);
  if (!facility) return <EmptyState icon={Building} title="Facility not found" action={<Button component={RouterLink} to="/platform/facilities" variant="outlined">All facilities</Button>} />;
  const last30 = visits.filter((v) => Date.parse(v.expectedStart) > Date.now() - 30 * 86_400_000 && Date.parse(v.expectedStart) < Date.now());
  return (
    <>
      <PageHeader
        crumbs={[{ label: 'Facilities', to: '/platform/facilities' }, { label: facility.name }]}
        title={<Stack direction="row" gap={2} alignItems="center" component="span">{facility.name} <EntityStatusBadge status={facility.status} /></Stack>}
        description={`${l.organizations[facility.organizationId]?.name} · ${facility.address}`}
        actions={<Button variant="outlined" startIcon={<Pencil size={15} />} onClick={() => setEdit(true)}>Edit</Button>}
      />
      <KpiStrip items={[{ label: 'On site now', value: visits.filter((v) => v.status === 'CHECKED_IN').length }, { label: 'Visits (30d)', value: last30.length }, { label: 'Avg. duration', value: formatDuration(averageDuration(last30)) }, { label: 'Staff', value: users.length }]} />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.4fr 1fr' }, gap: 5, mt: 5 }}>
        <Panel title="Visitor volume"><TrendChart data={dailyTrend(visits, 30)} series={[{ key: 'visits', name: 'Visits' }, { key: 'attended', name: 'Attended', color: '#C9A227' }]} height={220} /></Panel>
        <Panel title="Details"><DetailList items={[{ label: 'Code', value: facility.code, mono: true }, { label: 'Time zone', value: facility.timezone }, { label: 'Working hours', value: `${facility.workingHours.start}–${facility.workingHours.end} · ${facility.workingHours.days}` }, { label: 'Contact', value: facility.contactPhone }, { label: 'Administrator', value: facility.adminUserId ? fullName(l.users[facility.adminUserId]) : 'Unassigned' }, { label: 'Created', value: fmtDate(facility.createdAt) }]} /></Panel>
        <Panel title="Peak hours" sx={{ gridColumn: { lg: 'span 2' } }}><BarsChart data={hourlyTraffic(last30)} highlightMax height={200} /></Panel>
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 5 }}>Visitor policies for this facility are managed by the organization admin under Settings.</Typography>
      <FacilityDialog facility={edit ? facility : null} onClose={() => setEdit(false)} />
    </>
  );
}
