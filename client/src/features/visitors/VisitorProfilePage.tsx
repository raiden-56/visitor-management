import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { Archive, CalendarPlus, FileLock2, Pencil, ShieldAlert, Ticket, Trash2, UserX } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { genderLabel, idDocLabel, purposeLabel, visitorTypeLabel } from '@/app/config/labels';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { selectOrgSettings } from '@/app/store/selectors';
import { ActivityTimeline } from '@/components/common/ActivityTimeline';
import { VisitorAvatar } from '@/components/common/Avatars';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { DetailList, PageHeader, Panel } from '@/components/common/Layout';
import { EmptyState } from '@/components/common/States';
import { Badge, VisitStatusBadge } from '@/components/common/StatusBadge';
import { PhotoCapture } from '@/components/visitor/PhotoCapture';
import { VisitDrawer } from '@/components/visitor/VisitDrawer';
import { useAsyncAction, useCan, useLookups } from '@/hooks';
import { archiveVisitors, deleteVisitors, updateVisitor } from '@/services/actions';
import type { Visitor, VisitorType } from '@/types';
import { formatDuration, visitDurationMinutes } from '@/features/visits/domain';
import { useVisitActions } from '@/features/visits/useVisitActions';
import { useVisitRows } from '@/features/visits/useVisitRows';
import { actorName, fmtDate, fmtDateTime, fmtTime, fullName, maskPhone } from '@/utils/format';

function EditVisitorDialog({ visitor, open, onClose }: { visitor: Visitor; open: boolean; onClose: () => void }) {
  const [draft, setDraft] = useState<Visitor>(visitor);
  const [blob, setBlob] = useState<Blob | null>(null);
  const dispatch = useAppDispatch();
  const { run, pending } = useAsyncAction();
  const set = (k: keyof Visitor) => (e: React.ChangeEvent<HTMLInputElement>) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const valid = draft.firstName.trim() && draft.lastName.trim() && /^\+?\d[\d\s-]{7,15}\d$/.test(draft.phone.trim());
  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth TransitionProps={{ onEnter: () => setDraft(visitor) }}>
      <DialogTitle>Edit visitor</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 260px' }, gap: 6, mt: 2 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 4, alignContent: 'start' }}>
            <TextField label="First name *" value={draft.firstName} onChange={set('firstName')} />
            <TextField label="Last name *" value={draft.lastName} onChange={set('lastName')} />
            <TextField label="Mobile *" value={draft.phone} onChange={set('phone')} />
            <TextField label="Email" value={draft.email ?? ''} onChange={set('email')} />
            <TextField label="Company" value={draft.company ?? ''} onChange={set('company')} />
            <TextField label="Designation" value={draft.designation ?? ''} onChange={set('designation')} />
            <TextField select label="Visitor type" value={draft.visitorType} onChange={(e) => setDraft((d) => ({ ...d, visitorType: e.target.value as VisitorType }))}>
              {Object.entries(visitorTypeLabel).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}
            </TextField>
            <TextField label="City" value={draft.city ?? ''} onChange={set('city')} />
            <TextField label="Vehicle number" value={draft.vehicleNumber ?? ''} onChange={set('vehicleNumber')} />
            <TextField label="Emergency contact" value={draft.emergencyContact ?? ''} onChange={set('emergencyContact')} />
          </Box>
          <PhotoCapture value={draft.photoUrl} onChange={(url, b) => { setDraft((d) => ({ ...d, photoUrl: url ?? undefined })); setBlob(b); }} />
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 6, pb: 5 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!valid || pending} onClick={async () => { const r = await run(() => dispatch(updateVisitor({ ...draft, firstName: draft.firstName.trim(), lastName: draft.lastName.trim() }, blob)), 'Visitor updated'); if (r) onClose(); }}>
          Save changes
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function VisitorProfilePage() {
  const { visitorId } = useParams();
  const visitor = useAppSelector((s) => s.workspace.visitors.find((v) => v.id === visitorId));
  const settings = useAppSelector(selectOrgSettings);
  const incidents = useAppSelector((s) => s.workspace.incidents);
  const audit = useAppSelector((s) => s.workspace.auditLogs);
  const lookups = useLookups();
  const rows = useVisitRows(useMemo(() => (v: { visitorId: string }) => v.visitorId === visitorId, [visitorId]));
  const canEdit = useCan('visitors:edit');
  const canDelete = useCan('visitors:delete');
  const canSeeSensitive = useCan('visitors:edit');
  const va = useVisitActions();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { run } = useAsyncAction();
  const { confirm, dialog } = useConfirm();
  const [tab, setTab] = useState(0);
  const [edit, setEdit] = useState(false);
  const [selId, setSelId] = useState<string | null>(null);

  if (!visitor) {
    return <EmptyState icon={UserX} title="Visitor not found" description="This record may have been deleted, or you don't have access to it." action={<Button component={RouterLink} to="/app/visitors" variant="outlined">Back to visitors</Button>} />;
  }

  const sorted = [...rows].sort((a, b) => Date.parse(b.visit.expectedStart) - Date.parse(a.visit.expectedStart));
  const current = sorted.find((r) => ['CHECKED_IN', 'APPROVED', 'INVITED', 'PENDING_APPROVAL'].includes(r.visit.status)) ?? sorted[0];
  const visitIds = new Set(rows.map((r) => r.visit.id));
  const myIncidents = incidents.filter((i) => visitIds.has(i.visitId));
  const codes = new Set([visitor.visitorCode, ...rows.map((r) => r.visit.visitCode)]);
  const myAudit = audit.filter((a) => codes.has(a.entityId) || a.entityId.includes(visitor.id));
  const completed = rows.filter((r) => r.visit.actualCheckOut);
  const avg = completed.length ? Math.round(completed.reduce((s, r) => s + (visitDurationMinutes(r.visit) ?? 0), 0) / completed.length) : null;
  const name = fullName(visitor);
  const selected = rows.find((r) => r.visit.id === selId) ?? null;

  const history = sorted.flatMap((r) => r.visit.timeline.map((e) => ({ ...e, visitCode: r.visit.visitCode }))).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  return (
    <>
      <PageHeader crumbs={[{ label: 'Visitors', to: '/app/visitors' }, { label: name }]} />
      {/* Profile header */}
      <Panel sx={{ mb: 5 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} gap={6} alignItems={{ md: 'center' }}>
          <VisitorAvatar visitor={visitor} size={96} square />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" alignItems="center" gap={2} flexWrap="wrap">
              <Typography variant="h3" component="h1">{name}</Typography>
              {current && <VisitStatusBadge status={current.visit.status} />}
              {visitor.archived && <Badge tone="neutral">Archived</Badge>}
              {rows.length >= 5 && <Badge tone="active">Frequent visitor</Badge>}
            </Stack>
            <Typography color="text.secondary" sx={{ mt: 1 }}>
              {[visitor.designation, visitor.company, visitorTypeLabel[visitor.visitorType]].filter(Boolean).join(' · ')}
            </Typography>
            <Stack direction="row" gap={6} sx={{ mt: 4 }} flexWrap="wrap">
              {[
                ['Visitor ID', visitor.visitorCode],
                ['Total visits', String(rows.length)],
                ['Avg. duration', formatDuration(avg)],
                ['First seen', fmtDate(visitor.createdAt)],
              ].map(([l, v]) => (
                <Box key={l}>
                  <Typography variant="caption" color="text.secondary">{l}</Typography>
                  <Typography variant="body2" fontWeight={600} sx={{ fontFamily: l === 'Visitor ID' ? 'var(--font-mono)' : undefined }} className="tabular">{v}</Typography>
                </Box>
              ))}
            </Stack>
          </Box>
          <Stack direction={{ xs: 'row', md: 'column' }} gap={2} flexWrap="wrap">
            {current && <Button variant="contained" startIcon={<Ticket size={16} />} onClick={() => navigate(`/app/visits/${current.visit.id}/pass`)}>View pass</Button>}
            <Button variant="outlined" startIcon={<CalendarPlus size={16} />} onClick={() => navigate('/app/invitations/new', { state: { visitorId: visitor.id } })}>Schedule visit</Button>
            {canEdit && <Button variant="outlined" startIcon={<Pencil size={16} />} onClick={() => setEdit(true)}>Edit</Button>}
          </Stack>
        </Stack>
      </Panel>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" sx={{ mb: 5 }}>
        <Tab label="Overview" />
        <Tab label={`Visit history (${rows.length})`} />
        <Tab label="Documents" />
        <Tab label={`Incidents${myIncidents.length ? ` (${myIncidents.length})` : ''}`} />
        <Tab label="Audit history" />
      </Tabs>

      {tab === 0 && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 5 }}>
          <Panel title="Personal information">
            <DetailList
              items={[
                { label: 'Phone', value: canSeeSensitive ? visitor.phone : maskPhone(visitor.phone) },
                { label: 'Email', value: visitor.email },
                { label: 'Gender', value: genderLabel[visitor.gender] },
                { label: 'Address', value: [visitor.address, visitor.city, visitor.state].filter(Boolean).join(', ') },
                { label: 'Company', value: visitor.company },
                { label: 'Designation', value: visitor.designation },
                { label: 'Vehicle', value: visitor.vehicleNumber },
                { label: 'Emergency contact', value: canSeeSensitive ? visitor.emergencyContact : maskPhone(visitor.emergencyContact) },
              ]}
            />
          </Panel>
          <Panel title="Current visit" subtitle={current ? current.visit.visitCode : undefined}>
            {current ? (
              <>
                <DetailList
                  items={[
                    { label: 'Host', value: fullName(current.host) },
                    { label: 'Department', value: current.department?.name },
                    { label: 'Purpose', value: purposeLabel[current.visit.purpose] },
                    { label: 'Date', value: fmtDate(current.visit.expectedStart) },
                    { label: 'Time', value: `${fmtTime(current.visit.expectedStart)} – ${fmtTime(current.visit.expectedEnd)}` },
                    { label: 'Duration', value: formatDuration(visitDurationMinutes(current.visit)) },
                  ]}
                />
                {current.visit.notes && <Typography variant="body2" sx={{ mt: 4, p: 3, borderRadius: '10px', bgcolor: 'surface.sunken' }}>{current.visit.notes}</Typography>}
                <Button size="small" sx={{ mt: 4 }} onClick={() => setSelId(current.visit.id)}>Open visit actions</Button>
              </>
            ) : (
              <Typography variant="body2" color="text.secondary">No visits recorded.</Typography>
            )}
          </Panel>
          {(canEdit || canDelete) && (
            <Panel title="Record management" subtitle={`Visitor data is retained for ${settings.security.visitorRetentionDays} days after the last visit, then deleted automatically.`} sx={{ gridColumn: { lg: 'span 2' } }}>
              <Stack direction="row" gap={2} flexWrap="wrap">
                {canEdit && (
                  <Button variant="outlined" startIcon={<Archive size={15} />} onClick={() => run(() => dispatch(archiveVisitors([visitor.id], !visitor.archived)), visitor.archived ? 'Visitor restored' : 'Visitor archived')}>
                    {visitor.archived ? 'Restore record' : 'Archive record'}
                  </Button>
                )}
                {canDelete && (
                  <Button
                    color="error"
                    variant="outlined"
                    startIcon={<Trash2 size={15} />}
                    onClick={async () => {
                      const ok = await confirm({ title: `Delete ${name}?`, description: 'All personal data, photos and visit history for this visitor will be permanently erased. Use this for data-erasure requests.', confirmLabel: 'Delete permanently', tone: 'danger', typeToConfirm: 'DELETE' });
                      if (ok === null) return;
                      const r = await run(() => dispatch(deleteVisitors([visitor.id])), 'Visitor data erased');
                      if (r !== undefined) navigate('/app/visitors');
                    }}
                  >
                    Delete permanently
                  </Button>
                )}
              </Stack>
            </Panel>
          )}
        </Box>
      )}

      {tab === 1 && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.2fr 1fr' }, gap: 5 }}>
          <Panel title="Visits" padded={false}>
            <Box>
              {sorted.map((r) => (
                <Stack key={r.visit.id} direction="row" alignItems="center" gap={4} onClick={() => setSelId(r.visit.id)} sx={{ px: 5, py: 3.5, borderTop: 1, borderColor: 'divider', cursor: 'pointer', '&:hover': { bgcolor: 'surface.sunken' } }}>
                  <Box sx={{ width: 64 }}>
                    <Typography variant="body2" fontWeight={600} className="tabular">{fmtDate(r.visit.expectedStart).slice(0, 6)}</Typography>
                    <Typography variant="caption" color="text.secondary">{new Date(r.visit.expectedStart).getFullYear()}</Typography>
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={550} noWrap>{purposeLabel[r.visit.purpose]} with {fullName(r.host)}</Typography>
                    <Typography variant="caption" color="text.secondary">{fmtTime(r.visit.expectedStart)} · {formatDuration(visitDurationMinutes(r.visit))}</Typography>
                  </Box>
                  <VisitStatusBadge status={r.visit.status} size="xs" />
                </Stack>
              ))}
            </Box>
          </Panel>
          <Panel title="Timeline">
            <ActivityTimeline items={history.slice(0, 30).map((e) => ({ id: e.id, type: e.type, title: undefined, at: e.at, meta: [e.visitCode, e.actorId ? lookups.users[e.actorId]?.firstName : undefined].filter(Boolean).join(' · ') }))} />
          </Panel>
        </Box>
      )}

      {tab === 2 && (
        <Panel>
          {visitor.idDocType && visitor.idDocType !== 'NONE' ? (
            <DetailList items={[{ label: 'Document type', value: idDocLabel[visitor.idDocType] }, { label: 'Number', value: `····${visitor.idDocLast4 ?? ''}`, mono: true }, { label: 'Stored', value: 'Last 4 characters only' }]} />
          ) : (
            <EmptyState
              icon={FileLock2}
              title="No identity documents on file"
              description={settings.visitor.idDocumentCollection === 'OFF' ? 'Your organization does not collect identity documents. This can be changed under Settings → Visitor policy.' : 'No document was provided at registration.'}
              compact
            />
          )}
        </Panel>
      )}

      {tab === 3 && (
        <Panel padded={myIncidents.length > 0}>
          {myIncidents.length ? (
            <ActivityTimeline items={myIncidents.map((i) => ({ id: i.id, icon: ShieldAlert, color: i.severity === 'HIGH' ? '#C94A43' : i.severity === 'MEDIUM' ? '#C9922F' : '#647067', title: i.description, at: i.createdAt, meta: `${i.severity.toLowerCase()} severity · reported by ${lookups.users[i.reportedBy]?.firstName ?? 'staff'}` }))} />
          ) : (
            <EmptyState icon={ShieldAlert} title="No incidents" description="Security incidents reported for this visitor appear here." compact />
          )}
        </Panel>
      )}

      {tab === 4 && (
        <Panel padded={myAudit.length > 0}>
          {myAudit.length ? (
            <ActivityTimeline items={myAudit.slice(0, 40).map((a) => ({ id: a.id, title: <><b>{actorName(a.userId, lookups.users)}</b> {a.description}</>, at: a.createdAt, meta: a.ipAddress }))} />
          ) : (
            <EmptyState icon={FileLock2} title="No audit entries" compact />
          )}
        </Panel>
      )}

      {canEdit && <EditVisitorDialog visitor={visitor} open={edit} onClose={() => setEdit(false)} />}
      <VisitDrawer row={selected} onClose={() => setSelId(null)} va={va} />
      {va.dialogs}
      {dialog}
      <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 6 }}>
        Last updated {fmtDateTime(sorted[0]?.visit.timeline.at(-1)?.at ?? visitor.createdAt)}
      </Typography>
    </>
  );
}
