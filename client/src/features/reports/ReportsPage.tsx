import { Box, Button, ListItemIcon, ListItemText, Menu, MenuItem, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { Download, FileSpreadsheet, FileText, Sheet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { purposeLabel, visitStatusMeta, visitorTypeLabel } from '@/app/config/labels';
import { useAppSelector } from '@/app/store';
import { selectLookups, selectOrgDepartments, selectScopedVisits } from '@/app/store/selectors';
import { BarsChart, DonutChart, TrendChart } from '@/components/charts/Charts';
import { PageHeader, Panel } from '@/components/common/Layout';
import { KpiStrip } from '@/components/common/Stats';
import { FilterSelect } from '@/components/tables/DataTable';
import { useToast } from '@/hooks';
import type { Visit, VisitStatus, VisitorType } from '@/types';
import { exportCsv, exportExcel, exportPdf, type ExportRow } from '@/utils/export';
import { fmtDate, fmtTime, fullName } from '@/utils/format';
import { formatDuration, visitDurationMinutes } from '@/features/visits/domain';
import { averageDuration, byDepartment, byPurpose, byVisitorType, dailyTrend, frequentVisitors, hourlyTraffic } from './analytics';
import dayjs from 'dayjs';

type ReportId = 'daily' | 'weekly' | 'monthly' | 'host' | 'department' | 'purpose' | 'status' | 'checkin' | 'duration' | 'frequent' | 'rejected' | 'noshow' | 'inside' | 'incidents';

const REPORTS: { id: ReportId; label: string; description: string }[] = [
  { id: 'daily', label: 'Daily visitors', description: 'Visits per day with attendance' },
  { id: 'weekly', label: 'Weekly summary', description: 'Visits grouped by week' },
  { id: 'monthly', label: 'Monthly summary', description: 'Visits grouped by month' },
  { id: 'host', label: 'Host-wise', description: 'Visits per host employee' },
  { id: 'department', label: 'Department-wise', description: 'Visits per department' },
  { id: 'purpose', label: 'Purpose-wise', description: 'Visits per visit purpose' },
  { id: 'status', label: 'Visit status', description: 'Breakdown by outcome' },
  { id: 'checkin', label: 'Check-in / out log', description: 'Every arrival and departure' },
  { id: 'duration', label: 'Visit duration', description: 'Long-duration visits first' },
  { id: 'frequent', label: 'Frequent visitors', description: 'Most regular visitors' },
  { id: 'rejected', label: 'Rejected visits', description: 'Declined requests and reasons' },
  { id: 'noshow', label: 'No-shows', description: 'Visitors who did not arrive' },
  { id: 'inside', label: 'Currently checked in', description: 'Everyone on site now' },
  { id: 'incidents', label: 'Security incidents', description: 'Reported incidents' },
];

function group(rows: Visit[], key: (v: Visit) => string, sortKey?: (k: string) => string) {
  const m = new Map<string, Visit[]>();
  rows.forEach((v) => { const k = key(v); m.set(k, [...(m.get(k) ?? []), v]); });
  return [...m.entries()].sort((a, b) => (sortKey ? sortKey(b[0]).localeCompare(sortKey(a[0])) : b[1].length - a[1].length));
}

export default function ReportsPage() {
  const all = useAppSelector(selectScopedVisits);
  const l = useAppSelector(selectLookups);
  const depts = useAppSelector(selectOrgDepartments);
  const incidents = useAppSelector((s) => s.workspace.incidents);
  const facilities = useAppSelector((s) => s.workspace.facilities.filter((f) => f.organizationId === s.session.user?.organizationId));
  const toast = useToast();
  const [tab, setTab] = useState<'insights' | 'builder'>('insights');
  const [from, setFrom] = useState(dayjs().subtract(29, 'day').format('YYYY-MM-DD'));
  const [to, setTo] = useState(dayjs().format('YYYY-MM-DD'));
  const [dept, setDept] = useState('ALL');
  const [facility, setFacility] = useState('ALL');
  const [vtype, setVtype] = useState<VisitorType | 'ALL'>('ALL');
  const [status, setStatus] = useState<VisitStatus | 'ALL'>('ALL');
  const [report, setReport] = useState<ReportId>('daily');
  const [exportEl, setExportEl] = useState<HTMLElement | null>(null);

  const visits = useMemo(() => {
    const f = dayjs(from).startOf('day').valueOf();
    const t = dayjs(to).endOf('day').valueOf();
    return all.filter((v) => {
      const s = Date.parse(v.expectedStart);
      return s >= f && s <= t && (dept === 'ALL' || v.departmentId === dept) && (facility === 'ALL' || v.facilityId === facility) && (status === 'ALL' || v.status === status) && (vtype === 'ALL' || l.visitors[v.visitorId]?.visitorType === vtype);
    });
  }, [all, from, to, dept, facility, status, vtype, l.visitors]);

  const days = Math.max(1, dayjs(to).diff(dayjs(from), 'day') + 1);
  const attended = visits.filter((v) => v.actualCheckIn).length;

  const table: { title: string; rows: ExportRow[] } = useMemo(() => {
    const row = (v: Visit): ExportRow => ({ 'Pass no.': v.visitCode, Visitor: fullName(l.visitors[v.visitorId]), Company: l.visitors[v.visitorId]?.company ?? '', Date: fmtDate(v.expectedStart), Host: fullName(l.users[v.hostUserId]), Department: l.departments[v.departmentId]?.name ?? '', Purpose: purposeLabel[v.purpose], Status: visitStatusMeta[v.status].label });
    const summary = (entries: [string, Visit[]][], label: string): ExportRow[] => entries.map(([k, vs]) => ({ [label]: k, Visits: vs.length, Attended: vs.filter((v) => v.actualCheckIn).length, 'No-shows': vs.filter((v) => v.status === 'NO_SHOW').length, 'Avg. duration': formatDuration(averageDuration(vs)) }));
    switch (report) {
      case 'daily': return { title: 'Daily visitors', rows: summary(group(visits, (v) => dayjs(v.expectedStart).format('YYYY-MM-DD'), (k) => k), 'Date') };
      case 'weekly': return { title: 'Weekly summary', rows: summary(group(visits, (v) => `Week of ${dayjs(v.expectedStart).startOf('week').format('YYYY-MM-DD')}`, (k) => k), 'Week') };
      case 'monthly': return { title: 'Monthly summary', rows: summary(group(visits, (v) => dayjs(v.expectedStart).format('YYYY-MM'), (k) => k), 'Month') };
      case 'host': return { title: 'Host-wise visitors', rows: summary(group(visits, (v) => fullName(l.users[v.hostUserId])), 'Host') };
      case 'department': return { title: 'Department-wise visitors', rows: summary(group(visits, (v) => l.departments[v.departmentId]?.name ?? 'Other'), 'Department') };
      case 'purpose': return { title: 'Purpose-wise visitors', rows: summary(group(visits, (v) => purposeLabel[v.purpose]), 'Purpose') };
      case 'status': return { title: 'Visit status', rows: group(visits, (v) => visitStatusMeta[v.status].label).map(([k, vs]) => ({ Status: k, Visits: vs.length, Share: `${Math.round((vs.length / Math.max(1, visits.length)) * 100)}%` })) };
      case 'checkin': return { title: 'Check-in / check-out log', rows: visits.filter((v) => v.actualCheckIn).sort((a, b) => b.actualCheckIn!.localeCompare(a.actualCheckIn!)).map((v) => ({ ...row(v), 'Check-in': `${fmtDate(v.actualCheckIn)} ${fmtTime(v.actualCheckIn)}`, 'Check-out': v.actualCheckOut ? fmtTime(v.actualCheckOut) : 'On site', 'Checked in by': fullName(l.users[v.checkInBy ?? '']) })) };
      case 'duration': return { title: 'Visit duration', rows: visits.filter((v) => v.actualCheckOut).sort((a, b) => (visitDurationMinutes(b) ?? 0) - (visitDurationMinutes(a) ?? 0)).map((v) => ({ ...row(v), Duration: formatDuration(visitDurationMinutes(v)), 'Scheduled for': formatDuration(Math.round((Date.parse(v.expectedEnd) - Date.parse(v.expectedStart)) / 60_000)) })) };
      case 'frequent': return { title: 'Frequent visitors', rows: frequentVisitors(visits, l.visitors, 50).map(({ visitor, count }) => ({ Visitor: fullName(visitor), ID: visitor.visitorCode, Company: visitor.company ?? '', Type: visitorTypeLabel[visitor.visitorType], Visits: count })) };
      case 'rejected': return { title: 'Rejected visits', rows: visits.filter((v) => v.status === 'REJECTED').map((v) => ({ ...row(v), Reason: v.rejectionReason ?? '' })) };
      case 'noshow': return { title: 'No-shows', rows: visits.filter((v) => v.status === 'NO_SHOW').map(row) };
      case 'inside': return { title: 'Currently checked in', rows: all.filter((v) => v.status === 'CHECKED_IN').map((v) => ({ ...row(v), 'Checked in': fmtTime(v.actualCheckIn), 'On site for': formatDuration(visitDurationMinutes(v)) })) };
      case 'incidents': {
        const ids = new Set(visits.map((v) => v.id));
        return { title: 'Security incidents', rows: incidents.filter((i) => ids.has(i.visitId) || report === 'incidents').map((i) => { const v = all.find((x) => x.id === i.visitId); return { Date: `${fmtDate(i.createdAt)} ${fmtTime(i.createdAt)}`, Severity: i.severity, Visitor: v ? fullName(l.visitors[v.visitorId]) : '', 'Reported by': fullName(l.users[i.reportedBy]), Description: i.description }; }) };
      }
    }
  }, [report, visits, all, l, incidents]);

  const fileName = `${table.title.toLowerCase().replace(/[^a-z]+/g, '-')}-${from}-to-${to}`;
  const doExport = async (kind: 'csv' | 'xls' | 'pdf') => {
    setExportEl(null);
    if (!table.rows.length) return toast('Nothing to export for these filters', 'warning');
    if (kind === 'csv') exportCsv(table.rows, fileName);
    if (kind === 'xls') exportExcel(table.rows, fileName, table.title);
    if (kind === 'pdf') await exportPdf(table.rows, fileName, table.title, `${fmtDate(from)} – ${fmtDate(to)}`);
    toast(`${table.title} exported`);
  };

  const filters = (
    <Stack direction="row" gap={2} flexWrap="wrap" alignItems="center" sx={{ mb: 5 }}>
      <TextField type="date" size="small" label="From" value={from} onChange={(e) => setFrom(e.target.value)} InputLabelProps={{ shrink: true }} sx={{ width: 160 }} />
      <TextField type="date" size="small" label="To" value={to} onChange={(e) => setTo(e.target.value)} InputLabelProps={{ shrink: true }} sx={{ width: 160 }} />
      {[7, 30, 90].map((d) => (
        <Button key={d} size="small" variant={days === d && to === dayjs().format('YYYY-MM-DD') ? 'contained' : 'outlined'} color={days === d ? 'secondary' : undefined} onClick={() => { setFrom(dayjs().subtract(d - 1, 'day').format('YYYY-MM-DD')); setTo(dayjs().format('YYYY-MM-DD')); }}>{d}d</Button>
      ))}
      <FilterSelect label="Department" value={dept} onChange={setDept} options={depts.map((d) => ({ value: d.id, label: d.name }))} width={180} />
      {facilities.length > 1 && <FilterSelect label="Facility" value={facility} onChange={setFacility} options={facilities.map((f) => ({ value: f.id, label: f.name }))} width={180} />}
      <FilterSelect label="Type" value={vtype} onChange={setVtype} options={Object.entries(visitorTypeLabel).map(([value, label]) => ({ value: value as VisitorType, label }))} />
      <FilterSelect label="Status" value={status} onChange={setStatus} options={Object.entries(visitStatusMeta).map(([value, m]) => ({ value: value as VisitStatus, label: m.label }))} />
    </Stack>
  );

  return (
    <>
      <PageHeader title="Reports & Analytics" description="Insights and exportable reports for your facility." />
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 5 }}>
        <Tab value="insights" label="Insights" />
        <Tab value="builder" label="Report builder" />
      </Tabs>
      {filters}
      {tab === 'insights' ? (
        <Stack gap={5}>
          <KpiStrip items={[{ label: 'Visits in range', value: visits.length }, { label: 'Attended', value: attended, hint: `${visits.length ? Math.round((attended / visits.length) * 100) : 0}% attendance` }, { label: 'Avg. per day', value: Math.round((visits.length / days) * 10) / 10 }, { label: 'Avg. duration', value: formatDuration(averageDuration(visits)) }]} />
          <Panel title="Visitor trend"><TrendChart data={dailyTrend(visits, Math.min(days, 90), dayjs(to).endOf('day'))} series={[{ key: 'visits', name: 'Scheduled' }, { key: 'attended', name: 'Attended', color: '#C9A227' }, { key: 'noShow', name: 'No-shows', color: '#B5546B' }]} height={260} /></Panel>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 5 }}>
            <Panel title="Peak hours" subtitle="Average check-ins per hour"><BarsChart data={hourlyTraffic(visits)} highlightMax /></Panel>
            <Panel title="By visitor type"><DonutChart data={byVisitorType(visits, l.visitors)} height={170} /></Panel>
            <Panel title="By department"><BarsChart data={byDepartment(visits, l.departments)} layout="vertical" color="#2F6566" /></Panel>
            <Panel title="By purpose"><BarsChart data={byPurpose(visits)} layout="vertical" color="#9C5B3B" /></Panel>
          </Box>
        </Stack>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '280px minmax(0,1fr)' }, gap: 5, alignItems: 'start' }}>
          <Panel padded={false}>
            <Box component="nav" aria-label="Reports">
              {REPORTS.map((r) => (
                <Box key={r.id} component="button" onClick={() => setReport(r.id)} aria-current={report === r.id} sx={{ all: 'unset', boxSizing: 'border-box', display: 'block', width: '100%', px: 5, py: 3, cursor: 'pointer', borderLeft: '3px solid', borderLeftColor: report === r.id ? 'primary.main' : 'transparent', bgcolor: report === r.id ? 'surface.sunken' : 'transparent', '&:hover': { bgcolor: 'surface.sunken' }, '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: -2 } }}>
                  <Typography variant="body2" fontWeight={600}>{r.label}</Typography>
                  <Typography variant="caption" color="text.secondary">{r.description}</Typography>
                </Box>
              ))}
            </Box>
          </Panel>
          <Panel title={table.title} subtitle={`${fmtDate(from)} – ${fmtDate(to)} · ${table.rows.length} rows`} action={<Button variant="contained" size="small" startIcon={<Download size={15} />} onClick={(e) => setExportEl(e.currentTarget)}>Export</Button>} padded={false}>
            <Box sx={{ overflowX: 'auto', maxHeight: 560 }}>
              {table.rows.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ p: 5 }}>No data for the selected filters.</Typography>
              ) : (
                <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, '& th': { textAlign: 'left', fontWeight: 600, color: 'text.secondary', fontSize: 12, px: 4, py: 2.5, position: 'sticky', top: 0, bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider', whiteSpace: 'nowrap' }, '& td': { px: 4, py: 2.5, borderBottom: 1, borderColor: 'divider', whiteSpace: 'nowrap' } }}>
                  <thead><tr>{Object.keys(table.rows[0]).map((h) => <th key={h}>{h}</th>)}</tr></thead>
                  <tbody>{table.rows.slice(0, 300).map((r, i) => <tr key={i}>{Object.values(r).map((v, j) => <td key={j} className="tabular">{v}</td>)}</tr>)}</tbody>
                </Box>
              )}
            </Box>
          </Panel>
        </Box>
      )}
      <Menu anchorEl={exportEl} open={!!exportEl} onClose={() => setExportEl(null)}>
        <MenuItem onClick={() => doExport('csv')}><ListItemIcon><FileText size={16} /></ListItemIcon><ListItemText>CSV</ListItemText></MenuItem>
        <MenuItem onClick={() => doExport('xls')}><ListItemIcon><FileSpreadsheet size={16} /></ListItemIcon><ListItemText>Excel</ListItemText></MenuItem>
        <MenuItem onClick={() => doExport('pdf')}><ListItemIcon><Sheet size={16} /></ListItemIcon><ListItemText>PDF</ListItemText></MenuItem>
      </Menu>
    </>
  );
}
