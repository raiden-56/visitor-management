import { Alert, Box, Button, Dialog, DialogContent, DialogTitle, InputAdornment, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography, useMediaQuery, useTheme, Drawer, IconButton } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, Check, Clock, LogIn, LogOut, Printer, QrCode, Search, ShieldAlert, UserRoundX, X } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { LobbyPosterDialog } from '@/features/self-service/LobbyPoster';
import { purposeLabel, visitorTypeLabel } from '@/app/config/labels';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { selectOrgSettings } from '@/app/store/selectors';
import { VisitorAvatar } from '@/components/common/Avatars';
import { PageHeader, Panel } from '@/components/common/Layout';
import { EmptyState } from '@/components/common/States';
import { KpiStrip } from '@/components/common/Stats';
import { VisitStatusBadge } from '@/components/common/StatusBadge';
import { PhotoCapture } from '@/components/visitor/PhotoCapture';
import { QrScanner } from '@/components/visitor/QrScanner';
import { PrintableTicket } from '@/features/visitor-pass/passActions';
import { useAsyncAction, useNow, useOnline, useIsDemo, useToast } from '@/hooks';
import { updateVisitor } from '@/services/actions';
import { canCheckIn, formatDuration, parsePassToken, visitDurationMinutes } from '@/features/visits/domain';
import { useVisitActions } from '@/features/visits/useVisitActions';
import { useVisitRows, type VisitRow } from '@/features/visits/useVisitRows';
import { fmtTime, fullName, isToday } from '@/utils/format';

type Mode = 'arrivals' | 'onsite';

function ResultRow({ r, active, onClick, now }: { r: VisitRow; active: boolean; onClick: () => void; now: number }) {
  const late = r.visit.status !== 'CHECKED_IN' && Date.parse(r.visit.expectedStart) < now - 15 * 60_000;
  return (
    <Box
      component="button"
      onClick={onClick}
      aria-pressed={active}
      sx={{ all: 'unset', boxSizing: 'border-box', width: '100%', display: 'flex', alignItems: 'center', gap: 3.5, px: 4, py: 3, cursor: 'pointer', borderBottom: 1, borderColor: 'divider', bgcolor: active ? 'surface.sunken' : 'transparent', borderLeft: '3px solid', borderLeftColor: active ? 'primary.main' : 'transparent', '&:hover': { bgcolor: 'surface.sunken' }, '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: -2 } }}
    >
      <VisitorAvatar visitor={r.visitor} size={42} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" fontWeight={600} noWrap>{r.name}</Typography>
        <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
          {r.visit.status === 'CHECKED_IN' ? `In ${formatDuration(visitDurationMinutes(r.visit, now))} · ${fullName(r.host)}` : `${isToday(r.visit.expectedStart) ? '' : new Date(r.visit.expectedStart).toLocaleDateString(undefined, { day: '2-digit', month: 'short' }) + ' · '}${fmtTime(r.visit.expectedStart)} · ${fullName(r.host)}`}
        </Typography>
      </Box>
      <Stack alignItems="flex-end" gap={1}>
        <VisitStatusBadge status={r.visit.status} size="xs" />
        {late && <Typography variant="caption" color="warning.dark" fontWeight={600}>Late</Typography>}
      </Stack>
    </Box>
  );
}

function DetailPanel({ r, va, onPrint, onPhoto, now }: { r: VisitRow; va: ReturnType<typeof useVisitActions>; onPrint: () => void; onPhoto: () => void; now: number }) {
  const settings = useAppSelector(selectOrgSettings);
  const v = r.visit;
  const needsPhoto = settings.checkin.requirePhotoAtCheckin && !r.visitor.photoUrl;
  const early = Date.parse(v.expectedStart) - now > settings.checkin.earlyArrivalMinutes * 60_000;
  return (
    <motion.div key={v.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={5} alignItems={{ sm: 'flex-start' }}>
        <Box sx={{ position: 'relative', flexShrink: 0 }}>
          <VisitorAvatar visitor={r.visitor} size={132} square />
          {!r.visitor.photoUrl && (
            <Button size="small" variant="contained" color="secondary" startIcon={<Camera size={14} />} onClick={onPhoto} sx={{ position: 'absolute', left: 8, right: 8, bottom: 8 }}>
              Add photo
            </Button>
          )}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <VisitStatusBadge status={v.status} />
          <Typography variant="h3" sx={{ mt: 2, fontSize: { xs: 24, md: 28 } }}>{r.name}</Typography>
          <Typography color="text.secondary">{[r.visitor.company, visitorTypeLabel[r.visitor.visitorType]].filter(Boolean).join(' · ')}</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 4, mt: 5 }}>
            {[
              ['Host', `${fullName(r.host)}`],
              ['Department', r.department?.name ?? '—'],
              ['Purpose', purposeLabel[v.purpose] + (v.groupSize > 1 ? ` · ${v.groupSize} people` : '')],
              ['Scheduled', `${fmtTime(v.expectedStart)} – ${fmtTime(v.expectedEnd)}`],
              ['Pass no.', v.visitCode],
              ['Phone', r.visitor.phone],
            ].map(([l, val]) => (
              <Box key={l}>
                <Typography variant="caption" color="text.secondary">{l}</Typography>
                <Typography variant="body2" fontWeight={550} sx={{ fontFamily: l === 'Pass no.' ? 'var(--font-mono)' : undefined }}>{val}</Typography>
              </Box>
            ))}
          </Box>
        </Box>
      </Stack>

      {v.notes && <Alert severity="info" icon={false} sx={{ mt: 5 }}><b>Note:</b> {v.notes}</Alert>}

      {/* State-specific guidance */}
      <Box sx={{ mt: 5 }}>
        {v.status === 'PENDING_APPROVAL' && (
          <Alert severity="warning" action={va.can.approve(v) ? <Button size="small" onClick={() => va.actions.approve(v)}>Approve now</Button> : undefined}>
            Not approved yet. {fullName(r.host)} has been asked to approve — the visitor cannot be checked in until then.
          </Alert>
        )}
        {(v.status === 'REJECTED' || v.status === 'CANCELLED' || v.status === 'EXPIRED' || v.status === 'NO_SHOW') && <Alert severity="error">This pass is not valid for entry ({v.status.toLowerCase().replace('_', ' ')}). Contact the host.</Alert>}
        {canCheckIn(v) && early && <Alert severity="info">Arrived early — scheduled for {fmtTime(v.expectedStart)}. You can still check them in.</Alert>}
        {canCheckIn(v) && needsPhoto && <Alert severity="warning" sx={{ mt: 2 }}>A photo is required at check-in. Capture one before continuing.</Alert>}
        {v.status === 'CHECKED_IN' && Date.parse(v.expectedEnd) < now && <Alert severity="warning">Overstay — the visit was scheduled to end at {fmtTime(v.expectedEnd)}.</Alert>}
      </Box>

      <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} sx={{ mt: 5 }}>
        {va.can.checkIn(v) && (
          needsPhoto ? (
            <Button size="large" variant="contained" startIcon={<Camera size={18} />} onClick={onPhoto} sx={{ flex: 1 }}>Capture photo to continue</Button>
          ) : (
            <Button size="large" variant="contained" startIcon={<LogIn size={18} />} onClick={() => va.actions.checkIn(v)} disabled={va.pending} sx={{ flex: 1 }}>Check in</Button>
          )
        )}
        {va.can.checkOut(v) && <Button size="large" variant="contained" startIcon={<LogOut size={18} />} onClick={() => va.actions.checkOut(v)} disabled={va.pending} sx={{ flex: 1 }}>Check out</Button>}
        {(va.can.checkIn(v) || v.status === 'CHECKED_IN') && <Button size="large" variant="outlined" startIcon={<Printer size={18} />} onClick={onPrint}>Print pass</Button>}
      </Stack>
      {v.status === 'CHECKED_IN' && (
        <Stack direction="row" gap={2} sx={{ mt: 2 }} flexWrap="wrap">
          {va.can.extend(v) && <Button size="small" startIcon={<Clock size={15} />} onClick={() => va.actions.extend(v, 60)}>Extend 1h</Button>}
          <Button size="small" startIcon={<ShieldAlert size={15} />} onClick={() => va.actions.incident(v)}>Report incident</Button>
          <Button size="small" color="error" startIcon={<LogOut size={15} />} onClick={() => va.actions.forceCheckOut(v)}>Force check-out</Button>
        </Stack>
      )}
      {canCheckIn(v) && Date.parse(v.expectedStart) < now - 60 * 60_000 && (
        <Button size="small" sx={{ mt: 2 }} startIcon={<UserRoundX size={15} />} onClick={() => va.actions.noShow(v)}>Mark as no-show</Button>
      )}
    </motion.div>
  );
}

export default function DeskPage() {
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('lg'));
  const now = useNow(30_000);
  const online = useOnline();
  const demo = useIsDemo();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const { run } = useAsyncAction();
  const va = useVisitActions();
  const [mode, setMode] = useState<Mode>('arrivals');
  const [q, setQ] = useState('');
  const [selId, setSelId] = useState<string | null>(null);
  const [scan, setScan] = useState(false);
  const [photoFor, setPhotoFor] = useState<VisitRow | null>(null);
  const [printing, setPrinting] = useState<VisitRow | null>(null);
  const [poster, setPoster] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const all = useVisitRows();
  const today = all.filter((r) => isToday(r.visit.expectedStart) || r.visit.status === 'CHECKED_IN');
  const stats = {
    expected: today.filter((r) => ['APPROVED', 'INVITED', 'PENDING_APPROVAL'].includes(r.visit.status)).length,
    inside: all.filter((r) => r.visit.status === 'CHECKED_IN').length,
    out: today.filter((r) => r.visit.status === 'CHECKED_OUT' && isToday(r.visit.actualCheckOut!)).length,
    pending: today.filter((r) => r.visit.status === 'PENDING_APPROVAL').length,
  };

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    const digits = term.replace(/\D/g, '');
    const base = term
      ? all.filter((r) => ['APPROVED', 'INVITED', 'PENDING_APPROVAL', 'CHECKED_IN'].includes(r.visit.status) && Date.parse(r.visit.expectedEnd) > now - 12 * 3_600_000)
      : mode === 'onsite'
        ? all.filter((r) => r.visit.status === 'CHECKED_IN')
        : today.filter((r) => ['APPROVED', 'INVITED', 'PENDING_APPROVAL'].includes(r.visit.status));
    const filtered = term
      ? base.filter((r) => {
          const hay = `${r.name} ${r.visitor.company ?? ''} ${r.visit.visitCode} ${r.visitor.visitorCode} ${r.visit.passToken}`.toLowerCase();
          return hay.includes(term) || (digits.length >= 4 && r.visitor.phone.replace(/\D/g, '').includes(digits));
        })
      : base;
    return filtered.sort((a, b) => (mode === 'onsite' && !term ? Date.parse(b.visit.actualCheckIn ?? '') - Date.parse(a.visit.actualCheckIn ?? '') : Date.parse(a.visit.expectedStart) - Date.parse(b.visit.expectedStart)));
  }, [q, all, today, mode, now]);

  const selected = all.find((r) => r.visit.id === selId) ?? null;

  const onScan = useCallback(
    (text: string) => {
      setScan(false);
      const token = parsePassToken(text);
      const hit = all.find((r) => (token && r.visit.passToken === token) || r.visit.visitCode.toLowerCase() === text.trim().toLowerCase());
      if (!hit) {
        toast('Pass not recognised. Check the code or search by name.', 'error');
        return;
      }
      setSelId(hit.visit.id);
      setQ('');
      toast(`Pass found — ${hit.name}`, 'success');
    },
    [all, toast],
  );

  const print = (r: VisitRow) => {
    setPrinting(r);
    setTimeout(() => window.print(), 80);
  };

  const list = (
    <Panel padded={false} sx={{ height: { lg: 'calc(100dvh - 330px)' }, minHeight: 360 }}>
      <Box sx={{ p: 4, borderBottom: 1, borderColor: 'divider' }}>
        <Stack direction="row" gap={2}>
          <TextField
            inputRef={searchRef}
            autoFocus={desktop}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Name, phone, pass no. or visitor ID"
            inputProps={{ 'aria-label': 'Search visitors at the desk' }}
            InputProps={{
              startAdornment: <InputAdornment position="start"><Search size={18} /></InputAdornment>,
              endAdornment: q ? <IconButton size="small" aria-label="Clear" onClick={() => setQ('')}><X size={14} /></IconButton> : undefined,
              sx: { fontSize: 15, '& input': { py: 1.5 } },
            }}
          />
          <Button variant="contained" color="secondary" startIcon={<QrCode size={17} />} onClick={() => setScan(true)} sx={{ flexShrink: 0 }}>
            Scan
          </Button>
        </Stack>
        {!q && (
          <ToggleButtonGroup exclusive size="small" value={mode} onChange={(_, m) => m && setMode(m)} sx={{ mt: 3, width: '100%', '& .MuiToggleButton-root': { flex: 1, textTransform: 'none', fontWeight: 600 } }}>
            <ToggleButton value="arrivals">Arrivals · {stats.expected}</ToggleButton>
            <ToggleButton value="onsite">On site · {stats.inside}</ToggleButton>
          </ToggleButtonGroup>
        )}
      </Box>
      <Box sx={{ overflowY: 'auto', flex: 1 }}>
        {results.length === 0 ? (
          <EmptyState icon={q ? Search : mode === 'onsite' ? LogOut : LogIn} title={q ? 'No matching visitor' : mode === 'onsite' ? 'Nobody on site' : 'No more arrivals today'} description={q ? 'Try the phone number or pass number, or register a walk-in.' : undefined} compact />
        ) : (
          <AnimatePresence initial={false}>
            {results.slice(0, 60).map((r) => (
              <motion.div key={r.visit.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <ResultRow r={r} active={r.visit.id === selId} onClick={() => setSelId(r.visit.id)} now={now} />
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </Box>
    </Panel>
  );

  const detail = selected ? (
    <DetailPanel r={selected} va={va} now={now} onPrint={() => print(selected)} onPhoto={() => setPhotoFor(selected)} />
  ) : (
    <EmptyState icon={QrCode} title="Scan a pass or pick a visitor" description="Search by name, phone or pass number — or scan the QR code on the visitor's pass." action={<Button variant="contained" color="secondary" startIcon={<QrCode size={16} />} onClick={() => setScan(true)}>Scan QR code</Button>} />
  );

  return (
    <>
      <PageHeader
        title="Reception Desk"
        description="Check visitors in and out. Hosts are notified automatically."
        actions={
          <>
            <Button variant="outlined" startIcon={<QrCode size={15} />} onClick={() => setPoster(true)}>Self-registration QR</Button>
            <Button component={RouterLink} to="/app/visitors/new" variant="outlined">Register walk-in</Button>
          </>
        }
      />
      <LobbyPosterDialog open={poster} onClose={() => setPoster(false)} />
      {!demo && !online && <Alert severity="warning" sx={{ mb: 5 }}>You're offline. Check-ins and check-outs are paused until the server can confirm them — nothing will be recorded twice.</Alert>}
      <Box sx={{ mb: 5 }}>
        <KpiStrip
          items={[
            { label: 'Still expected today', value: stats.expected },
            { label: 'On site now', value: stats.inside, accent: stats.inside > 0 },
            { label: 'Checked out today', value: stats.out },
            { label: 'Awaiting approval', value: stats.pending },
          ]}
        />
      </Box>
      {desktop ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: '400px minmax(0,1fr)', gap: 5, alignItems: 'start' }}>
          {list}
          <Panel sx={{ minHeight: 480 }}>{detail}</Panel>
        </Box>
      ) : (
        <>
          {list}
          <Drawer anchor="bottom" open={!!selected} onClose={() => setSelId(null)} PaperProps={{ sx: { borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '92dvh', p: 5, pb: 8 } }}>
            <Box sx={{ width: 40, height: 4, borderRadius: 2, bgcolor: 'divider', mx: 'auto', mb: 4 }} />
            {selected && detail}
          </Drawer>
        </>
      )}

      <QrScanner open={scan} onClose={() => setScan(false)} onResult={onScan} />
      <Dialog open={!!photoFor} onClose={() => setPhotoFor(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Capture visitor photo</DialogTitle>
        <DialogContent>
          {photoFor && (
            <PhotoCapture
              onChange={async (url, blob) => {
                if (!url) return;
                const r = await run(() => dispatch(updateVisitor({ ...photoFor.visitor, photoUrl: url }, blob)), 'Photo saved');
                if (r) setPhotoFor(null);
              }}
            />
          )}
          <Stack direction="row" justifyContent="flex-end" sx={{ mt: 4 }}>
            <Button onClick={() => setPhotoFor(null)} startIcon={<Check size={15} />}>Done</Button>
          </Stack>
        </DialogContent>
      </Dialog>
      {printing && <PrintableTicket data={{ visit: printing.visit, visitor: printing.visitor, host: printing.host, department: printing.department, facility: printing.facility }} />}
      {va.dialogs}
    </>
  );
}
