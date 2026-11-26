import { Box, Typography } from '@mui/material';
import { AnimatePresence, motion, type Variants } from 'framer-motion';
import { Lock } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { forwardRef } from 'react';
import { purposeLabel } from '@/app/config/labels';
import { formatDuration, ticketStateOf, visitDurationMinutes, type TicketState } from '@/features/visits/domain';
import { font, palette } from '@/theme/tokens';
import { initials, toneFor } from '@/utils/format';
import dayjs from 'dayjs';
import type { PassData } from './usePassData';
import { passUrl } from './usePassData';
import { TICKET_LOOK } from './ticketTheme';

/** Height of the tear-off stub; the perforation notches are positioned from it. */
const STUB_H = 188;
const EDGE_H = 10;
const NOTCH = 11;

const ink = palette.graphite;
const faint = '#7C847E';

export interface TicketReveal {
  details: boolean;
  qr: boolean;
  scanning: boolean;
}

const FULL: TicketReveal = { details: true, qr: true, scanning: false };

const group: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.055, delayChildren: 0.05 } } };
const item: Variants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] } },
};

function Label({ children }: { children: React.ReactNode }) {
  return (
    <Typography component="span" sx={{ display: 'block', fontFamily: font.mono, fontSize: 9.5, letterSpacing: '0.08em', textTransform: 'uppercase', color: faint, mb: 0.75 }}>
      {children}
    </Typography>
  );
}

function Field({ label, value, big, mono }: { label: string; value: React.ReactNode; big?: boolean; mono?: boolean }) {
  return (
    <motion.div variants={item} style={{ minWidth: 0 }}>
      <Label>{label}</Label>
      <Typography
        component="span"
        sx={{
          display: 'block',
          color: ink,
          fontFamily: mono || big ? font.mono : font.sans,
          fontSize: big ? 17 : 13,
          fontWeight: big ? 600 : 550,
          letterSpacing: big ? '-0.02em' : 0,
          lineHeight: 1.25,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {value || '—'}
      </Typography>
    </motion.div>
  );
}

function securityLine(state: TicketState, d: PassData): string {
  const host = d.host ? `${d.host.firstName} ${d.host.lastName}` : 'the host';
  switch (state) {
    case 'PENDING':
      return `Not valid for entry · awaiting approval from ${host}`;
    case 'APPROVED':
      return `Cleared for entry on ${dayjs(d.visit.expectedStart).format('DD MMM')}`;
    case 'READY':
      return 'Cleared for entry today · present at reception';
    case 'CHECKED_IN':
      return `On site since ${dayjs(d.visit.actualCheckIn).format('h:mm A')}`;
    case 'CHECKED_OUT':
      return `Checked out ${dayjs(d.visit.actualCheckOut).format('h:mm A')} · ${formatDuration(visitDurationMinutes(d.visit))} on site`;
    case 'REJECTED':
      return d.visit.rejectionReason ? `Entry declined · ${d.visit.rejectionReason}` : 'Entry declined by host';
    case 'EXPIRED':
      return 'The visit window has passed';
    case 'CANCELLED':
      return 'This visit was cancelled';
  }
}

export interface VisitorTicketProps {
  data: PassData;
  reveal?: TicketReveal;
  /** Override the computed state (used by the state gallery) */
  state?: TicketState;
  footer?: string;
}

export const VisitorTicket = forwardRef<HTMLDivElement, VisitorTicketProps>(function VisitorTicket({ data, reveal = FULL, state: forced, footer }, ref) {
  const { visit, visitor, host, department, facility, organization } = data;
  const state = forced ?? ticketStateOf(visit);
  const look = TICKET_LOOK[state];
  const name = `${visitor.firstName} ${visitor.lastName}`;
  const perforationY = `calc(100% - ${STUB_H + EDGE_H}px)`;
  const notchMask = `radial-gradient(circle ${NOTCH}px at 0 ${perforationY}, transparent 97%, #000 100%) left / 51% 100% no-repeat, radial-gradient(circle ${NOTCH}px at 100% ${perforationY}, transparent 97%, #000 100%) right / 51% 100% no-repeat`;

  return (
    <Box ref={ref} sx={{ width: '100%', maxWidth: 400, mx: 'auto', filter: 'drop-shadow(0 22px 34px rgba(16,38,26,.22)) drop-shadow(0 3px 6px rgba(16,38,26,.10))' }} role="img" aria-label={`${look.title} for ${name}, ${look.pill}`}>
      <Box sx={{ WebkitMask: notchMask, mask: notchMask, position: 'relative' }}>
        {/* ── Header ── */}
        <Box sx={{ bgcolor: look.header, color: look.headerText, px: 5, pt: 4.5, pb: 4, borderTopLeftRadius: 14, borderTopRightRadius: 14, position: 'relative', overflow: 'hidden', transition: 'background-color .4s' }}>
          {/* fine guilloche-like hairlines for a security-print feel */}
          <Box aria-hidden sx={{ position: 'absolute', inset: 0, opacity: 0.07, backgroundImage: `repeating-linear-gradient(115deg, ${look.headerText} 0 1px, transparent 1px 9px)` }} />
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Box component="svg" viewBox="0 0 64 64" sx={{ width: 22, height: 22 }} aria-hidden>
                <path d="M20 17h24v30H20z" stroke={look.headerText} strokeWidth="5" fill="none" strokeLinejoin="round" />
                <path d="M32 17v30" stroke={look.accent} strokeWidth="5" />
              </Box>
              <Typography sx={{ fontWeight: 700, fontSize: 14, letterSpacing: '-0.01em', color: 'inherit' }}>GateFlow</Typography>
            </Box>
            <Typography sx={{ fontSize: 11.5, fontWeight: 600, color: 'inherit', opacity: 0.8, maxWidth: 190, textAlign: 'right' }} noWrap>
              {organization?.name}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', mt: 4, position: 'relative', gap: 2 }}>
            <Typography sx={{ fontFamily: font.mono, fontSize: 12, letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: 600, color: 'inherit' }}>{look.title}</Typography>
            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.5, px: 2, py: 0.75, borderRadius: '5px', bgcolor: look.accent, color: ink, fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap' }}>
              {state === 'CHECKED_IN' && (
                <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: palette.deepGreen, animation: 'gfPulse 2.4s ease-in-out 3', '@keyframes gfPulse': { '50%': { opacity: 0.25 } } }} />
              )}
              {look.pill}
            </Box>
          </Box>
        </Box>

        {/* ── Body ── */}
        <Box
          sx={{
            bgcolor: palette.cream,
            backgroundImage: 'radial-gradient(rgba(32,38,34,.035) 1px, transparent 1px)',
            backgroundSize: '4px 4px',
            px: 5,
            pt: 5,
            pb: 4.5,
            position: 'relative',
          }}
        >
          <motion.div variants={group} initial="hidden" animate={reveal.details ? 'show' : 'hidden'}>
            {/* Identity row: photo left */}
            <Box sx={{ display: 'flex', gap: 4, alignItems: 'stretch' }}>
              <motion.div variants={item}>
                <Box
                  sx={{
                    width: 84,
                    height: 104,
                    borderRadius: '6px',
                    overflow: 'hidden',
                    bgcolor: toneFor(name),
                    border: `1px solid ${palette.creamEdge}`,
                    boxShadow: 'inset 0 0 0 3px rgba(255,255,255,.6)',
                    display: 'grid',
                    placeItems: 'center',
                    filter: look.muted ? 'grayscale(1)' : undefined,
                    flexShrink: 0,
                  }}
                >
                  {visitor.photoUrl ? (
                    <Box component="img" src={visitor.photoUrl} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <Typography sx={{ color: '#fff', fontWeight: 700, fontSize: 28 }}>{initials(name)}</Typography>
                  )}
                </Box>
              </motion.div>
              <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', flex: 1 }}>
                <motion.div variants={item}>
                  <Label>Visitor</Label>
                  <Typography sx={{ color: ink, fontSize: 21, fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.15, overflowWrap: 'anywhere' }}>{name}</Typography>
                </motion.div>
                <motion.div variants={item}>
                  <Typography sx={{ color: faint, fontSize: 12.5, mt: 1 }} noWrap>
                    {[visitor.designation, visitor.company].filter(Boolean).join(' · ') || 'Independent visitor'}
                  </Typography>
                </motion.div>
                <motion.div variants={item} style={{ marginTop: 'auto' }}>
                  <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.5, mt: 2, border: `1px dashed ${palette.creamEdge}`, bgcolor: 'rgba(255,255,255,.55)', borderRadius: '5px', px: 2, py: 0.75 }}>
                    <Typography sx={{ fontFamily: font.mono, fontSize: 10, color: faint, letterSpacing: '0.06em' }}>ID</Typography>
                    <Typography sx={{ fontFamily: font.mono, fontSize: 12.5, fontWeight: 600, color: ink }}>{visitor.visitorCode}</Typography>
                  </Box>
                </motion.div>
              </Box>
            </Box>

            {/* Boarding-pass time row */}
            <Box sx={{ display: 'grid', gridTemplateColumns: '1.15fr 1fr 1fr', gap: 3, mt: 5, pt: 4, borderTop: `1px solid ${palette.creamEdge}` }}>
              <Field label="Date" value={dayjs(visit.expectedStart).format('DD MMM YY')} big />
              <Field label="Arrival" value={dayjs(visit.expectedStart).format('HH:mm')} big />
              <Field label="Valid until" value={dayjs(visit.expectedEnd).format('HH:mm')} big />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 4, rowGap: 3.5, mt: 4 }}>
              <Field label="Host" value={host ? `${host.firstName} ${host.lastName}` : undefined} />
              <Field label="Department" value={department?.name} />
              <Field label="Purpose" value={purposeLabel[visit.purpose] + (visit.groupSize > 1 ? ` · ${visit.groupSize} people` : '')} />
              <Field label="Facility" value={facility?.name} />
            </Box>
          </motion.div>

          {/* Rubber stamp for invalid / used passes */}
          <AnimatePresence>
            {look.stamp && reveal.details && (
              <motion.div
                initial={{ opacity: 0, scale: 1.6, rotate: -18 }}
                animate={{ opacity: 0.85, scale: 1, rotate: -12 }}
                transition={{ type: 'spring', stiffness: 380, damping: 22, delay: 0.35 }}
                style={{ position: 'absolute', right: 22, top: 30, pointerEvents: 'none' }}
              >
                <Box sx={{ border: `2.5px solid ${look.stampColor}`, color: look.stampColor, px: 3, py: 1, borderRadius: '6px', fontFamily: font.mono, fontWeight: 700, fontSize: 17, letterSpacing: '0.16em', textTransform: 'uppercase', mixBlendMode: 'multiply', boxShadow: `inset 0 0 0 1.5px ${palette.cream}, inset 0 0 0 3px ${look.stampColor}` }}>
                  {look.stamp}
                </Box>
              </motion.div>
            )}
          </AnimatePresence>
        </Box>

        {/* ── Perforation ── */}
        <Box sx={{ bgcolor: palette.cream, height: 0, position: 'relative' }}>
          <Box aria-hidden sx={{ position: 'absolute', left: NOTCH + 6, right: NOTCH + 6, top: -1, borderTop: `2px dashed ${palette.creamEdge}` }} />
        </Box>

        {/* ── Stub: details left, QR right ── */}
        <Box sx={{ bgcolor: palette.cream, height: STUB_H, px: 5, py: 4.5, display: 'flex', gap: 4, alignItems: 'stretch' }}>
          <motion.div variants={group} initial="hidden" animate={reveal.details ? 'show' : 'hidden'} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            <motion.div variants={item}>
              <Label>Pass no.</Label>
              <Typography sx={{ fontFamily: font.mono, fontSize: 19, fontWeight: 700, color: ink, letterSpacing: '0.02em' }}>{visit.visitCode}</Typography>
            </motion.div>
            <motion.div variants={item} style={{ marginTop: 10 }}>
              <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
                <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: look.qr === 'live' ? '#2E8B57' : look.qr === 'locked' ? palette.amber : '#9AA49D', mt: '5px', flexShrink: 0 }} />
                <Typography sx={{ fontSize: 11.5, lineHeight: 1.4, color: ink, fontWeight: 550 }}>{securityLine(state, data)}</Typography>
              </Box>
            </motion.div>
            <motion.div variants={item} style={{ marginTop: 'auto' }}>
              <Typography sx={{ fontSize: 10.5, lineHeight: 1.45, color: faint }}>{footer ?? 'Wear this pass visibly at all times. Return to reception on exit.'}</Typography>
            </motion.div>
          </motion.div>

          <Box sx={{ width: 136, flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Box sx={{ position: 'relative', width: 136, height: 136, borderRadius: '8px', overflow: 'hidden', bgcolor: '#fff', border: `1px solid ${palette.creamEdge}` }}>
              <AnimatePresence>
                {reveal.qr && (
                  <motion.div
                    key="qr"
                    initial={{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }}
                    animate={{ opacity: 1, clipPath: 'inset(0 0 0% 0)' }}
                    transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                    style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}
                  >
                    <Box sx={{ filter: look.qr === 'locked' ? 'blur(3.5px)' : undefined, opacity: look.qr === 'void' ? 0.14 : look.qr === 'used' ? 0.35 : 1, lineHeight: 0 }}>
                      <QRCodeSVG value={passUrl(visit.passToken)} size={124} level="M" marginSize={1} fgColor={ink} bgColor="#FFFFFF" />
                    </Box>
                    {look.qr === 'locked' && (
                      <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', bgcolor: 'rgba(251,248,239,.55)' }}>
                        <Box sx={{ textAlign: 'center', px: 2 }}>
                          <Box sx={{ width: 30, height: 30, borderRadius: '50%', bgcolor: ink, color: palette.amber, display: 'grid', placeItems: 'center', mx: 'auto', mb: 1.5 }}>
                            <Lock size={14} />
                          </Box>
                          <Typography sx={{ fontSize: 10.5, fontWeight: 650, color: ink, lineHeight: 1.3 }}>Activates once approved</Typography>
                        </Box>
                      </Box>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
              {/* Scanning line */}
              <AnimatePresence>
                {reveal.scanning && (
                  <motion.div
                    key="scan"
                    initial={{ top: '-6%', opacity: 0 }}
                    animate={{ top: ['-6%', '100%', '-6%', '100%'], opacity: [0, 1, 1, 0] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.9, ease: 'easeInOut', times: [0, 0.45, 0.5, 1] }}
                    style={{ position: 'absolute', left: 0, right: 0, height: 22, pointerEvents: 'none' }}
                  >
                    <Box sx={{ height: '100%', background: `linear-gradient(180deg, transparent, ${palette.lime}55 70%, ${palette.lime})`, borderBottom: `2px solid ${palette.forest}` }} />
                  </motion.div>
                )}
              </AnimatePresence>
            </Box>
            <Typography sx={{ fontFamily: font.mono, fontSize: 9, letterSpacing: '0.12em', color: faint, mt: 1.5, textTransform: 'uppercase' }}>
              {look.qr === 'live' ? 'Scan at gate' : look.qr === 'locked' ? 'Not yet valid' : 'Not valid'}
            </Typography>
          </Box>
        </Box>

        {/* ── Torn receipt edge ── */}
        <Box component="svg" aria-hidden width="100%" height={EDGE_H} sx={{ display: 'block' }}>
          <defs>
            <pattern id={`edge-${visit.id}`} width="14" height={EDGE_H} patternUnits="userSpaceOnUse">
              <polygon points={`0,0 14,0 7,${EDGE_H}`} fill={palette.cream} />
            </pattern>
          </defs>
          <rect width="100%" height={EDGE_H} fill={`url(#edge-${visit.id})`} />
        </Box>
      </Box>
    </Box>
  );
});
