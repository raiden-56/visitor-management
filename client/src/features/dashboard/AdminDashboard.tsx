import { Box, Button, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { ArrowRight, CalendarClock, ClipboardCheck, DoorOpen, Timer, UserPlus, Users, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { useAppSelector } from '@/app/store';
import { selectLookups, selectPendingApprovals, selectScopedVisits } from '@/app/store/selectors';
import { purposeLabel } from '@/app/config/labels';
import { ActivityTimeline } from '@/components/common/ActivityTimeline';
import { VisitorAvatar } from '@/components/common/Avatars';
import { Panel } from '@/components/common/Layout';
import { EmptyState } from '@/components/common/States';
import { KpiStrip } from '@/components/common/Stats';
import { Badge, VisitStatusBadge } from '@/components/common/StatusBadge';
import { BarsChart, DonutChart, TrendChart } from '@/components/charts/Charts';
import { useNow, useSessionUser } from '@/hooks';
import { averageDuration, byDepartment, byPurpose, dailyTrend, frequentVisitors, hourlyTraffic, pctChange } from '@/features/reports/analytics';
import { formatDuration } from '@/features/visits/domain';
import { useVisitActions } from '@/features/visits/useVisitActions';
import { actorName, fmtTime, fullName, isToday } from '@/utils/format';
import dayjs from 'dayjs';

export default function AdminDashboard() {
  const user = useSessionUser()!;
  const visits = useAppSelector(selectScopedVisits);
  const pending = useAppSelector(selectPendingApprovals);
  const l = useAppSelector(selectLookups);
  const audit = useAppSelector((s) => s.workspace.auditLogs.filter((a) => a.organizationId === user.organizationId).slice(0, 8));
  const navigate = useNavigate();
  const va = useVisitActions();
  const now = useNow(60_000);
  const [range, setRange] = useState<14 | 30>(14);

  const m = useMemo(() => {
    const today = visits.filter((v) => isToday(v.expectedStart));
    const yesterday = visits.filter((v) => dayjs(v.expectedStart).isSame(dayjs().subtract(1, 'day'), 'day'));
    const attendedToday = today.filter((v) => v.status === 'CHECKED_IN' || v.status === 'CHECKED_OUT').length;
    const attendedYesterday = yesterday.filter((v) => v.status === 'CHECKED_IN' || v.status === 'CHECKED_OUT').length;
    const last30 = visits.filter((v) => Date.parse(v.expectedStart) > now - 30 * 86_400_000 && Date.parse(v.expectedStart) < now);
    return {
      today,
      attendedToday,
      deltaToday: pctChange(attendedToday, attendedYesterday),
      inside: visits.filter((v) => v.status === 'CHECKED_IN'),
      expected: today.filter((v) => ['APPROVED', 'INVITED', 'PENDING_APPROVAL'].includes(v.status) && Date.parse(v.expectedEnd) > now),
      rejected30: last30.filter((v) => v.status === 'REJECTED').length,
      avg: averageDuration(last30),
      last30,
    };
  }, [visits, now]);

  const trend = useMemo(() => dailyTrend(visits, range), [visits, range]);
  const hourly = useMemo(() => hourlyTraffic(m.last30), [m.last30]);
  const purposes = useMemo(() => byPurpose(m.last30).slice(0, 6), [m.last30]);
  const depts = useMemo(() => byDepartment(m.last30, l.departments), [m.last30, l.departments]);
  const frequent = useMemo(() => frequentVisitors(visits, l.visitors, 5), [visits, l.visitors]);
  const peak = hourly.reduce((a, b) => (b.value > a.value ? b : a), hourly[0]);

  return (
    <Box>
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'flex-end' }} gap={4} sx={{ mb: 7 }}>
        <Box>
          <Typography variant="body2" color="text.secondary">{l.facilities[user.facilityId ?? '']?.name} · {dayjs().format('dddd, D MMMM')}</Typography>
          <Typography variant="h2" sx={{ fontSize: { xs: 28, md: 34 }, mt: 1 }}>Overview</Typography>
        </Box>
        <Stack direction="row" gap={2}>
          <Button variant="outlined" startIcon={<DoorOpen size={16} />} onClick={() => navigate('/app/desk')}>Reception desk</Button>
          <Button variant="contained" startIcon={<UserPlus size={16} />} onClick={() => navigate('/app/visitors/new')}>Register visitor</Button>
        </Stack>
      </Stack>

      <KpiStrip
        items={[
          { label: 'Visitors today', value: m.attendedToday, icon: Users, delta: { value: m.deltaToday, label: 'vs yesterday' }, to: '/app/visitors' },
          { label: 'Currently inside', value: m.inside.length, icon: DoorOpen, accent: m.inside.length > 0, to: '/app/inside', hint: m.inside.length ? `Longest ${formatDuration(Math.max(...m.inside.map((v) => Math.round((now - Date.parse(v.actualCheckIn!)) / 60_000))))}` : 'Nobody on site' },
          { label: 'Expected today', value: m.expected.length, icon: CalendarClock, to: '/app/expected', hint: m.expected[0] ? `Next at ${fmtTime(m.expected.sort((a, b) => a.expectedStart.localeCompare(b.expectedStart))[0].expectedStart)}` : 'No more arrivals' },
          { label: 'Pending approval', value: pending.length, icon: ClipboardCheck, to: '/app/approvals', hint: pending.length ? 'Needs a decision' : 'All clear' },
        ]}
      />

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0,2fr) minmax(0,1fr)' }, gap: 5, mt: 5 }}>
        <Panel
          title="Visitor trend"
          subtitle="Scheduled vs attended visits"
          action={
            <ToggleButtonGroup exclusive size="small" value={range} onChange={(_, v) => v && setRange(v)}>
              <ToggleButton value={14} sx={{ px: 2.5, py: 0.5, textTransform: 'none' }}>14d</ToggleButton>
              <ToggleButton value={30} sx={{ px: 2.5, py: 0.5, textTransform: 'none' }}>30d</ToggleButton>
            </ToggleButtonGroup>
          }
        >
          <TrendChart data={trend} series={[{ key: 'visits', name: 'Scheduled' }, { key: 'attended', name: 'Attended', color: '#C9A227' }]} height={260} />
        </Panel>
        <Panel title="Last 30 days">
          <Stack gap={4}>
            {[
              { icon: Timer, label: 'Average visit duration', value: formatDuration(m.avg) },
              { icon: XCircle, label: 'Rejected visits', value: String(m.rejected30) },
              { icon: CalendarClock, label: 'Peak arrival hour', value: peak ? `${peak.label.replace('a', ' AM').replace('p', ' PM')}` : '—' },
              { icon: Users, label: 'Total visits', value: String(m.last30.length) },
            ].map(({ icon: I, label, value }) => (
              <Stack key={label} direction="row" alignItems="center" gap={3}>
                <Box sx={{ width: 34, height: 34, borderRadius: '9px', bgcolor: 'surface.sunken', display: 'grid', placeItems: 'center', color: 'text.secondary' }}><I size={16} /></Box>
                <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>{label}</Typography>
                <Typography variant="body1" fontWeight={650} className="tabular">{value}</Typography>
              </Stack>
            ))}
          </Stack>
          <Typography variant="subtitle2" sx={{ mt: 6, mb: 3 }}>Frequent visitors</Typography>
          <Stack gap={2.5}>
            {frequent.map(({ visitor, count }) => (
              <Stack key={visitor.id} direction="row" alignItems="center" gap={3} component={RouterLink} to={`/app/visitors/${visitor.id}`} sx={{ textDecoration: 'none', color: 'inherit', '&:hover .n': { textDecoration: 'underline' } }}>
                <VisitorAvatar visitor={visitor} size={26} />
                <Typography className="n" variant="body2" sx={{ flex: 1 }} noWrap>{fullName(visitor)}</Typography>
                <Badge tone="neutral" dot={false} size="xs">{count} visits</Badge>
              </Stack>
            ))}
          </Stack>
        </Panel>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr', lg: '1.1fr 1fr 1fr' }, gap: 5, mt: 5 }}>
        <Panel title="Hourly traffic" subtitle="Average check-ins per hour">
          <BarsChart data={hourly} highlightMax height={220} />
        </Panel>
        <Panel title="By purpose" subtitle="Last 30 days">
          <DonutChart data={purposes} height={168} centerLabel="visits" />
        </Panel>
        <Panel title="By department" subtitle="Last 30 days">
          <BarsChart data={depts} layout="vertical" height={220} color="#2F6566" />
        </Panel>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0,1.4fr) minmax(0,1fr)' }, gap: 5, mt: 5 }}>
        <Panel title="Expected next" action={<Button size="small" component={RouterLink} to="/app/expected" endIcon={<ArrowRight size={14} />}>All expected</Button>} padded={false}>
          {m.expected.length === 0 ? (
            <EmptyState icon={CalendarClock} title="No more arrivals expected today" compact />
          ) : (
            m.expected.slice(0, 6).map((v) => {
              const vis = l.visitors[v.visitorId];
              return (
                <Stack key={v.id} direction="row" alignItems="center" gap={3.5} sx={{ px: 5, py: 3, borderTop: 1, borderColor: 'divider' }}>
                  <Typography variant="body2" className="tabular" fontWeight={600} sx={{ width: 64 }}>{fmtTime(v.expectedStart)}</Typography>
                  <VisitorAvatar visitor={vis} size={32} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={600} noWrap>{fullName(vis)}</Typography>
                    <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>{purposeLabel[v.purpose]} · {fullName(l.users[v.hostUserId])}</Typography>
                  </Box>
                  <VisitStatusBadge status={v.status} size="xs" />
                  {va.can.checkIn(v) && <Button size="small" variant="outlined" onClick={() => va.actions.checkIn(v)} sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>Check in</Button>}
                </Stack>
              );
            })
          )}
        </Panel>
        <Panel title="Recent activity" action={<Button size="small" component={RouterLink} to="/app/activity" endIcon={<ArrowRight size={14} />}>Logs</Button>}>
          <ActivityTimeline
            dense
            items={audit.map((a) => ({
              id: a.id,
              title: <><b>{actorName(a.userId, l.users)}</b> {a.description}</>,
              at: a.createdAt,
              type: a.action.includes('checked_in') ? 'CHECKED_IN' : a.action.includes('checked_out') ? 'CHECKED_OUT' : a.action.includes('approved') ? 'APPROVED' : a.action.includes('rejected') ? 'REJECTED' : a.action.includes('invitation') ? 'INVITED' : a.action.includes('cancel') ? 'CANCELLED' : a.action.includes('registered') ? 'REGISTERED' : 'NOTE',
            }))}
          />
        </Panel>
      </Box>
      {va.dialogs}
    </Box>
  );
}
