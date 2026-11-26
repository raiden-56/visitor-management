import { Box, Button, Stack, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { ArrowRight, CalendarClock, Check, ClipboardCheck, DoorOpen, History, Mail, UserPlus, X } from 'lucide-react';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import { useAppSelector } from '@/app/store';
import { selectPendingApprovals } from '@/app/store/selectors';
import { purposeLabel } from '@/app/config/labels';
import { VisitorAvatar } from '@/components/common/Avatars';
import { Panel } from '@/components/common/Layout';
import { EmptyState } from '@/components/common/States';
import { KpiStrip } from '@/components/common/Stats';
import { VisitStatusBadge } from '@/components/common/StatusBadge';
import { TrendChart } from '@/components/charts/Charts';
import { useLookups, useNow, useSessionUser } from '@/hooks';
import { formatDuration, visitDurationMinutes } from '@/features/visits/domain';
import { useVisitActions } from '@/features/visits/useVisitActions';
import { useVisitRows } from '@/features/visits/useVisitRows';
import { fmtDay, fmtTime, fullName, isToday } from '@/utils/format';
import { dailyTrend } from '@/features/reports/analytics';
import { palette } from '@/theme/tokens';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function UserDashboard() {
  const user = useSessionUser()!;
  const navigate = useNavigate();
  const now = useNow(60_000);
  const rows = useVisitRows();
  const pending = useAppSelector(selectPendingApprovals);
  const l = useLookups();
  const va = useVisitActions();

  const inside = rows.filter((r) => r.visit.status === 'CHECKED_IN');
  const today = rows.filter((r) => isToday(r.visit.expectedStart));
  const upcoming = rows
    .filter((r) => ['APPROVED', 'INVITED', 'PENDING_APPROVAL'].includes(r.visit.status) && Date.parse(r.visit.expectedEnd) > now)
    .sort((a, b) => Date.parse(a.visit.expectedStart) - Date.parse(b.visit.expectedStart));
  const recent = rows.filter((r) => r.visit.status === 'CHECKED_OUT').sort((a, b) => Date.parse(b.visit.actualCheckOut!) - Date.parse(a.visit.actualCheckOut!)).slice(0, 5);
  const trend = dailyTrend(rows.map((r) => r.visit), 30);
  const first = user.name.split(' ')[0];

  return (
    <Box>
      {/* Welcome */}
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'flex-end' }} gap={4} sx={{ mb: 7 }}>
        <Box>
          <Typography variant="body2" color="text.secondary">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</Typography>
          <Typography variant="h2" sx={{ fontSize: { xs: 28, md: 34 }, mt: 1 }}>{greeting()}, {first}</Typography>
          <Typography color="text.secondary" sx={{ mt: 1 }}>
            {inside.length ? `${inside.length} of your visitors ${inside.length === 1 ? 'is' : 'are'} on site right now.` : today.length ? `You have ${today.length} visit${today.length > 1 ? 's' : ''} scheduled today.` : 'No visitors scheduled for you today.'}
          </Typography>
        </Box>
        <Stack direction="row" gap={2}>
          <Button variant="outlined" startIcon={<UserPlus size={16} />} onClick={() => navigate('/app/visitors/new')}>Register</Button>
          <Button variant="contained" startIcon={<Mail size={16} />} onClick={() => navigate('/app/invitations/new')}>Invite visitor</Button>
        </Stack>
      </Stack>

      <KpiStrip
        items={[
          { label: 'Visitors today', value: today.length, icon: CalendarClock, to: '/app/visitors' },
          { label: 'On site now', value: inside.length, icon: DoorOpen, accent: inside.length > 0 },
          { label: 'Upcoming', value: upcoming.length, icon: Mail, to: '/app/invitations' },
          { label: 'Pending your approval', value: pending.length, icon: ClipboardCheck, to: '/app/approvals' },
        ]}
      />

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0,1.5fr) minmax(0,1fr)' }, gap: 5, mt: 5 }}>
        <Stack gap={5}>
          {/* Pending approvals — actionable inline */}
          {pending.length > 0 && (
            <Panel title="Needs your approval" subtitle="Visitors are waiting for a decision" action={<Button size="small" component={RouterLink} to="/app/approvals" endIcon={<ArrowRight size={14} />}>All</Button>} padded={false}>
              {pending.slice(0, 3).map((v, i) => {
                const vis = l.visitors[v.visitorId];
                return (
                  <motion.div key={v.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.05 }}>
                    <Stack direction="row" alignItems="center" gap={3} sx={{ px: 5, py: 3.5, borderTop: 1, borderColor: 'divider' }}>
                      <VisitorAvatar visitor={vis} size={38} />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" fontWeight={600} noWrap>{fullName(vis)}</Typography>
                        <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>{vis?.company ?? 'Visitor'} · {fmtDay(v.expectedStart)} {fmtTime(v.expectedStart)} · {purposeLabel[v.purpose]}</Typography>
                      </Box>
                      <Button size="small" variant="contained" startIcon={<Check size={14} />} onClick={() => va.actions.approve(v)}>Approve</Button>
                      <Button size="small" variant="outlined" aria-label="Reject" onClick={() => va.actions.reject(v)} sx={{ minWidth: 0, px: 2 }}><X size={15} /></Button>
                    </Stack>
                  </motion.div>
                );
              })}
            </Panel>
          )}

          <Panel title="Upcoming visitors" action={<Button size="small" component={RouterLink} to="/app/visitors" endIcon={<ArrowRight size={14} />}>View all</Button>} padded={false}>
            {upcoming.length === 0 ? (
              <EmptyState icon={CalendarClock} title="Your upcoming visits will appear here." action={<Button variant="outlined" onClick={() => navigate('/app/invitations/new')}>Invite someone</Button>} compact />
            ) : (
              upcoming.slice(0, 6).map((r) => (
                <Stack key={r.visit.id} direction="row" alignItems="center" gap={4} onClick={() => navigate(`/app/visits/${r.visit.id}/pass`)} sx={{ px: 5, py: 3, borderTop: 1, borderColor: 'divider', cursor: 'pointer', '&:hover': { bgcolor: 'surface.sunken' } }}>
                  <Box sx={{ width: 52, textAlign: 'center', flexShrink: 0 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{isToday(r.visit.expectedStart) ? 'Today' : fmtDay(r.visit.expectedStart).split(',')[0]}</Typography>
                    <Typography variant="body2" fontWeight={650} className="tabular">{fmtTime(r.visit.expectedStart).replace(' ', '')}</Typography>
                  </Box>
                  <Box sx={{ width: '1px', alignSelf: 'stretch', bgcolor: 'divider' }} />
                  <VisitorAvatar visitor={r.visitor} size={34} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={600} noWrap>{r.name}</Typography>
                    <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>{r.visitor.company ?? purposeLabel[r.visit.purpose]}</Typography>
                  </Box>
                  <VisitStatusBadge status={r.visit.status} size="xs" />
                </Stack>
              ))
            )}
          </Panel>
        </Stack>

        <Stack gap={5}>
          {inside.length > 0 && (
            <Box sx={{ borderRadius: '14px', bgcolor: palette.deepGreen, color: '#F7F7F3', p: 5 }}>
              <Stack direction="row" alignItems="center" gap={2}>
                <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: palette.lime, boxShadow: `0 0 0 4px rgba(200,243,107,.2)` }} />
                <Typography variant="subtitle2" sx={{ color: '#fff' }}>On site for you</Typography>
              </Stack>
              <Stack gap={3} sx={{ mt: 4 }}>
                {inside.map((r) => (
                  <Stack key={r.visit.id} direction="row" alignItems="center" gap={3} onClick={() => navigate(`/app/visitors/${r.visitor.id}`)} sx={{ cursor: 'pointer' }}>
                    <VisitorAvatar visitor={r.visitor} size={36} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="body2" fontWeight={600} sx={{ color: '#fff' }} noWrap>{r.name}</Typography>
                      <Typography variant="caption" sx={{ color: 'rgba(255,255,255,.65)' }}>Since {fmtTime(r.visit.actualCheckIn)}</Typography>
                    </Box>
                    <Typography variant="body2" className="tabular" sx={{ color: palette.lime, fontWeight: 600 }}>{formatDuration(visitDurationMinutes(r.visit, now))}</Typography>
                  </Stack>
                ))}
              </Stack>
            </Box>
          )}
          <Panel title="My visitor activity" subtitle="Visits you hosted, last 30 days">
            <TrendChart data={trend} series={[{ key: 'visits', name: 'Scheduled' }, { key: 'attended', name: 'Attended', color: '#C9A227' }]} height={200} />
          </Panel>
          <Panel title="Recent visits" action={<Button size="small" component={RouterLink} to="/app/history" startIcon={<History size={14} />}>History</Button>} padded={false}>
            {recent.length === 0 ? (
              <EmptyState icon={History} title="No completed visits yet" compact />
            ) : (
              recent.map((r) => (
                <Stack key={r.visit.id} direction="row" alignItems="center" gap={3} sx={{ px: 5, py: 3, borderTop: 1, borderColor: 'divider' }}>
                  <VisitorAvatar visitor={r.visitor} size={30} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={550} noWrap>{r.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{fmtDay(r.visit.actualCheckOut)} · {formatDuration(visitDurationMinutes(r.visit))}</Typography>
                  </Box>
                </Stack>
              ))
            )}
          </Panel>
        </Stack>
      </Box>
      {va.dialogs}
    </Box>
  );
}
