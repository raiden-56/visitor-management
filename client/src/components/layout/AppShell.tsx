import { Badge, Box, Drawer, Stack, Typography, useMediaQuery, useTheme } from '@mui/material';
import { motion } from 'framer-motion';
import { MoreHorizontal } from 'lucide-react';
import { Suspense, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAppSelector } from '@/app/store';
import { DemoBanner } from '@/features/demo-mode/DemoBanner';
import { LogoMark } from '@/components/common/Logo';
import { DashboardSkeleton, ErrorBoundary } from '@/components/common/States';
import { surfaces, palette } from '@/theme/tokens';
import { NavList, Sidebar, useNavBadges, useNavItems } from './Sidebar';
import { TopBar } from './TopBar';
import { NotificationPanel } from './NotificationPanel';
import { PwaPrompts } from './PwaPrompts';

function MobileBottomNav({ onMore }: { onMore: () => void }) {
  const items = useNavItems().filter((i) => i.primary).slice(0, 4);
  const badges = useNavBadges();
  return (
    <Box
      component="nav"
      aria-label="Quick navigation"
      className="no-print"
      sx={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 25, bgcolor: 'background.paper', borderTop: 1, borderColor: 'divider', pb: 'env(safe-area-inset-bottom)', display: { md: 'none' } }}
    >
      <Stack direction="row" sx={{ height: 60 }}>
        {[...items, null].map((item) => {
          if (!item) {
            return (
              <Box key="more" component="button" onClick={onMore} sx={{ all: 'unset', flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0.75, color: 'text.secondary', fontSize: 10.5, fontWeight: 550, cursor: 'pointer' }}>
                <MoreHorizontal size={20} />
                More
              </Box>
            );
          }
          const Icon = item.icon;
          const count = item.badge ? badges[item.badge] : 0;
          return (
            <Box
              key={item.to}
              component={NavLink}
              to={item.to}
              sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0.75, color: 'text.secondary', textDecoration: 'none', fontSize: 10.5, fontWeight: 550, '&.active': { color: 'text.primary' }, '&.active .ind': { opacity: 1 }, position: 'relative' }}
            >
              <Box className="ind" sx={{ position: 'absolute', top: 0, width: 28, height: 2.5, borderRadius: 2, bgcolor: 'primary.main', opacity: 0 }} />
              <Badge badgeContent={count} max={9} sx={{ '& .MuiBadge-badge': { bgcolor: palette.amber, color: palette.graphite, fontSize: 9, minWidth: 15, height: 15 } }}>
                <Icon size={20} strokeWidth={1.8} />
              </Badge>
              <Box component="span" sx={{ maxWidth: 72, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {item.label.replace('Visitor Management', 'Visitors').replace('Pending ', '').replace('Platform ', '')}
              </Box>
            </Box>
          );
        })}
      </Stack>
    </Box>
  );
}

export default function AppShell() {
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();
  const user = useAppSelector((s) => s.session.user);
  const s = surfaces[theme.palette.mode];
  const platform = user?.baseRole === 'SUPER_ADMIN';

  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <DemoBanner />
      <Box sx={{ display: 'flex', flex: 1, minHeight: 0 }}>
        {desktop && <Sidebar />}
        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <TopBar onOpenNav={() => setDrawer(true)} />
          <Box component="main" id="main" tabIndex={-1} sx={{ flex: 1, px: { xs: 4, md: 8 }, pt: { xs: 5, md: 8 }, pb: { xs: 28, md: 12 }, maxWidth: 1440, width: '100%', mx: 'auto', outline: 'none' }}>
            <ErrorBoundary key={location.pathname}>
              <Suspense fallback={<DashboardSkeleton />}>
                <motion.div key={location.pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}>
                  <Outlet />
                </motion.div>
              </Suspense>
            </ErrorBoundary>
          </Box>
        </Box>
      </Box>

      {!desktop && (
        <>
          <Drawer open={drawer} onClose={() => setDrawer(false)} PaperProps={{ sx: { width: 284, bgcolor: platform ? s.sidebarPlatform : s.sidebar, border: 0 } }}>
            <Stack direction="row" alignItems="center" gap={2.5} sx={{ height: 64, px: 5 }}>
              <LogoMark size={28} inverted={platform} />
              <Typography sx={{ color: '#fff', fontWeight: 700 }}>GateFlow</Typography>
            </Stack>
            <Box sx={{ px: 3, pb: 6, overflowY: 'auto' }}>
              <NavList onNavigate={() => setDrawer(false)} />
            </Box>
          </Drawer>
          <MobileBottomNav onMore={() => setDrawer(true)} />
        </>
      )}
      <NotificationPanel />
      <PwaPrompts />
    </Box>
  );
}
