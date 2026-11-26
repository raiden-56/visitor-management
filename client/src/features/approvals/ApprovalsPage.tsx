import { Box, Button, Chip, Stack, Tab, Tabs, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { Building2, CalendarDays, Check, CheckCheck, ClipboardCheck, Clock, FileQuestion, Phone, StickyNote, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { purposeLabel, visitorTypeLabel } from '@/app/config/labels';
import { useAppSelector } from '@/app/store';
import { selectLookups, selectOrgSettings, selectPendingApprovals, selectScopedVisits } from '@/app/store/selectors';
import { ActivityTimeline } from '@/components/common/ActivityTimeline';
import { VisitorAvatar } from '@/components/common/Avatars';
import { PageHeader, Panel } from '@/components/common/Layout';
import { EmptyState } from '@/components/common/States';
import { Badge } from '@/components/common/StatusBadge';
import { useSessionUser } from '@/hooks';
import { useVisitActions } from '@/features/visits/useVisitActions';
import type { Visit } from '@/types';
import { fmtDay, fmtTime, fromNow, fullName } from '@/utils/format';

function ApprovalCard({ visit, va }: { visit: Visit; va: ReturnType<typeof useVisitActions> }) {
  const l = useAppSelector(selectLookups);
  const settings = useAppSelector(selectOrgSettings);
  const visitor = l.visitors[visit.visitorId];
  const host = l.users[visit.hostUserId];
  const requester = l.users[visit.createdBy];
  const waitedMin = Math.round((Date.now() - Date.parse(visit.createdAt)) / 60_000);
  const escalated = waitedMin > settings.approval.escalateAfterMinutes;
  const infoRequested = visit.timeline.some((e) => e.type === 'INFO_REQUESTED');
  const selfRegistered = visit.createdBy === 'self-service';
  if (!visitor) return null;
  return (
    <motion.div layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40, transition: { duration: 0.2 } }} transition={{ duration: 0.25 }}>
      <Box component="article" aria-label={fullName(visitor)} sx={{ bgcolor: 'background.paper', border: 1, borderColor: escalated ? 'rgba(240,180,90,.6)' : 'divider', borderRadius: '14px', p: 5, display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'auto minmax(0,1fr) auto' }, gap: 5, alignItems: 'center' }}>
        <VisitorAvatar visitor={visitor} size={72} square />
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" alignItems="center" gap={2} flexWrap="wrap">
            <Typography variant="h5">{fullName(visitor)}</Typography>
            <Badge tone="neutral" dot={false} size="xs">{visitorTypeLabel[visitor.visitorType]}</Badge>
            {escalated && <Badge tone="warning" size="xs">Waiting {Math.floor(waitedMin / 60)}h+</Badge>}
            {infoRequested && <Badge tone="info" size="xs">Info requested</Badge>}
            {selfRegistered && <Badge tone="warning" dot={false} size="xs">Self-registered walk-in</Badge>}
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {[visitor.designation, visitor.company].filter(Boolean).join(' · ') || 'Independent visitor'}
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0,1fr))', xl: 'repeat(4, minmax(0,1fr))' }, gap: 3, mt: 4 }}>
            {[
              { icon: CalendarDays, text: `${fmtDay(visit.expectedStart)} · ${fmtTime(visit.expectedStart)}` },
              { icon: Clock, text: `${purposeLabel[visit.purpose]}${visit.groupSize > 1 ? ` · ${visit.groupSize} people` : ''}` },
              { icon: Building2, text: `${fullName(host)} · ${l.departments[visit.departmentId]?.name ?? ''}` },
              { icon: Phone, text: visitor.phone },
            ].map(({ icon: I, text }) => (
              <Stack key={text} direction="row" gap={2} alignItems="center" sx={{ minWidth: 0 }}>
                <I size={14} style={{ flexShrink: 0, opacity: 0.6 }} />
                <Typography variant="body2" noWrap>{text}</Typography>
              </Stack>
            ))}
          </Box>
          {visit.notes && (
            <Stack direction="row" gap={2} sx={{ mt: 3, p: 2.5, borderRadius: '8px', bgcolor: 'surface.sunken' }}>
              <StickyNote size={14} style={{ marginTop: 3, flexShrink: 0, opacity: 0.6 }} />
              <Typography variant="body2">{visit.notes}</Typography>
            </Stack>
          )}
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 3 }}>
            {selfRegistered ? 'Registered by the visitor at the lobby' : `Requested by ${requester ? fullName(requester) : 'reception'}`} {fromNow(visit.createdAt)} · {visit.visitCode}
            {selfRegistered && ' · verify their identity at the desk before approving'}
          </Typography>
        </Box>
        <Stack direction={{ xs: 'row', md: 'column' }} gap={2} sx={{ minWidth: { md: 150 } }}>
          <Button variant="contained" startIcon={<Check size={16} />} onClick={() => va.actions.approve(visit)} fullWidth>Approve</Button>
          <Button variant="outlined" startIcon={<X size={16} />} onClick={() => va.actions.reject(visit)} fullWidth>Reject</Button>
          <Button size="small" startIcon={<FileQuestion size={15} />} onClick={() => va.actions.requestInfo(visit)} fullWidth sx={{ color: 'text.secondary' }}>Request info</Button>
        </Stack>
      </Box>
    </motion.div>
  );
}

export default function ApprovalsPage() {
  const user = useSessionUser()!;
  const pending = useAppSelector(selectPendingApprovals);
  const scoped = useAppSelector(selectScopedVisits);
  const l = useAppSelector(selectLookups);
  const va = useVisitActions();
  const [tab, setTab] = useState<'queue' | 'history'>('queue');
  const [scope, setScope] = useState<'all' | 'mine'>('all');
  const isAdmin = user.baseRole !== 'USER';
  const list = useMemo(() => [...pending].filter((v) => scope === 'all' || v.hostUserId === user.id).sort((a, b) => Date.parse(a.expectedStart) - Date.parse(b.expectedStart)), [pending, scope, user.id]);

  const history = useMemo(
    () =>
      scoped
        .flatMap((v) => v.timeline.filter((e) => e.type === 'APPROVED' || e.type === 'REJECTED' || e.type === 'INFO_REQUESTED').map((e) => ({ e, v })))
        .filter(({ e }) => isAdmin || e.actorId === user.id)
        .sort((a, b) => Date.parse(b.e.at) - Date.parse(a.e.at))
        .slice(0, 60),
    [scoped, isAdmin, user.id],
  );

  return (
    <>
      <PageHeader
        title={isAdmin ? 'Approval Queue' : 'Pending Approvals'}
        description={isAdmin ? 'Visit requests waiting for a decision. Requests older than the escalation window are highlighted.' : 'Visitors waiting for you to approve their visit.'}
        actions={list.length > 1 ? <Button variant="outlined" startIcon={<CheckCheck size={16} />} onClick={() => va.actions.bulkApprove(list)}>Approve all ({list.length})</Button> : undefined}
      />
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 5 }} gap={3} flexWrap="wrap">
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ flex: 1 }}>
          <Tab value="queue" label={`Waiting (${list.length})`} />
          <Tab value="history" label="Decision history" />
        </Tabs>
        {isAdmin && tab === 'queue' && (
          <Stack direction="row" gap={1}>
            <Chip label="All requests" onClick={() => setScope('all')} color={scope === 'all' ? 'secondary' : 'default'} variant={scope === 'all' ? 'filled' : 'outlined'} />
            <Chip label="Hosted by me" onClick={() => setScope('mine')} color={scope === 'mine' ? 'secondary' : 'default'} variant={scope === 'mine' ? 'filled' : 'outlined'} />
          </Stack>
        )}
      </Stack>

      {tab === 'queue' ? (
        list.length === 0 ? (
          <Panel><EmptyState icon={ClipboardCheck} title="No pending approvals" description="You're all caught up. New requests will appear here and in your notifications." /></Panel>
        ) : (
          <Stack gap={3}>
            <AnimatePresence initial={false}>
              {list.map((v) => <ApprovalCard key={v.id} visit={v} va={va} />)}
            </AnimatePresence>
          </Stack>
        )
      ) : (
        <Panel padded={history.length > 0}>
          {history.length ? (
            <ActivityTimeline
              items={history.map(({ e, v }) => ({
                id: e.id,
                type: e.type,
                title: <><b>{e.actorId ? fullName(l.users[e.actorId]) : 'Policy'}</b> {e.type === 'APPROVED' ? 'approved' : e.type === 'REJECTED' ? 'rejected' : 'requested info for'} {fullName(l.visitors[v.visitorId])}</>,
                at: e.at,
                meta: [v.visitCode, e.note].filter(Boolean).join(' · '),
              }))}
            />
          ) : (
            <EmptyState icon={ClipboardCheck} title="No decisions yet" compact />
          )}
        </Panel>
      )}
      {va.dialogs}
    </>
  );
}
