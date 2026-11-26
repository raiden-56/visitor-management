import { Alert, Box, Button, Checkbox, CircularProgress, FormControlLabel, InputAdornment, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, HelpCircle, LogOut, Search, UserRound, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize, Minimize, WifiOff } from 'lucide-react';
import { useOnline } from '@/hooks';
import { KioskHome, KioskLookupPanel, type KioskView } from './KioskPanels';
import { useKioskDevice } from './kioskDevice';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { purposeLabel, visitorTypeLabel } from '@/app/config/labels';
import { useAppSelector } from '@/app/store';
import { LogoMark } from '@/components/common/Logo';
import { EmptyState } from '@/components/common/States';
import { PhotoCapture } from '@/components/visitor/PhotoCapture';
import { useDebounced } from '@/hooks';
import type { PublicHost, SelfRegistration } from '@/services/api/endpoints';
import type { Gender, VisitPurpose, VisitorType } from '@/types';
import { font, palette } from '@/theme/tokens';
import { useSelfService } from './useSelfService';
import { DoorClosed } from 'lucide-react';

const STEPS = ['About you', 'Your visit', 'Photo & consent'];
const TYPES: VisitorType[] = ['GUEST', 'CLIENT', 'VENDOR', 'INTERVIEW', 'CONTRACTOR', 'DELIVERY', 'OTHER'];
const PURPOSES: VisitPurpose[] = ['MEETING', 'INTERVIEW', 'BUSINESS', 'DELIVERY', 'MAINTENANCE', 'TRAINING', 'PERSONAL', 'OTHER'];
const GENDERS: [Gender, string][] = [['FEMALE', 'Female'], ['MALE', 'Male'], ['OTHER', 'Other'], ['UNDISCLOSED', 'Prefer not to say']];
const IDLE_RESET_MS = 2 * 60_000;

function Chip({ selected, children, onClick }: { selected: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <Box
      component="button"
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      sx={{
        all: 'unset',
        cursor: 'pointer',
        px: 3.5,
        py: 2,
        borderRadius: '10px',
        fontSize: 14,
        fontWeight: 550,
        border: '1.5px solid',
        borderColor: selected ? 'primary.main' : 'divider',
        bgcolor: selected ? 'rgba(36,107,69,.08)' : 'background.paper',
        color: selected ? 'primary.main' : 'text.primary',
        transition: 'all .15s',
        '&:focus-visible': { outline: 2, outlineStyle: 'solid', outlineColor: 'primary.main', outlineOffset: 2 },
      }}
    >
      {children}
    </Box>
  );
}

const blank = { firstName: '', lastName: '', phone: '', email: '', company: '', gender: 'UNDISCLOSED' as Gender, visitorType: 'GUEST' as VisitorType, purpose: 'MEETING' as VisitPurpose, durationHours: 1, notes: '' };

export default function SelfRegisterPage() {
  const { orgCode = '', facilityCode = '' } = useParams();
  const [params] = useSearchParams();
  const kiosk = params.get('kiosk') === '1';
  const navigate = useNavigate();
  const staff = useAppSelector((s) => s.session.user);
  const { info, error, loading, searchHosts, register, kiosk: kioskLookup, demo } = useSelfService(orgCode, facilityCode);
  const online = useOnline();
  const offline = !online && !demo;
  const { fullscreen, toggleFullscreen, canFullscreen } = useKioskDevice(kiosk);
  const [view, setView] = useState<KioskView>(kiosk ? 'home' : 'register');
  const goHome = useCallback(() => setView(kiosk ? 'home' : 'register'), [kiosk]);

  const [step, setStep] = useState(0);
  const [f, setF] = useState(blank);
  const [host, setHost] = useState<PublicHost | null>(null);
  const [unknownHost, setUnknownHost] = useState(false);
  const [departmentId, setDepartmentId] = useState('');
  const [q, setQ] = useState('');
  const [results, setResults] = useState<PublicHost[]>([]);
  const [searching, setSearching] = useState(false);
  const [photo, setPhoto] = useState<{ url?: string; blob?: Blob | null }>({});
  const [consent, setConsent] = useState(false);
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const query = useDebounced(q, 250);
  const idle = useRef<number | undefined>(undefined);

  // Kiosk: clear a half-finished form after 2 minutes of inactivity (privacy on shared devices)
  useEffect(() => {
    if (!kiosk) return;
    const reset = () => {
      window.clearTimeout(idle.current);
      idle.current = window.setTimeout(() => {
        setF(blank); setHost(null); setPhoto({}); setConsent(false); setStep(0); setQ(''); setTouched(false); setUnknownHost(false); setView('home');
      }, IDLE_RESET_MS);
    };
    reset();
    window.addEventListener('pointerdown', reset);
    window.addEventListener('keydown', reset);
    return () => {
      window.clearTimeout(idle.current);
      window.removeEventListener('pointerdown', reset);
      window.removeEventListener('keydown', reset);
    };
  }, [kiosk]);

  useEffect(() => {
    let alive = true;
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    searchHosts(query)
      .then((r) => alive && setResults(r))
      .catch(() => alive && setResults([]))
      .finally(() => alive && setSearching(false));
    return () => {
      alive = false;
    };
  }, [query, searchHosts]);

  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const errors: Record<string, string>[] = [
    {
      firstName: !f.firstName.trim() ? 'Required' : '',
      lastName: !f.lastName.trim() ? 'Required' : '',
      phone: !/^\+?\d[\d\s-]{7,15}\d$/.test(f.phone.trim()) ? 'Enter a valid mobile number' : '',
      email: info?.policy.emailRequired && !/^\S+@\S+\.\S+$/.test(f.email) ? 'Required' : f.email && !/^\S+@\S+\.\S+$/.test(f.email) ? 'Enter a valid email' : '',
    },
    { host: !host && !(unknownHost && departmentId) ? (unknownHost ? 'Choose a department' : 'Find the person you are visiting') : '' },
    { photo: info?.policy.photoRequired && !photo.url ? 'Please add a photo' : '', consent: !consent ? 'Please accept to continue' : '' },
  ];
  const stepValid = (i: number) => !Object.values(errors[i]).some(Boolean);
  const err = (k: string) => (touched ? errors[step][k] ?? '' : '');

  const next = () => {
    setTouched(true);
    if (!stepValid(step)) return;
    setTouched(false);
    setStep((s) => s + 1);
  };

  const submit = async () => {
    setTouched(true);
    if (![0, 1, 2].every(stepValid)) return;
    setSubmitting(true);
    setSubmitError(null);
    const data: SelfRegistration = {
      firstName: f.firstName.trim(),
      lastName: f.lastName.trim(),
      phone: f.phone.trim(),
      email: f.email.trim() || undefined,
      company: f.company.trim() || undefined,
      gender: f.gender,
      visitorType: f.visitorType,
      purpose: f.purpose,
      hostUserId: unknownHost ? undefined : host?.id,
      departmentId: unknownHost ? departmentId : undefined,
      durationHours: f.durationHours,
      notes: f.notes.trim() || undefined,
      consent: true,
    };
    try {
      const r = await register(data, photo);
      navigate(`/pass/${r.passToken}${kiosk ? '?kiosk=1' : ''}`, { state: { fresh: !r.duplicate, selfService: true, duplicate: r.duplicate, kioskReturn: `/visit/${orgCode}/${facilityCode}?kiosk=1` } });
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Registration failed. Please see reception.');
      setSubmitting(false);
    }
  };

  if (loading)
    return (
      <Box sx={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}>
        <CircularProgress size={28} />
      </Box>
    );

  if (error || !info)
    return (
      <Box sx={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', p: 5 }}>
        <EmptyState icon={DoorClosed} title="Registration unavailable" description={error ?? 'This page could not be loaded.'} action={staff ? <Button component={RouterLink} to="/app/overview" variant="outlined">Back to GateFlow</Button> : undefined} />
      </Box>
    );

  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: 'background.default', display: 'flex', flexDirection: 'column' }}>
      {/* Branded header */}
      <Box sx={{ bgcolor: palette.deepGreen, color: '#F7F7F3', px: { xs: 5, md: 10 }, pt: { xs: 6, md: 8 }, pb: { xs: 14, md: 16 }, backgroundImage: 'linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.035) 1px, transparent 1px)', backgroundSize: '40px 40px' }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ maxWidth: 640, mx: 'auto' }}>
          <Stack direction="row" alignItems="center" gap={2.5}>
            <LogoMark size={30} inverted />
            <Box>
              <Typography sx={{ fontWeight: 700, color: '#fff', lineHeight: 1.1 }}>{info.organization.name}</Typography>
              <Typography sx={{ fontSize: 12.5, color: 'rgba(255,255,255,.65)' }}>{info.facility.name}</Typography>
            </Box>
          </Stack>
          <Stack direction="row" gap={1}>
            {kiosk && canFullscreen && (
              <Button size="small" startIcon={fullscreen ? <Minimize size={14} /> : <Maximize size={14} />} onClick={toggleFullscreen} sx={{ color: 'rgba(255,255,255,.7)' }}>
                {fullscreen ? 'Exit full screen' : 'Full screen'}
              </Button>
            )}
            {staff && kiosk && (
              <Button size="small" startIcon={<LogOut size={14} />} onClick={() => navigate('/app/desk')} sx={{ color: 'rgba(255,255,255,.7)' }}>
                Exit kiosk
              </Button>
            )}
          </Stack>
        </Stack>
        <Box sx={{ maxWidth: 640, mx: 'auto', mt: { xs: 8, md: 10 } }}>
          <Typography sx={{ fontFamily: font.mono, fontSize: 12, color: palette.lime }}>{kiosk ? 'Visitor sign-in' : 'Visitor registration'}</Typography>
          <Typography sx={{ fontSize: { xs: 28, md: 36 }, fontWeight: 650, letterSpacing: '-0.03em', color: '#fff', mt: 1 }}>{view === 'home' ? 'Welcome! Please sign in here.' : view === 'check-out' ? 'Thanks for visiting.' : info.policy.welcomeMessage}</Typography>
        </Box>
      </Box>

      {/* Form card */}
      <Box sx={{ px: { xs: 3, md: 6 }, mt: { xs: -10, md: -12 }, pb: 10, flex: 1 }}>
        <Box sx={{ maxWidth: 640, mx: 'auto', bgcolor: 'background.paper', borderRadius: '18px', border: 1, borderColor: 'divider', boxShadow: '0 20px 50px -20px rgba(16,38,26,.25)', p: { xs: 5, md: 8 } }}>
          {offline && (
            <Alert severity="warning" icon={<WifiOff size={18} />} sx={{ mb: 5 }}>
              No internet connection. Registration and sign-in are paused — please see reception.
            </Alert>
          )}
          {view === 'home' ? (
            <KioskHome onSelect={setView} selfCheckIn={info.policy.selfCheckIn} selfCheckOut={info.policy.selfCheckOut} admit={info.policy.admitWithoutApproval} />
          ) : view === 'check-in' || view === 'check-out' ? (
            <KioskLookupPanel key={view} kind={view} onDone={goHome} lookup={kioskLookup} offline={offline} />
          ) : (
          <>
          {/* Progress */}
          <Stack direction="row" gap={2} sx={{ mb: 7 }} role="list" aria-label="Registration steps">
            {STEPS.map((s, i) => (
              <Box key={s} role="listitem" aria-current={i === step ? 'step' : undefined} sx={{ flex: 1 }}>
                <Box sx={{ height: 4, borderRadius: 2, bgcolor: i <= step ? 'primary.main' : 'divider', transition: 'background-color .3s' }} />
                <Typography variant="caption" sx={{ display: 'block', mt: 1.5, fontWeight: i === step ? 650 : 500, color: i === step ? 'text.primary' : 'text.secondary' }}>
                  {i + 1}. {s}
                </Typography>
              </Box>
            ))}
          </Stack>

          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }}>
              {step === 0 && (
                <Stack gap={4}>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 4 }}>
                    <TextField size="medium" label="First name *" value={f.firstName} onChange={set('firstName')} error={!!err('firstName')} helperText={err('firstName') || ' '} autoComplete="given-name" />
                    <TextField size="medium" label="Last name *" value={f.lastName} onChange={set('lastName')} error={!!err('lastName')} helperText={err('lastName') || ' '} autoComplete="family-name" />
                    <TextField size="medium" label="Mobile number *" type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} error={!!err('phone')} helperText={err('phone') || ' '} placeholder="+91 98765 43210" autoComplete="tel" />
                    <TextField size="medium" label={`Email${info.policy.emailRequired ? ' *' : ''}`} type="email" value={f.email} onChange={set('email')} error={!!err('email')} helperText={err('email') || 'We’ll send your pass here'} autoComplete="email" />
                    <TextField size="medium" label="Company" value={f.company} onChange={set('company')} sx={{ gridColumn: { sm: 'span 2' } }} autoComplete="organization" />
                  </Box>
                  <Box>
                    <Typography variant="subtitle2" sx={{ mb: 2 }}>I am a…</Typography>
                    <Stack direction="row" gap={2} flexWrap="wrap">
                      {TYPES.map((t) => <Chip key={t} selected={f.visitorType === t} onClick={() => setF((x) => ({ ...x, visitorType: t }))}>{visitorTypeLabel[t]}</Chip>)}
                    </Stack>
                  </Box>
                  <Box>
                    <Typography variant="subtitle2" sx={{ mb: 2 }}>Gender</Typography>
                    <Stack direction="row" gap={2} flexWrap="wrap">
                      {GENDERS.map(([g, l]) => <Chip key={g} selected={f.gender === g} onClick={() => setF((x) => ({ ...x, gender: g }))}>{l}</Chip>)}
                    </Stack>
                  </Box>
                </Stack>
              )}

              {step === 1 && (
                <Stack gap={5}>
                  <Box>
                    <Typography variant="subtitle1" fontWeight={650} sx={{ mb: 3 }}>Who are you visiting?</Typography>
                    {!unknownHost && (
                      host ? (
                        <Stack direction="row" alignItems="center" gap={3} sx={{ p: 3.5, borderRadius: '12px', border: '1.5px solid', borderColor: 'primary.main', bgcolor: 'rgba(36,107,69,.06)' }}>
                          <Box sx={{ width: 40, height: 40, borderRadius: '50%', bgcolor: 'primary.main', color: '#fff', display: 'grid', placeItems: 'center' }}><UserRound size={18} /></Box>
                          <Box sx={{ flex: 1 }}>
                            <Typography fontWeight={650}>{host.name}</Typography>
                            <Typography variant="body2" color="text.secondary">{host.department}</Typography>
                          </Box>
                          <Button size="small" startIcon={<X size={14} />} onClick={() => { setHost(null); setQ(''); }}>Change</Button>
                        </Stack>
                      ) : (
                        <>
                          <TextField
                            size="medium"
                            autoFocus
                            placeholder="Type your host's first or last name"
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            error={!!err('host')}
                            helperText={err('host') || 'Type at least 2 letters'}
                            inputProps={{ 'aria-label': 'Search for your host' }}
                            InputProps={{ startAdornment: <InputAdornment position="start">{searching ? <CircularProgress size={16} /> : <Search size={18} />}</InputAdornment> }}
                          />
                          <Stack gap={1.5} sx={{ mt: 2 }}>
                            {results.map((r) => (
                              <Box key={r.id} component="button" type="button" onClick={() => setHost(r)} sx={{ all: 'unset', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3, px: 3.5, py: 2.5, borderRadius: '10px', border: 1, borderColor: 'divider', '&:hover, &:focus-visible': { borderColor: 'primary.main', bgcolor: 'surface.sunken' } }}>
                                <UserRound size={18} />
                                <Box sx={{ flex: 1 }}>
                                  <Typography fontWeight={600}>{r.name}</Typography>
                                  <Typography variant="caption" color="text.secondary">{r.department}</Typography>
                                </Box>
                                <ArrowRight size={16} />
                              </Box>
                            ))}
                            {query.trim().length >= 2 && !searching && results.length === 0 && (
                              <Typography variant="body2" color="text.secondary" sx={{ px: 1 }}>No one found with that name.</Typography>
                            )}
                          </Stack>
                        </>
                      )
                    )}
                    {info.policy.allowUnknownHost && !host && (
                      <Box sx={{ mt: 3 }}>
                        <FormControlLabel control={<Checkbox checked={unknownHost} onChange={(e) => setUnknownHost(e.target.checked)} />} label={<Stack direction="row" gap={1.5} alignItems="center"><HelpCircle size={15} /><Typography variant="body2">I don't know who I'm meeting</Typography></Stack>} />
                        {unknownHost && (
                          <TextField select size="medium" label="Which department? *" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} error={!!err('host')} helperText={err('host') || 'Reception or the department will look after you'} sx={{ mt: 2 }}>
                            {info.departments.map((d) => <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>)}
                          </TextField>
                        )}
                      </Box>
                    )}
                  </Box>
                  <Box>
                    <Typography variant="subtitle2" sx={{ mb: 2 }}>Purpose of visit</Typography>
                    <Stack direction="row" gap={2} flexWrap="wrap">
                      {PURPOSES.map((p) => <Chip key={p} selected={f.purpose === p} onClick={() => setF((x) => ({ ...x, purpose: p }))}>{purposeLabel[p]}</Chip>)}
                    </Stack>
                  </Box>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '180px 1fr' }, gap: 4 }}>
                    <TextField select size="medium" label="How long?" value={f.durationHours} onChange={(e) => setF((x) => ({ ...x, durationHours: Number(e.target.value) }))}>
                      {[0.5, 1, 2, 3, 4, 8].filter((h) => h <= info.policy.maxVisitHours).map((h) => <MenuItem key={h} value={h}>{h < 1 ? '30 minutes' : `${h} hour${h > 1 ? 's' : ''}`}</MenuItem>)}
                    </TextField>
                    <TextField size="medium" label="Anything reception should know?" value={f.notes} onChange={set('notes')} inputProps={{ maxLength: 300 }} />
                  </Box>
                </Stack>
              )}

              {step === 2 && (
                <Stack gap={5}>
                  <Box>
                    <Typography variant="subtitle1" fontWeight={650} sx={{ mb: 1 }}>Your photo{info.policy.photoRequired ? ' *' : ''}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>It's printed on your visitor pass so security can recognise you.</Typography>
                    <PhotoCapture value={photo.url} onChange={(url, blob) => setPhoto({ url: url ?? undefined, blob })} error={err('photo') || undefined} />
                  </Box>
                  <Box sx={{ p: 4, borderRadius: '12px', bgcolor: 'surface.sunken', border: 1, borderColor: err('consent') ? 'error.main' : 'divider' }}>
                    <Typography variant="subtitle2">Privacy notice</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{info.policy.consentText}</Typography>
                    <FormControlLabel sx={{ mt: 2 }} control={<Checkbox checked={consent} onChange={(e) => setConsent(e.target.checked)} />} label={<Typography variant="body2">I have read and accept this notice *</Typography>} />
                  </Box>
                  {submitError && <Alert severity="error">{submitError}</Alert>}
                </Stack>
              )}
            </motion.div>
          </AnimatePresence>

          <Stack direction="row" gap={3} sx={{ mt: 7 }}>
            {(step > 0 || kiosk) && (
              <Button size="large" startIcon={<ArrowLeft size={17} />} onClick={() => { setTouched(false); if (step > 0) setStep((s) => s - 1); else goHome(); }} sx={{ minHeight: 52 }}>
                Back
              </Button>
            )}
            <Box sx={{ flex: 1 }} />
            {step < 2 ? (
              <Button size="large" variant="contained" endIcon={<ArrowRight size={17} />} onClick={next} sx={{ minHeight: 52, px: 8 }}>
                Continue
              </Button>
            ) : (
              <Button size="large" variant="contained" startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : <Check size={17} />} onClick={submit} disabled={submitting || offline} sx={{ minHeight: 52, px: 8 }}>
                {submitting ? 'Sending…' : info.policy.admitWithoutApproval ? 'Sign me in' : 'Get my visitor pass'}
              </Button>
            )}
          </Stack>
          </>
          )}
        </Box>
        <Typography variant="body2" color="text.secondary" textAlign="center" sx={{ mt: 6 }}>
          Need help? Please ask at reception.{!info.policy.admitWithoutApproval && ' New visitors must be approved by their host before entering.'}
        </Typography>
        {kiosk && !staff && (
          <Typography textAlign="center" sx={{ mt: 4 }}>
            <Box component={RouterLink} to="/login" sx={{ color: 'text.disabled', fontSize: 12, textDecoration: 'none' }}>Staff sign-in</Box>
          </Typography>
        )}
      </Box>
    </Box>
  );
}
