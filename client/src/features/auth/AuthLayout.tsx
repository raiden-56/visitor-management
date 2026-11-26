import { Box, Stack, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { CheckCircle2, ClipboardCheck } from 'lucide-react';
import { Logo } from '@/components/common/Logo';
import { LazyEmblem } from '@/components/3d/LazyEmblem';
import { palette, font } from '@/theme/tokens';
import { useReducedMotion } from '@/hooks';

function FloatingCard({ children, delay, sx, drift = 6 }: { children: React.ReactNode; delay: number; sx: object; drift?: number }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={reduced ? { opacity: 1, y: 0 } : { opacity: 1, y: [0, -drift, 0] }}
      transition={reduced ? { duration: 0.3, delay } : { opacity: { duration: 0.5, delay }, y: { duration: 7, repeat: Infinity, ease: 'easeInOut', delay } }}
      style={{ position: 'absolute', zIndex: 2, ...sx }}
    >
      {children}
    </motion.div>
  );
}

function BrandPanel() {
  return (
    <Box
      sx={{
        position: 'relative',
        overflow: 'hidden',
        bgcolor: palette.deepGreen,
        color: '#F7F7F3',
        borderRadius: '20px',
        m: 3,
        display: { xs: 'none', md: 'flex' },
        flexDirection: 'column',
        justifyContent: 'space-between',
        p: 10,
        backgroundImage: 'linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.035) 1px, transparent 1px)',
        backgroundSize: '44px 44px',
      }}
    >
      <Box sx={{ position: 'relative', zIndex: 2 }}>
        <Typography sx={{ fontFamily: font.mono, fontSize: 12, color: palette.lime, letterSpacing: '0.04em' }}>GateFlow · Visitor management</Typography>
        <Typography sx={{ fontSize: { md: 34, lg: 42 }, fontWeight: 650, letterSpacing: '-0.035em', lineHeight: 1.08, mt: 4, maxWidth: 460, color: '#fff' }}>
          Every visitor. Every moment. Securely managed.
        </Typography>
      </Box>

      <Box sx={{ position: 'absolute', inset: 0 }}>
        <LazyEmblem />
      </Box>

      <FloatingCard delay={0.5} sx={{ right: '7%', top: '30%' }}>
        <Stack direction="row" gap={2.5} alignItems="center" sx={{ bgcolor: '#FBF8EF', color: palette.graphite, borderRadius: '12px', px: 3.5, py: 2.5, boxShadow: '0 18px 40px rgba(0,0,0,.25)' }}>
          <Box sx={{ width: 32, height: 32, borderRadius: '8px', bgcolor: '#9C5B3B', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 12 }}>RK</Box>
          <Box>
            <Typography sx={{ fontSize: 13, fontWeight: 650 }}>Rajesh Kumar</Typography>
            <Typography sx={{ fontSize: 11.5, color: palette.slate, display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <CheckCircle2 size={12} color="#2E8B57" /> Checked in · 10:42
            </Typography>
          </Box>
        </Stack>
      </FloatingCard>

      <FloatingCard delay={0.8} drift={8} sx={{ left: '8%', bottom: '24%' }}>
        <Stack direction="row" gap={2.5} alignItems="center" sx={{ bgcolor: 'rgba(16,48,31,.82)', backdropFilter: 'blur(8px)', border: '1px solid rgba(255,255,255,.1)', borderRadius: '12px', px: 3.5, py: 2.5 }}>
          <ClipboardCheck size={18} color={palette.amber} />
          <Box>
            <Typography sx={{ fontSize: 13, fontWeight: 600, color: '#fff' }}>3 approvals waiting</Typography>
            <Typography sx={{ fontSize: 11.5, color: 'rgba(255,255,255,.6)' }}>Hosts notified automatically</Typography>
          </Box>
        </Stack>
      </FloatingCard>

      <Stack direction="row" gap={8} sx={{ position: 'relative', zIndex: 2 }}>
        {[
          ['QR passes', 'scan-to-check-in'],
          ['Host approval', 'policy-driven'],
          ['Audit trail', 'every action logged'],
        ].map(([v, l]) => (
          <Box key={l}>
            <Typography sx={{ fontSize: 15, fontWeight: 650, color: '#fff' }}>{v}</Typography>
            <Typography sx={{ fontSize: 12, color: 'rgba(255,255,255,.6)' }}>{l}</Typography>
          </Box>
        ))}
      </Stack>
    </Box>
  );
}

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <Box sx={{ minHeight: '100dvh', display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(420px, 1fr) 1.15fr' }, bgcolor: 'background.default' }}>
      <Stack sx={{ px: { xs: 5, sm: 10, lg: 16 }, py: { xs: 6, md: 10 }, minHeight: { xs: '100dvh', md: 'auto' } }}>
        <Logo size={30} />
        <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', py: 8 }}>
          <Box sx={{ width: '100%', maxWidth: 380, mx: { xs: 'auto', md: 0 } }}>{children}</Box>
        </Box>
        <Typography variant="caption" color="text.secondary">
          © {new Date().getFullYear()} GateFlow · Smarter visitor experiences. Safer workplaces.
        </Typography>
      </Stack>
      <BrandPanel />
    </Box>
  );
}
