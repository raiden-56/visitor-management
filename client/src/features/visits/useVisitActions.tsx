import { Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { selectLookups } from '@/app/store/selectors';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { useAsyncAction, useCan, useOnline, useIsDemo, useSessionUser } from '@/hooks';
import {
  approveVisit,
  cancelVisit,
  checkInVisit,
  checkOutVisit,
  extendVisit,
  forceCheckOut,
  markNoShow,
  rejectVisit,
  reportIncident,
  requestVisitInfo,
  rescheduleVisit,
} from '@/services/actions';
import type { Incident, Visit } from '@/types';
import { fullName, toLocalInput } from '@/utils/format';
import { canApprove, canCancel, canCheckIn, canCheckOut } from './domain';

const REJECT_REASONS = ['Host unavailable on this date', 'Visit not aligned with current work', 'Insufficient details provided', 'Duplicate request', 'Security policy'];

/**
 * All visit lifecycle actions with their confirmation dialogs, permission
 * checks, toasts and offline guards. Render `dialogs` once in the page.
 */
export function useVisitActions() {
  const dispatch = useAppDispatch();
  const user = useSessionUser();
  const lookups = useAppSelector(selectLookups);
  const { run, pending } = useAsyncAction();
  const { confirm, dialog } = useConfirm();
  const online = useOnline();
  const demo = useIsDemo();
  const canDesk = useCan('checkin:create');
  const canApprovePerm = useCan('approvals:approve');
  const canEditVisits = useCan('visits:edit');
  const isAdmin = user?.baseRole === 'ADMIN' || user?.baseRole === 'SUPER_ADMIN';

  const [reschedule, setReschedule] = useState<Visit | null>(null);
  const [incident, setIncident] = useState<Visit | null>(null);

  const nameOf = (v: Visit) => fullName(lookups.visitors[v.visitorId]);
  /** Server confirmation is required for desk operations in live mode. */
  const needsNetwork = () => !demo && !online;

  const can = {
    approve: (v: Visit) => canApprove(v) && canApprovePerm && (isAdmin || v.hostUserId === user?.id),
    checkIn: (v: Visit) => canCheckIn(v) && canDesk,
    checkOut: (v: Visit) => canCheckOut(v) && canDesk,
    cancel: (v: Visit) => canCancel(v) && canEditVisits && (isAdmin || v.hostUserId === user?.id || v.createdBy === user?.id),
    noShow: (v: Visit) => (v.status === 'APPROVED' || v.status === 'INVITED') && Date.parse(v.expectedStart) < Date.now() && isAdmin,
    extend: (v: Visit) => v.status === 'CHECKED_IN' && (isAdmin || v.hostUserId === user?.id),
    reschedule: (v: Visit) => ['APPROVED', 'INVITED', 'PENDING_APPROVAL', 'NO_SHOW', 'EXPIRED'].includes(v.status) && canEditVisits && (isAdmin || v.hostUserId === user?.id || v.createdBy === user?.id),
    incident: (v: Visit) => (v.status === 'CHECKED_IN' || v.status === 'CHECKED_OUT') && canDesk,
  };

  const actions = {
    approve: async (v: Visit) => {
      const r = await confirm({ title: `Approve ${nameOf(v)}?`, description: 'The visitor pass becomes valid and the QR code activates.', confirmLabel: 'Approve visit', reason: { label: 'Comment (optional)' } });
      if (r === null) return;
      await run(() => dispatch(approveVisit(v.id, r || undefined)), `${nameOf(v)} approved`);
    },
    reject: async (v: Visit) => {
      const r = await confirm({ title: `Reject ${nameOf(v)}?`, description: 'The requester is notified with your reason.', confirmLabel: 'Reject visit', tone: 'danger', reason: { label: 'Reason for rejection', required: true, options: REJECT_REASONS } });
      if (r === null) return;
      await run(() => dispatch(rejectVisit(v.id, r)), `${nameOf(v)} rejected`);
    },
    requestInfo: async (v: Visit) => {
      const r = await confirm({ title: 'Request more information', description: 'The person who registered this visit is notified. The request stays pending.', confirmLabel: 'Send request', reason: { label: 'What do you need?', required: true, placeholder: 'e.g. Please add the visitor’s company and purpose details.' } });
      if (r === null) return;
      await run(() => dispatch(requestVisitInfo(v.id, r)), 'Information requested');
    },
    checkIn: async (v: Visit) => {
      if (needsNetwork()) return run(() => Promise.reject(new Error('Check-in needs a connection so the server can confirm it. Try again when online.')));
      return run(() => dispatch(checkInVisit(v.id)), `${nameOf(v)} checked in — host notified`);
    },
    checkOut: async (v: Visit) => {
      if (needsNetwork()) return run(() => Promise.reject(new Error('Check-out needs a connection so the server can confirm it.')));
      const r = await confirm({ title: `Check out ${nameOf(v)}?`, confirmLabel: 'Check out', reason: { label: 'Note (optional)', placeholder: 'e.g. Returned visitor badge' } });
      if (r === null) return;
      return run(() => dispatch(checkOutVisit(v.id, r || undefined)), `${nameOf(v)} checked out`);
    },
    forceCheckOut: async (v: Visit) => {
      const r = await confirm({ title: `Force check-out ${nameOf(v)}?`, description: 'Use when a visitor left without checking out. This is recorded in the audit log.', confirmLabel: 'Force check-out', tone: 'danger', reason: { label: 'Reason', required: true, options: ['Left without checking out', 'End of day auto close', 'Escorted off premises'] } });
      if (r === null) return;
      return run(() => dispatch(forceCheckOut(v.id, r)), 'Visitor force checked out');
    },
    cancel: async (v: Visit) => {
      const r = await confirm({ title: `Cancel visit for ${nameOf(v)}?`, description: 'The pass is voided immediately.', confirmLabel: 'Cancel visit', tone: 'danger', reason: { label: 'Reason', required: true, options: ['Meeting moved online', 'Host unavailable', 'Visitor requested cancellation', 'Rescheduling'] } });
      if (r === null) return;
      await run(() => dispatch(cancelVisit(v.id, r)), 'Visit cancelled');
    },
    noShow: async (v: Visit) => {
      const r = await confirm({ title: `Mark ${nameOf(v)} as no-show?`, confirmLabel: 'Mark no-show' });
      if (r === null) return;
      await run(() => dispatch(markNoShow(v.id)), 'Marked as no-show');
    },
    bulkApprove: async (vs: Visit[]) => {
      if (!vs.length) return;
      const r = await confirm({ title: `Approve ${vs.length} pending visit${vs.length > 1 ? 's' : ''}?`, description: 'Only visits that are pending approval are included.', confirmLabel: 'Approve all' });
      if (r === null) return;
      await run(async () => {
        for (const v of vs) await dispatch(approveVisit(v.id));
      }, `${vs.length} visit${vs.length > 1 ? 's' : ''} approved`);
    },
    bulkCancel: async (vs: Visit[]) => {
      if (!vs.length) return;
      const r = await confirm({ title: `Cancel ${vs.length} visit${vs.length > 1 ? 's' : ''}?`, description: 'Only upcoming visits you are allowed to cancel are included. Passes are voided immediately.', confirmLabel: 'Cancel visits', tone: 'danger', reason: { label: 'Reason', required: true } });
      if (r === null) return;
      await run(async () => {
        for (const v of vs) await dispatch(cancelVisit(v.id, r));
      }, `${vs.length} visit${vs.length > 1 ? 's' : ''} cancelled`);
    },
    extend: async (v: Visit, minutes = 60) => run(() => dispatch(extendVisit(v.id, minutes)), `Visit extended by ${minutes} minutes`),
    reschedule: (v: Visit) => setReschedule(v),
    incident: (v: Visit) => setIncident(v),
  };

  const dialogs = (
    <>
      {dialog}
      <RescheduleDialog visit={reschedule} onClose={() => setReschedule(null)} onSave={async (s, e) => { const v = reschedule!; setReschedule(null); await run(() => dispatch(rescheduleVisit(v.id, s, e)), 'Visit rescheduled'); }} />
      <IncidentDialog visit={incident} onClose={() => setIncident(null)} onSave={async (sev, desc) => { const v = incident!; setIncident(null); await run(() => dispatch(reportIncident({ visitId: v.id, severity: sev, description: desc })), 'Incident recorded'); }} />
    </>
  );

  return { actions, can, dialogs, pending };
}

function RescheduleDialog({ visit, onClose, onSave }: { visit: Visit | null; onClose: () => void; onSave: (start: string, end: string) => void }) {
  const [start, setStart] = useState('');
  const [hours, setHours] = useState(1);
  if (visit && !start) {
    const next = Math.max(Date.parse(visit.expectedStart), Date.now() + 3_600_000);
    setStart(toLocalInput(new Date(next).toISOString()));
    setHours(Math.max(0.5, Math.round(((Date.parse(visit.expectedEnd) - Date.parse(visit.expectedStart)) / 3_600_000) * 2) / 2));
  }
  const close = () => {
    setStart('');
    onClose();
  };
  const valid = start && Date.parse(start) > Date.now();
  return (
    <Dialog open={!!visit} onClose={close} maxWidth="xs" fullWidth>
      <DialogTitle>Reschedule visit</DialogTitle>
      <DialogContent>
        <Stack gap={4} sx={{ mt: 2 }}>
          <TextField type="datetime-local" label="New start" value={start} onChange={(e) => setStart(e.target.value)} InputLabelProps={{ shrink: true }} error={!!start && !valid} helperText={start && !valid ? 'Choose a time in the future' : ' '} />
          <TextField select label="Duration" value={hours} onChange={(e) => setHours(Number(e.target.value))}>
            {[0.5, 1, 1.5, 2, 3, 4, 6, 8].map((h) => (
              <MenuItem key={h} value={h}>{h < 1 ? '30 minutes' : `${h} hour${h > 1 ? 's' : ''}`}</MenuItem>
            ))}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 6, pb: 5 }}>
        <Button onClick={close}>Cancel</Button>
        <Button
          variant="contained"
          disabled={!valid}
          onClick={() => {
            const s = new Date(start);
            const e = new Date(s.getTime() + hours * 3_600_000);
            setStart('');
            onSave(s.toISOString(), e.toISOString());
          }}
        >
          Reschedule
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function IncidentDialog({ visit, onClose, onSave }: { visit: Visit | null; onClose: () => void; onSave: (sev: Incident['severity'], desc: string) => void }) {
  const [sev, setSev] = useState<Incident['severity']>('LOW');
  const [desc, setDesc] = useState('');
  return (
    <Dialog open={!!visit} onClose={onClose} maxWidth="xs" fullWidth TransitionProps={{ onExited: () => { setDesc(''); setSev('LOW'); } }}>
      <DialogTitle>Report incident</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Incidents are attached to the visit and visible to admins and security.
        </Typography>
        <Typography variant="caption" color="text.secondary">Severity</Typography>
        <ToggleButtonGroup exclusive size="small" value={sev} onChange={(_, v) => v && setSev(v)} sx={{ display: 'flex', mt: 1, mb: 4 }}>
          {(['LOW', 'MEDIUM', 'HIGH'] as const).map((s) => (
            <ToggleButton key={s} value={s} sx={{ flex: 1, textTransform: 'none' }}>{s[0] + s.slice(1).toLowerCase()}</ToggleButton>
          ))}
        </ToggleButtonGroup>
        <TextField multiline minRows={3} label="What happened? *" value={desc} onChange={(e) => setDesc(e.target.value)} autoFocus />
      </DialogContent>
      <DialogActions sx={{ px: 6, pb: 5 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" color="error" disabled={desc.trim().length < 5} onClick={() => onSave(sev, desc.trim())}>
          Report incident
        </Button>
      </DialogActions>
    </Dialog>
  );
}
