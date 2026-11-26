import { Box, Button, Divider, Stack, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Download, LayoutGrid, Printer, Share2, TicketX, UserPlus, UserRound } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate, useParams } from 'react-router-dom';
import { purposeLabel, visitorTypeLabel } from '@/app/config/labels';
import { homePath } from '@/app/config/navigation';
import { KeyValue } from '@/components/common/Layout';
import { EmptyState } from '@/components/common/States';
import { VisitStatusBadge } from '@/components/common/StatusBadge';
import { useSessionUser } from '@/hooks';
import { isEntryValid, ticketStateOf } from '@/features/visits/domain';
import { fmtDateTime, fmtDay } from '@/utils/format';
import { PassReveal, type RevealPhase } from './PassReveal';
import { PrintableTicket, usePassActions } from './passActions';
import { usePassData } from './usePassData';

export default function PassPage() {
  const { visitId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const user = useSessionUser();
  const fresh = !!(location.state as { fresh?: boolean } | null)?.fresh;
  const reason = (location.state as { reason?: string } | null)?.reason;
  const data = usePassData({ visitId });
  const ticketRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<RevealPhase>(fresh ? 'success' : 'done');
  const onPhase = useCallback((p: RevealPhase) => setPhase(p), []);
  const actions = usePassActions(data, ticketRef);

  if (!data) {
    return (
      <EmptyState icon={TicketX} title="Pass not found" description="This visit may have been deleted, or the demo data was reset." action={<Button variant="outlined" onClick={() => navigate(-1)}>Go back</Button>} />
    );
  }

  const state = ticketStateOf(data.visit);
  const valid = isEntryValid(state);
  const done = phase === 'done';
  const home = homePath(user?.baseRole ?? 'USER');

  const steps =
    data.visit.status === 'PENDING_APPROVAL'
      ? [
          `${data.host?.firstName ?? 'The host'} has been notified to review this request.`,
          'This provisional invitation is not valid for entry.',
          'Once approved, the QR code activates automatically on the same link.',
        ]
      : state === 'CHECKED_IN'
        ? ['The visitor is on site — the pass stays valid until check-out.', 'Reception checks them out on exit and the host is notified.']
        : valid
        ? ['Share the pass with the visitor ahead of time.', 'At arrival, reception scans the QR code to check them in.', `${data.host?.firstName ?? 'The host'} is notified the moment they arrive.`]
        : ['This pass is no longer valid for entry.'];

  return (
    <Box>
      <Button component={RouterLink} to={fresh ? home : `/app/visitors/${data.visitor.id}`} startIcon={<ArrowLeft size={16} />} size="small" sx={{ mb: 4, color: 'text.secondary' }} className="no-print">
        {fresh ? 'Dashboard' : 'Visitor profile'}
      </Button>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0,1fr) 360px' }, gap: { xs: 6, lg: 10 }, alignItems: 'start' }}>
        {/* Stage */}
        <Box
          sx={{
            borderRadius: '18px',
            border: { md: 1 },
            borderColor: { md: 'divider' },
            bgcolor: { md: 'background.paper' },
            backgroundImage: { md: 'radial-gradient(rgba(100,112,103,.12) 1px, transparent 1px)' },
            backgroundSize: '18px 18px',
            px: { xs: 0, md: 8 },
            py: { xs: 2, md: 10 },
            minHeight: { md: 640 },
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <Box sx={{ width: '100%', maxWidth: 424 }}>
            <PassReveal data={data} animate={fresh} onPhase={onPhase} ticketRef={ticketRef} />
          </Box>
        </Box>

        {/* Side panel */}
        <AnimatePresence>
          {done && (
            <motion.aside initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
              <Stack gap={5}>
                <Box>
                  <Stack direction="row" alignItems="center" gap={2} sx={{ mb: 2 }}>
                    <VisitStatusBadge status={data.visit.status} />
                  </Stack>
                  <Typography variant="h4">{fresh ? (data.visit.status === 'PENDING_APPROVAL' ? 'Request submitted' : 'Pass ready') : 'Visitor pass'}</Typography>
                  <Typography color="text.secondary" sx={{ mt: 1 }}>
                    {reason ?? (valid ? 'This pass is valid for entry on the visit date.' : 'See the status on the pass for details.')}
                  </Typography>
                </Box>

                {/* Primary actions */}
                <Stack gap={2}>
                  <Button variant="contained" size="large" startIcon={<Download size={17} />} onClick={actions.download} disabled={actions.busy === 'download'}>
                    {actions.busy === 'download' ? 'Preparing…' : 'Download pass'}
                  </Button>
                  <Stack direction="row" gap={2}>
                    <Button variant="outlined" fullWidth startIcon={<Printer size={16} />} onClick={actions.print}>
                      Print
                    </Button>
                    <Button variant="outlined" fullWidth startIcon={<Share2 size={16} />} onClick={actions.share} disabled={actions.busy === 'share'}>
                      Share
                    </Button>
                  </Stack>
                </Stack>

                <Box sx={{ border: 1, borderColor: 'divider', borderRadius: '14px', bgcolor: 'background.paper', px: 5, py: 2 }}>
                  <KeyValue label="Visitor type">{visitorTypeLabel[data.visitor.visitorType]}</KeyValue>
                  <KeyValue label="Purpose">{purposeLabel[data.visit.purpose]}</KeyValue>
                  <KeyValue label="When">{fmtDay(data.visit.expectedStart)}</KeyValue>
                  <KeyValue label="Registered">{fmtDateTime(data.visit.createdAt)}</KeyValue>
                  <KeyValue label="Phone">{data.visitor.phone}</KeyValue>
                </Box>

                <Box>
                  <Typography variant="subtitle2" sx={{ mb: 2 }}>
                    What happens next
                  </Typography>
                  <Stack component="ol" gap={2} sx={{ m: 0, pl: 0, listStyle: 'none', counterReset: 'step' }}>
                    {steps.map((s) => (
                      <Stack component="li" key={s} direction="row" gap={3} sx={{ counterIncrement: 'step', '&::before': { content: 'counter(step)', width: 20, height: 20, flexShrink: 0, borderRadius: '6px', bgcolor: 'surface.sunken', border: 1, borderColor: 'divider', fontSize: 11, fontWeight: 650, display: 'grid', placeItems: 'center', color: 'text.secondary' } }}>
                        <Typography variant="body2" color="text.secondary">
                          {s}
                        </Typography>
                      </Stack>
                    ))}
                  </Stack>
                </Box>

                <Divider />
                <Stack gap={1}>
                  <Button component={RouterLink} to={`/app/visitors/${data.visitor.id}`} startIcon={<UserRound size={16} />} sx={{ justifyContent: 'flex-start' }}>
                    View visitor details
                  </Button>
                  <Button component={RouterLink} to="/app/visitors/new" startIcon={<UserPlus size={16} />} sx={{ justifyContent: 'flex-start' }}>
                    Register another visitor
                  </Button>
                  <Button component={RouterLink} to={home} startIcon={<LayoutGrid size={16} />} sx={{ justifyContent: 'flex-start' }}>
                    Return to dashboard
                  </Button>
                </Stack>
              </Stack>
            </motion.aside>
          )}
        </AnimatePresence>
      </Box>

      <PrintableTicket data={data} />
    </Box>
  );
}
