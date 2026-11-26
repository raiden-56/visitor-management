import { Box, Button, Divider, Drawer, IconButton, Stack, Typography } from '@mui/material';
import { Ban, CalendarClock, Check, Clock, FileQuestion, LogIn, LogOut, Ticket, UserRound, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { purposeLabel, visitorTypeLabel } from '@/app/config/labels';
import { ActivityTimeline } from '@/components/common/ActivityTimeline';
import { VisitorAvatar } from '@/components/common/Avatars';
import { DetailList } from '@/components/common/Layout';
import { VisitStatusBadge } from '@/components/common/StatusBadge';
import { formatDuration, visitDurationMinutes } from '@/features/visits/domain';
import type { VisitRow } from '@/features/visits/useVisitRows';
import type { useVisitActions } from '@/features/visits/useVisitActions';
import { actorName, fmtDateTime, fmtTime, maskPhone } from '@/utils/format';
import { useLookups, useCan } from '@/hooks';

/** Quick-view drawer for a visit, used across tables. */
export function VisitDrawer({ row, onClose, va }: { row: VisitRow | null; onClose: () => void; va: ReturnType<typeof useVisitActions> }) {
  const navigate = useNavigate();
  const lookups = useLookups();
  const canSeePhone = useCan('visitors:edit');
  const { actions, can } = va;
  const v = row?.visit;
  return (
    <Drawer anchor="right" open={!!row} onClose={onClose} PaperProps={{ sx: { width: { xs: '100%', sm: 440 } } }}>
      {row && v && (
        <Stack sx={{ height: '100%' }}>
          <Stack direction="row" alignItems="center" sx={{ px: 5, height: 56, borderBottom: 1, borderColor: 'divider', flexShrink: 0 }}>
            <Typography variant="body2" color="text.secondary" sx={{ flex: 1, fontFamily: 'var(--font-mono)' }}>
              {v.visitCode}
            </Typography>
            <IconButton aria-label="Close" onClick={onClose}>
              <X size={18} />
            </IconButton>
          </Stack>
          <Box sx={{ flex: 1, overflowY: 'auto', p: 5 }}>
            <Stack direction="row" gap={4} alignItems="center">
              <VisitorAvatar visitor={row.visitor} size={64} square />
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="h5">{row.name}</Typography>
                <Typography variant="body2" color="text.secondary" noWrap>
                  {[row.visitor.company, visitorTypeLabel[row.visitor.visitorType]].filter(Boolean).join(' · ')}
                </Typography>
                <Box sx={{ mt: 1.5 }}>
                  <VisitStatusBadge status={v.status} />
                </Box>
              </Box>
            </Stack>

            {/* Primary actions */}
            <Stack direction="row" gap={2} flexWrap="wrap" sx={{ mt: 5 }}>
              {can.approve(v) && (
                <>
                  <Button variant="contained" size="small" startIcon={<Check size={15} />} onClick={() => actions.approve(v)}>Approve</Button>
                  <Button variant="outlined" size="small" startIcon={<X size={15} />} onClick={() => actions.reject(v)}>Reject</Button>
                  <Button size="small" startIcon={<FileQuestion size={15} />} onClick={() => actions.requestInfo(v)}>Request info</Button>
                </>
              )}
              {can.checkIn(v) && <Button variant="contained" size="small" startIcon={<LogIn size={15} />} onClick={() => actions.checkIn(v)}>Check in</Button>}
              {can.checkOut(v) && <Button variant="contained" size="small" startIcon={<LogOut size={15} />} onClick={() => actions.checkOut(v)}>Check out</Button>}
              {can.extend(v) && <Button variant="outlined" size="small" startIcon={<Clock size={15} />} onClick={() => actions.extend(v)}>Extend 1h</Button>}
              {can.reschedule(v) && <Button variant="outlined" size="small" startIcon={<CalendarClock size={15} />} onClick={() => actions.reschedule(v)}>Reschedule</Button>}
              {can.cancel(v) && <Button size="small" color="error" startIcon={<Ban size={15} />} onClick={() => actions.cancel(v)}>Cancel</Button>}
            </Stack>

            <Divider sx={{ my: 5 }} />
            <DetailList
              items={[
                { label: 'Host', value: row.host ? `${row.host.firstName} ${row.host.lastName}` : '—' },
                { label: 'Department', value: row.department?.name },
                { label: 'Purpose', value: purposeLabel[v.purpose] },
                { label: 'Scheduled', value: `${fmtDateTime(v.expectedStart)} – ${fmtTime(v.expectedEnd)}` },
                { label: 'Checked in', value: fmtDateTime(v.actualCheckIn) },
                { label: 'Duration', value: formatDuration(visitDurationMinutes(v)) },
                { label: 'Phone', value: canSeePhone ? row.visitor.phone : maskPhone(row.visitor.phone) },
                { label: 'Group size', value: String(v.groupSize) },
              ]}
            />
            {v.notes && (
              <Box sx={{ mt: 4, p: 3, borderRadius: '10px', bgcolor: 'surface.sunken', fontSize: 13 }}>
                <Typography variant="caption" color="text.secondary">Notes</Typography>
                <Typography variant="body2">{v.notes}</Typography>
              </Box>
            )}
            {v.rejectionReason && (
              <Box sx={{ mt: 4, p: 3, borderRadius: '10px', bgcolor: 'rgba(201,74,67,.08)' }}>
                <Typography variant="caption" color="error.main">Rejection reason</Typography>
                <Typography variant="body2">{v.rejectionReason}</Typography>
              </Box>
            )}
            <Typography variant="subtitle2" sx={{ mt: 6, mb: 3 }}>Timeline</Typography>
            <ActivityTimeline
              dense
              items={[...v.timeline].reverse().map((e) => ({ id: e.id, type: e.type, title: undefined, at: e.at, meta: [actorName(e.actorId ?? (e.note?.startsWith('Self-registered') ? 'self-service' : undefined), lookups.users), e.note].filter(Boolean).join(' · ') }))}
            />
          </Box>
          <Stack direction="row" gap={2} sx={{ p: 4, borderTop: 1, borderColor: 'divider' }}>
            <Button fullWidth variant="outlined" startIcon={<UserRound size={15} />} onClick={() => navigate(`/app/visitors/${row.visitor.id}`)}>
              Profile
            </Button>
            <Button fullWidth variant="outlined" startIcon={<Ticket size={15} />} onClick={() => navigate(`/app/visits/${v.id}/pass`)}>
              View pass
            </Button>
          </Stack>
        </Stack>
      )}
    </Drawer>
  );
}
