import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { Download, Printer, RotateCcw, TicketX } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Logo } from '@/components/common/Logo';
import { EmptyState } from '@/components/common/States';
import { useIsDemo } from '@/hooks';
import { api } from '@/services/api/endpoints';
import { ticketStateOf } from '@/features/visits/domain';
import { palette } from '@/theme/tokens';
import { PrintableTicket, usePassActions } from './passActions';
import { PassReveal, type RevealPhase } from './PassReveal';
import { passUrl, usePassData, type PassData } from './usePassData';

const KIOSK_RESET_S = 60;

/**
 * Public pass view, opened from the QR code / shared link, and the landing page after
 * visitor self-registration.
 * Live mode: fetched by opaque token (server returns only pass-safe fields) and re-checked
 * while pending so the pass activates on this page as soon as the host approves.
 * Demo mode: resolved from the current browser session only.
 */
export default function PublicPassPage() {
  const { token } = useParams();
  const [params] = useSearchParams();
  const kiosk = params.get('kiosk') === '1';
  const nav = (useLocation().state ?? {}) as { fresh?: boolean; selfService?: boolean; duplicate?: boolean; kioskReturn?: string };
  const navigate = useNavigate();
  const demo = useIsDemo();
  const local = usePassData({ token });
  const [remote, setRemote] = useState<PassData | null>(null);
  const [loading, setLoading] = useState(!local && !demo);
  const [error, setError] = useState(false);
  const [phase, setPhase] = useState<RevealPhase>(nav.fresh ? 'success' : 'done');
  const [countdown, setCountdown] = useState(KIOSK_RESET_S);
  const ref = useRef<HTMLDivElement>(null);
  const data = local ?? remote;
  const actions = usePassActions(data, ref);
  const onPhase = useCallback((p: RevealPhase) => setPhase(p), []);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const r = await api.visits.byToken(token);
      setRemote({ visit: r.visit, visitor: r.visitor, host: r.host as PassData['host'], department: r.department as PassData['department'], facility: r.facility, organization: r.organization as PassData['organization'] });
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!local && !demo) void load();
  }, [local, demo, load]);

  // Live mode: while pending, re-check every 20 s so the pass activates without a reload
  const pending = data?.visit.status === 'PENDING_APPROVAL';
  useEffect(() => {
    if (demo || local || !pending) return;
    const t = setInterval(() => void load(), 20_000);
    return () => clearInterval(t);
  }, [demo, local, pending, load]);

  // Kiosk: return to a blank form after a minute so the next visitor can register
  const kioskReturn = nav.kioskReturn;
  useEffect(() => {
    if (!kiosk || !kioskReturn || phase !== 'done') return;
    const t = setInterval(() => setCountdown((c) => (c <= 1 ? 0 : c - 1)), 1000);
    return () => clearInterval(t);
  }, [kiosk, kioskReturn, phase]);
  useEffect(() => {
    if (countdown === 0 && kioskReturn) navigate(kioskReturn, { replace: true });
  }, [countdown, kioskReturn, navigate]);

  const state = data ? ticketStateOf(data.visit) : null;
  const hostName = data?.host ? `${data.host.firstName} ${data.host.lastName}` : 'your host';

  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: 'background.default', px: 4, py: { xs: 6, md: 10 } }}>
      <Stack alignItems="center" sx={{ mb: 12 }}>
        <Logo size={26} />
      </Stack>
      {loading ? (
        <Stack alignItems="center" sx={{ py: 20 }}>
          <CircularProgress size={28} />
        </Stack>
      ) : !data || error ? (
        <EmptyState
          icon={TicketX}
          title="Pass not available"
          description={demo ? 'Demo passes only open in the browser session that created them.' : 'This pass link is invalid or has expired. Contact your host for a new invitation.'}
          action={<Button component={RouterLink} to="/login" variant="outlined">Go to GateFlow</Button>}
        />
      ) : (
        <Stack alignItems="center" gap={6}>
          <Box sx={{ width: '100%', maxWidth: 424 }}>
            <PassReveal data={data} animate={!!nav.fresh} onPhase={onPhase} ticketRef={ref} />
          </Box>

          {phase === 'done' && (
            <Stack alignItems="center" gap={5} sx={{ width: '100%', maxWidth: 424 }} className="no-print">
              {nav.duplicate && <Alert severity="info" sx={{ width: '100%' }}>You're already registered today — here is your existing pass.</Alert>}
              {nav.selfService && state === 'PENDING' && (
                <Alert severity="warning" sx={{ width: '100%' }}>
                  <b>{hostName}</b> has been asked to approve your visit. Please wait at reception — this pass activates automatically once approved{data.visitor.email ? ', and we’ll email it to you' : ''}.
                </Alert>
              )}
              {nav.selfService && state === 'CHECKED_IN' && (
                <Alert severity="success" sx={{ width: '100%' }}>
                  You're signed in. <b>{hostName}</b> has been told you've arrived — please wait in the lobby. Remember to choose <b>I'm leaving</b> on the way out.
                </Alert>
              )}
              {!nav.selfService && state === 'PENDING' &&<Alert severity="warning" sx={{ width: '100%' }}>Waiting for approval from {hostName}. This page updates automatically.</Alert>}

              {kiosk ? (
                <>
                  <Stack direction="row" gap={4} alignItems="center" sx={{ p: 4, borderRadius: '14px', bgcolor: 'background.paper', border: 1, borderColor: 'divider', width: '100%' }}>
                    <Box sx={{ p: 1.5, bgcolor: '#fff', borderRadius: '8px', lineHeight: 0 }}>
                      <QRCodeSVG value={passUrl(data.visit.passToken)} size={96} fgColor={palette.graphite} />
                    </Box>
                    <Box>
                      <Typography fontWeight={650}>Take your pass with you</Typography>
                      <Typography variant="body2" color="text.secondary">Scan with your phone camera to open this pass on your phone.</Typography>
                    </Box>
                  </Stack>
                  <Button size="large" variant="contained" startIcon={<RotateCcw size={17} />} onClick={() => kioskReturn && navigate(kioskReturn, { replace: true })} sx={{ minHeight: 52, px: 8 }}>
                    Done — next visitor ({countdown}s)
                  </Button>
                </>
              ) : (
                <>
                  <Stack direction="row" gap={2}>
                    <Button variant="contained" startIcon={<Download size={16} />} onClick={actions.download}>
                      Save pass
                    </Button>
                    <Button variant="outlined" startIcon={<Printer size={16} />} onClick={actions.print}>
                      Print
                    </Button>
                  </Stack>
                  <Typography variant="caption" color="text.secondary" textAlign="center" sx={{ maxWidth: 360 }}>
                    {state === 'PENDING' ? 'Keep this page open or bookmark it — the QR code activates once your visit is approved.' : 'Show this QR code at reception. Your host will be notified when you arrive.'}
                  </Typography>
                </>
              )}
            </Stack>
          )}
          <PrintableTicket data={data} />
        </Stack>
      )}
    </Box>
  );
}
