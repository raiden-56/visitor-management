import { Box, Button, LinearProgress, Stack, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { FastForward } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '@/hooks';
import { palette, font } from '@/theme/tokens';
import { VisitorTicket } from './VisitorTicket';
import type { PassData } from './usePassData';

export type RevealPhase = 'success' | 'preparing' | 'printing' | 'details' | 'qr' | 'done';

/** Phase timings in ms (cumulative start times). Kept short: whole sequence ≈ 5.6s, skippable. */
const TIMELINE: [RevealPhase, number][] = [
  ['success', 0],
  ['preparing', 1100],
  ['printing', 2600],
  ['details', 4000],
  ['qr', 4700],
  ['done', 6000],
];

const PREP_STEPS = ['Verifying visit details', 'Encoding secure pass token', 'Sending to printer'];

function AnimatedCheck({ pending }: { pending?: boolean }) {
  const color = pending ? palette.amber : palette.lime;
  return (
    <Box component="svg" viewBox="0 0 72 72" sx={{ width: 72, height: 72 }} aria-hidden>
      <motion.circle cx="36" cy="36" r="34" fill={pending ? palette.graphite : palette.deepGreen} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 20 }} style={{ transformOrigin: 'center' }} />
      <motion.circle cx="36" cy="36" r="33" fill="none" stroke={color} strokeWidth="2" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.55, ease: 'easeOut', delay: 0.1 }} style={{ rotate: -90, transformOrigin: 'center' }} />
      <motion.path d="M22 37.5l9.5 9.5L51 27.5" fill="none" stroke={color} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, ease: 'easeOut', delay: 0.42 }} />
    </Box>
  );
}

/** The printer the receipt comes out of. */
function PrinterSlot({ active }: { active: boolean }) {
  return (
    <Box sx={{ position: 'relative', zIndex: 2, mx: 'auto', width: 'calc(100% + 24px)', maxWidth: 424, height: 22, borderRadius: '11px', bgcolor: palette.graphite, boxShadow: '0 10px 24px -8px rgba(16,38,26,.45), inset 0 1px 0 rgba(255,255,255,.08)', display: 'flex', alignItems: 'center', px: 3 }}>
      <Box sx={{ flex: 1, height: 4, borderRadius: 2, bgcolor: '#0B0E0C', boxShadow: 'inset 0 1px 2px rgba(0,0,0,.8)' }} />
      <Box
        sx={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          ml: 2.5,
          bgcolor: active ? palette.lime : '#46504A',
          boxShadow: active ? `0 0 8px ${palette.lime}` : 'none',
          animation: active ? 'gfBlink .5s steps(2, jump-none) infinite' : 'none',
          '@keyframes gfBlink': { '50%': { opacity: 0.35 } },
        }}
      />
    </Box>
  );
}

export function PassReveal({
  data,
  animate = true,
  onPhase,
  ticketRef,
}: {
  data: PassData;
  animate?: boolean;
  onPhase?: (p: RevealPhase) => void;
  ticketRef: React.RefObject<HTMLDivElement | null>;
}) {
  const reduced = useReducedMotion();
  const play = animate && !reduced;
  const [phase, setPhase] = useState<RevealPhase>(play ? 'success' : 'done');
  const [step, setStep] = useState(0);
  const timers = useRef<number[]>([]);
  const pending = data.visit.status === 'PENDING_APPROVAL';

  useEffect(() => {
    onPhase?.(phase);
  }, [phase, onPhase]);

  useEffect(() => {
    if (!play) return;
    timers.current = TIMELINE.slice(1).map(([p, at]) => window.setTimeout(() => setPhase(p), at));
    PREP_STEPS.forEach((_, i) => timers.current.push(window.setTimeout(() => setStep(i), 1100 + i * 480)));
    return () => timers.current.forEach(clearTimeout);
  }, [play]);

  const skip = () => {
    timers.current.forEach(clearTimeout);
    setPhase('done');
  };

  const idx = TIMELINE.findIndex(([p]) => p === phase);
  const at = (p: RevealPhase) => idx >= TIMELINE.findIndex(([x]) => x === p);
  const printing = at('printing');

  return (
    <Box sx={{ position: 'relative', width: '100%', maxWidth: 424, mx: 'auto' }}>
      <AnimatePresence mode="wait">
        {phase === 'success' && (
          <motion.div key="success" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -12, scale: 0.96 }} transition={{ duration: 0.25 }}>
            <Stack alignItems="center" sx={{ py: 16 }} role="status">
              <AnimatedCheck pending={pending} />
              <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.3 }}>
                <Typography variant="h4" sx={{ mt: 5, textAlign: 'center' }}>
                  {pending ? 'Visit request submitted' : 'Visitor registered'}
                </Typography>
                <Typography color="text.secondary" sx={{ mt: 1, textAlign: 'center', fontFamily: font.mono, fontSize: 13 }}>
                  {data.visitor.visitorCode} · {data.visit.visitCode}
                </Typography>
              </motion.div>
            </Stack>
          </motion.div>
        )}

        {phase !== 'success' && (
          <motion.div key="stage" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
            {/* Printer + receipt */}
            <motion.div animate={{ opacity: phase === 'done' ? 0 : 1, height: phase === 'done' ? 0 : 'auto', marginBottom: phase === 'done' ? 0 : -11 }} transition={{ duration: 0.35, delay: phase === 'done' ? 0.1 : 0 }} style={{ overflow: 'visible' }}>
              <PrinterSlot active={phase === 'preparing' || phase === 'printing'} />
            </motion.div>

            <AnimatePresence>
              {phase === 'preparing' && (
                <motion.div key="prep" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                  <Stack alignItems="center" sx={{ pt: 12, pb: 20 }} role="status" aria-live="polite">
                    <Typography variant="h6">{pending ? 'Preparing your provisional invitation' : 'Preparing your visitor pass'}</Typography>
                    <Box sx={{ width: 220, mt: 4 }}>
                      <LinearProgress
                        variant="determinate"
                        value={((step + 1) / PREP_STEPS.length) * 100}
                        sx={{ height: 4, '& .MuiLinearProgress-bar': { bgcolor: 'primary.main', transition: 'transform .45s cubic-bezier(.22,1,.36,1)' } }}
                      />
                    </Box>
                    <AnimatePresence mode="wait">
                      <motion.div key={step} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }}>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2.5, fontFamily: font.mono }}>
                          {PREP_STEPS[step]}…
                        </Typography>
                      </motion.div>
                    </AnimatePresence>
                  </Stack>
                </motion.div>
              )}
            </AnimatePresence>

            {printing && (
              <Box sx={{ position: 'relative', overflow: phase === 'done' ? 'visible' : 'hidden', px: 3, mx: -3, pb: 10, mb: -10 }}>
                <motion.div
                  initial={play ? { y: '-100%' } : false}
                  animate={
                    phase === 'done'
                      ? { y: 0, rotate: [0.6, -0.25, 0], transition: { duration: 0.6, ease: 'easeOut' } }
                      : { y: ['-100%', '-74%', '-71%', '-44%', '-41%', '-14%', '0%'] }
                  }
                  transition={{ duration: 1.35, times: [0, 0.2, 0.3, 0.52, 0.62, 0.85, 1], ease: 'linear' }}
                  style={{ transformOrigin: 'top center' }}
                >
                  <VisitorTicket ref={ticketRef} data={data} reveal={{ details: at('details'), qr: at('qr'), scanning: phase === 'qr' }} />
                </motion.div>
              </Box>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {phase !== 'done' && (
        <Box sx={{ position: 'absolute', top: { xs: -44, md: -52 }, right: 0, zIndex: 3 }} className="no-print">
          <Button size="small" variant="text" startIcon={<FastForward size={14} />} onClick={skip} sx={{ color: 'text.secondary' }}>
            Skip animation
          </Button>
        </Box>
      )}
    </Box>
  );
}
