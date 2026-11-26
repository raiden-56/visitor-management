import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { ArrowLeft, Clock, Delete, LogIn, LogOut, QrCode, UserPlus, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { QrScanner } from '@/components/visitor/QrScanner';
import type { KioskLookup, KioskResult } from '@/services/api/endpoints';
import { font, palette } from '@/theme/tokens';
import { fmtTime } from '@/utils/format';

export type KioskView = 'home' | 'register' | 'check-in' | 'check-out';

function Tile({ icon: Icon, title, text, onClick, primary }: { icon: LucideIcon; title: string; text: string; onClick: () => void; primary?: boolean }) {
  return (
    <Box
      component="button"
      type="button"
      onClick={onClick}
      sx={{
        all: 'unset',
        boxSizing: 'border-box',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        p: { xs: 5, md: 6 },
        minHeight: { xs: 96, md: 120 },
        borderRadius: '18px',
        bgcolor: primary ? palette.deepGreen : 'background.paper',
        color: primary ? '#fff' : 'text.primary',
        border: '1.5px solid',
        borderColor: primary ? palette.deepGreen : 'divider',
        boxShadow: primary ? '0 18px 40px -18px rgba(23,76,52,.6)' : 'none',
        transition: 'transform .15s, border-color .15s',
        '&:hover': { borderColor: primary ? palette.deepGreen : 'primary.main' },
        '&:active': { transform: 'scale(.985)' },
        '&:focus-visible': { outline: 3, outlineStyle: 'solid', outlineColor: palette.lime, outlineOffset: 3 },
      }}
    >
      <Box sx={{ width: 56, height: 56, borderRadius: '14px', display: 'grid', placeItems: 'center', flexShrink: 0, bgcolor: primary ? 'rgba(200,243,107,.16)' : 'surface.sunken', color: primary ? palette.lime : 'primary.main' }}>
        <Icon size={26} />
      </Box>
      <Box>
        <Typography sx={{ fontSize: { xs: 19, md: 22 }, fontWeight: 650, color: 'inherit', letterSpacing: '-0.01em' }}>{title}</Typography>
        <Typography sx={{ fontSize: 14.5, color: primary ? 'rgba(255,255,255,.7)' : 'text.secondary', mt: 0.5 }}>{text}</Typography>
      </Box>
    </Box>
  );
}

/** Entrance kiosk home — replaces the "Name / Whom to meet / Time in / Time out" columns of a visitor book. */
export function KioskHome({ onSelect, selfCheckIn, selfCheckOut, admit }: { onSelect: (v: KioskView) => void; selfCheckIn: boolean; selfCheckOut: boolean; admit: boolean }) {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);
  return (
    <Stack gap={4}>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 2 }}>
        <Typography sx={{ fontSize: { xs: 20, md: 24 }, fontWeight: 650 }}>How can we help?</Typography>
        <Typography sx={{ fontFamily: font.mono, color: 'text.secondary', fontSize: 15 }}>{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Typography>
      </Stack>
      <Tile primary icon={UserPlus} title="I'm a new visitor" text={admit ? 'Sign in here — takes under a minute' : 'Register and we’ll notify the person you’re visiting'} onClick={() => onSelect('register')} />
      {selfCheckIn && <Tile icon={LogIn} title="I have an invitation or pass" text="Check in with your QR pass or mobile number" onClick={() => onSelect('check-in')} />}
      {selfCheckOut && <Tile icon={LogOut} title="I'm leaving" text="Sign out so we know you’ve left safely" onClick={() => onSelect('check-out')} />}
    </Stack>
  );
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back'];

/** Self check-in / sign-out by phone number (on-screen keypad) or by scanning the pass QR. */
export function KioskLookupPanel({ kind, onDone, lookup, offline }: { kind: 'check-in' | 'check-out'; onDone: () => void; lookup: (kind: 'check-in' | 'check-out', l: KioskLookup) => Promise<KioskResult>; offline: boolean }) {
  const [digits, setDigits] = useState('');
  const [scan, setScan] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<KioskResult | null>(null);
  const [countdown, setCountdown] = useState(10);

  const run = useCallback(
    async (l: KioskLookup) => {
      setBusy(true);
      setError(null);
      try {
        setResult(await lookup(kind, l));
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Something went wrong. Please see reception.');
      } finally {
        setBusy(false);
      }
    },
    [kind, lookup],
  );

  const onScan = useCallback(
    (text: string) => {
      setScan(false);
      void run({ token: text });
    },
    [run],
  );

  // Return to the welcome screen automatically after a result
  useEffect(() => {
    if (!result) return;
    const t = setInterval(() => setCountdown((c) => c - 1), 1000);
    return () => clearInterval(t);
  }, [result]);
  useEffect(() => {
    if (countdown <= 0) onDone();
  }, [countdown, onDone]);

  if (result) {
    const good = result.result === 'CHECKED_IN' || result.result === 'CHECKED_OUT' || result.result === 'ALREADY_IN';
    const title =
      result.result === 'CHECKED_IN' ? `Welcome, ${result.name}` : result.result === 'CHECKED_OUT' ? `Goodbye, ${result.name}` : result.result === 'ALREADY_IN' ? `You're already signed in, ${result.name}` : `Almost there, ${result.name}`;
    const text =
      result.result === 'CHECKED_IN'
        ? `${result.host ?? 'Your host'} has been told you've arrived. Please wait in the lobby.`
        : result.result === 'CHECKED_OUT'
          ? 'You have been signed out. Thank you for visiting — please return your visitor badge.'
          : result.result === 'ALREADY_IN'
            ? `Signed in at ${fmtTime(result.at)}. If you're leaving, choose "I'm leaving".`
            : `Your visit is waiting for approval from ${result.host ?? 'your host'}. Please take a seat — reception will call you.`;
    return (
      <Stack alignItems="center" textAlign="center" sx={{ py: { xs: 6, md: 10 } }} role="status">
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }}>
          <Box sx={{ width: 88, height: 88, borderRadius: '50%', bgcolor: good ? palette.deepGreen : palette.graphite, color: good ? palette.lime : palette.amber, display: 'grid', placeItems: 'center' }}>
            {good ? <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, delay: 0.2 }} /></svg> : <Clock size={38} />}
          </Box>
        </motion.div>
        <Typography sx={{ fontSize: { xs: 24, md: 30 }, fontWeight: 650, letterSpacing: '-0.02em', mt: 6 }}>{title}</Typography>
        <Typography color="text.secondary" sx={{ mt: 2, fontSize: 16, maxWidth: 440 }}>{text}</Typography>
        <Button size="large" variant="contained" onClick={onDone} sx={{ mt: 8, minHeight: 52, px: 10 }}>Done ({countdown}s)</Button>
      </Stack>
    );
  }

  const press = (k: string) => {
    setError(null);
    if (k === 'back') setDigits((d) => d.slice(0, -1));
    else if (k === 'clear') setDigits('');
    else setDigits((d) => (d.length >= 13 ? d : d + k));
  };
  const formatted = digits.replace(/^(\d{5})(\d)/, '$1 $2');

  return (
    <Stack gap={5}>
      <Stack direction="row" alignItems="center" gap={2}>
        <Button startIcon={<ArrowLeft size={18} />} onClick={onDone} size="large">Back</Button>
        <Typography sx={{ fontSize: { xs: 20, md: 22 }, fontWeight: 650 }}>{kind === 'check-in' ? 'Check in' : 'Sign out'}</Typography>
      </Stack>

      <Button size="large" variant="outlined" startIcon={<QrCode size={20} />} onClick={() => setScan(true)} disabled={offline || busy} sx={{ minHeight: 60, fontSize: 16 }}>
        Scan my pass QR code
      </Button>
      <Typography textAlign="center" color="text.secondary" variant="body2">or enter your mobile number</Typography>

      <Box sx={{ textAlign: 'center', py: 3, borderRadius: '12px', border: '1.5px solid', borderColor: error ? 'error.main' : 'divider', fontFamily: font.mono, fontSize: { xs: 28, md: 34 }, letterSpacing: '0.06em', minHeight: 64 }} aria-live="polite" aria-label="Mobile number">
        {formatted || <Box component="span" sx={{ color: 'text.disabled', fontSize: 20, letterSpacing: 0, fontFamily: font.sans }}>Mobile number</Box>}
      </Box>
      {error && <Alert severity="error">{error}</Alert>}

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2.5 }}>
        {KEYS.map((k) => (
          <Box
            key={k}
            component="button"
            type="button"
            onClick={() => press(k)}
            aria-label={k === 'back' ? 'Delete' : k === 'clear' ? 'Clear' : k}
            sx={{ all: 'unset', cursor: 'pointer', height: { xs: 60, md: 68 }, borderRadius: '12px', bgcolor: k.length > 1 ? 'transparent' : 'surface.sunken', display: 'grid', placeItems: 'center', fontSize: k.length > 1 ? 14 : 26, fontWeight: 600, color: k.length > 1 ? 'text.secondary' : 'text.primary', '&:active': { bgcolor: 'divider' }, '&:focus-visible': { outline: 2, outlineStyle: 'solid', outlineColor: 'primary.main' } }}
          >
            {k === 'back' ? <Delete size={22} /> : k === 'clear' ? 'Clear' : k}
          </Box>
        ))}
      </Box>

      <Button size="large" variant="contained" disabled={digits.length < 10 || busy || offline} onClick={() => run({ phone: digits })} startIcon={busy ? <CircularProgress size={18} color="inherit" /> : kind === 'check-in' ? <LogIn size={20} /> : <LogOut size={20} />} sx={{ minHeight: 60, fontSize: 17 }}>
        {kind === 'check-in' ? 'Check in' : 'Sign out'}
      </Button>

      <QrScanner open={scan} onClose={() => setScan(false)} onResult={onScan} />
    </Stack>
  );
}
