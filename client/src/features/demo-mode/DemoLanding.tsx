import { Box, Button, Stack, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Building2, DoorOpen, Eye, ShieldCheck, UserRound, type LucideIcon } from 'lucide-react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { useAppDispatch } from '@/app/store';
import { homePath } from '@/app/config/navigation';
import { GUEST_ONLY } from '@/app/config/runtime';
import { Logo } from '@/components/common/Logo';
import { PersonAvatar } from '@/components/common/Avatars';
import { startDemo, startGuest } from '@/services/actions';
import { palette, font } from '@/theme/tokens';
import type { Role } from '@/types';

const PERSONAS: { role: Role; name: string; title: string; icon: LucideIcon; points: string[]; tone: string }[] = [
  {
    role: 'USER',
    name: 'Priya Menon',
    title: 'Engineering Manager · Host',
    icon: UserRound,
    tone: '#246B45',
    points: ['Invite and register visitors', 'Approve requests for your guests', 'Track who is on site for you'],
  },
  {
    role: 'ADMIN',
    name: 'Vikram Desai',
    title: 'Facility Administrator',
    icon: DoorOpen,
    tone: '#2F6566',
    points: ['Run the reception desk with QR check-in', 'Approval queue, reports and exports', 'Manage users, departments and policies'],
  },
  {
    role: 'SUPER_ADMIN',
    name: 'Aditi Rao',
    title: 'Platform Owner',
    icon: Building2,
    tone: '#174C34',
    points: ['Organizations, facilities and plans', 'Roles & permissions matrix', 'Platform analytics and audit'],
  },
];

export default function DemoLanding() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const go = (role: Role) => {
    dispatch(startDemo(role));
    navigate(homePath(role));
  };
  const goGuest = () => {
    dispatch(startGuest());
    navigate(homePath('ADMIN'));
  };

  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: 'background.default', px: { xs: 4, md: 10 }, py: { xs: 6, md: 10 } }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ maxWidth: 1120, mx: 'auto' }}>
        <Logo size={28} />
        <Button component={RouterLink} to="/login" startIcon={<ArrowLeft size={16} />} size="small" sx={{ color: 'text.secondary' }}>
          {GUEST_ONLY ? 'Back' : 'Sign in instead'}
        </Button>
      </Stack>

      <Box sx={{ maxWidth: 1120, mx: 'auto', mt: { xs: 10, md: 16 } }}>
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
          <Stack direction="row" alignItems="center" gap={2} sx={{ display: 'inline-flex', px: 2.5, py: 1, borderRadius: '7px', bgcolor: palette.lime, color: palette.graphite, fontSize: 12.5, fontWeight: 650 }}>
            <ShieldCheck size={14} /> Interactive demo · sample data only
          </Stack>
          <Typography variant="h1" sx={{ mt: 5, fontSize: { xs: 34, md: 48 }, maxWidth: 720 }}>
            See GateFlow from every side of the front desk.
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 3, maxWidth: 600, fontSize: 16 }}>
            Continue as a guest to open every screen, or pick one role to see exactly what that person sees. You can switch at any time from the demo bar. Everything you do stays in this browser tab and resets when you leave.
          </Typography>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            alignItems={{ md: 'center' }}
            gap={{ xs: 4, md: 6 }}
            sx={{ mt: { xs: 8, md: 12 }, p: 6, borderRadius: '16px', bgcolor: palette.deepGreen, color: '#F7F7F3' }}
          >
            <Box sx={{ width: 44, height: 44, borderRadius: '12px', bgcolor: 'rgba(200,243,107,.14)', color: palette.lime, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
              <Eye size={20} />
            </Box>
            <Box sx={{ flex: 1 }}>
              <Typography sx={{ fontFamily: font.mono, fontSize: 12, color: palette.lime, fontWeight: 600 }}>Guest · full access</Typography>
              <Typography variant="h5" sx={{ mt: 1, color: '#fff' }}>
                See everything in one session
              </Typography>
              <Typography variant="body2" sx={{ mt: 1, color: 'rgba(247,247,243,.74)', maxWidth: 620 }}>
                Reception desk, approvals, reports, users and settings, plus the platform console with organizations, roles, subscriptions and audit logs.
              </Typography>
            </Box>
            <Button onClick={goGuest} size="large" endIcon={<ArrowRight size={17} />} sx={{ flexShrink: 0, bgcolor: palette.lime, color: palette.graphite, '&:hover': { bgcolor: '#B9E85A' } }}>
              Continue as guest
            </Button>
          </Stack>
        </motion.div>

        <Typography variant="body2" color="text.secondary" sx={{ mt: { xs: 8, md: 10 }, fontWeight: 600 }}>
          Or explore as one role
        </Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 5, mt: 4 }}>
          {PERSONAS.map((p, i) => (
            <motion.div key={p.role} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 + i * 0.07, ease: [0.22, 1, 0.36, 1] }}>
              <Box
                component="button"
                onClick={() => go(p.role)}
                sx={{
                  all: 'unset',
                  boxSizing: 'border-box',
                  cursor: 'pointer',
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  bgcolor: 'background.paper',
                  border: 1,
                  borderColor: 'divider',
                  borderRadius: '16px',
                  p: 6,
                  transition: 'border-color .2s, transform .2s, box-shadow .2s',
                  '&:hover': { borderColor: p.tone, transform: 'translateY(-2px)', boxShadow: '0 16px 40px -16px rgba(16,38,26,.25)' },
                  '&:hover .go': { bgcolor: p.tone, color: '#fff' },
                  '&:focus-visible': { outline: 2, outlineStyle: 'solid', outlineColor: p.tone, outlineOffset: 2 },
                }}
              >
                <Stack direction="row" alignItems="center" justifyContent="space-between">
                  <Typography sx={{ fontFamily: font.mono, fontSize: 12, color: p.tone, fontWeight: 600 }}>{p.role === 'SUPER_ADMIN' ? 'Super Admin' : p.role === 'ADMIN' ? 'Admin' : 'User'}</Typography>
                  <p.icon size={18} color={p.tone} />
                </Stack>
                <Stack direction="row" gap={3} alignItems="center" sx={{ mt: 6 }}>
                  <PersonAvatar name={p.name} size={44} />
                  <Box>
                    <Typography variant="h5">{p.name}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {p.title}
                    </Typography>
                  </Box>
                </Stack>
                <Stack component="ul" gap={2} sx={{ listStyle: 'none', p: 0, m: 0, mt: 6, flex: 1 }}>
                  {p.points.map((pt) => (
                    <Stack component="li" key={pt} direction="row" gap={2.5} alignItems="flex-start">
                      <Box sx={{ width: 5, height: 5, borderRadius: '50%', bgcolor: p.tone, mt: '8px', flexShrink: 0 }} />
                      <Typography variant="body2" color="text.secondary">
                        {pt}
                      </Typography>
                    </Stack>
                  ))}
                </Stack>
                <Stack className="go" direction="row" alignItems="center" justifyContent="space-between" sx={{ mt: 7, px: 4, height: 40, borderRadius: '9px', bgcolor: 'surface.sunken', fontWeight: 600, fontSize: 14, transition: 'background-color .2s, color .2s' }}>
                  Continue as {p.name.split(' ')[0]}
                  <ArrowRight size={16} />
                </Stack>
              </Box>
            </motion.div>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
