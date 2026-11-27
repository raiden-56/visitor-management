import { Box, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { ChevronsLeft, ChevronsRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { selectMyNotifications, selectPendingApprovals, selectRoles, selectScopedVisits } from '@/app/store/selectors';
import { uiActions } from '@/app/store/uiSlice';
import { GUEST_NAVIGATION, NAVIGATION, type NavItem } from '@/app/config/navigation';
import { hasPermission } from '@/app/config/permissions';
import { LogoMark } from '@/components/common/Logo';
import { palette, surfaces } from '@/theme/tokens';
import { useTheme } from '@mui/material/styles';

export const SIDEBAR_W = 248;
export const SIDEBAR_COLLAPSED_W = 68;

export function useNavItems(): NavItem[] {
  const user = useAppSelector((s) => s.session.user);
  const roles = useAppSelector(selectRoles);
  const guest = useAppSelector((s) => s.session.mode === 'demo' && s.session.guest);
  if (!user) return [];
  // A guest opens workspace pages as the Admin persona, whichever area they are in right now
  if (guest) return GUEST_NAVIGATION.filter((i) => !i.permission || hasPermission(roles, 'ADMIN', i.permission));
  return NAVIGATION[user.baseRole].filter((i) => !i.permission || hasPermission(roles, user.role, i.permission));
}

export function useNavBadges() {
  const approvals = useAppSelector(selectPendingApprovals).length;
  const unread = useAppSelector(selectMyNotifications).filter((n) => !n.read).length;
  const inside = useAppSelector(selectScopedVisits).filter((v) => v.status === 'CHECKED_IN').length;
  return { approvals, notifications: unread, inside } as Record<NonNullable<NavItem['badge']>, number>;
}

export function NavList({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const items = useNavItems();
  const badges = useNavBadges();
  let lastSection: string | undefined;
  return (
    <Stack component="ul" gap={0.5} sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {items.map((item) => {
        const showSection = item.section && item.section !== lastSection;
        lastSection = item.section ?? lastSection;
        const count = item.badge ? badges[item.badge] : 0;
        const Icon = item.icon;
        return (
          <Box component="li" key={item.to}>
            {showSection && !collapsed && (
              <Typography sx={{ fontSize: 11, fontWeight: 600, color: 'rgba(201,207,202,.5)', px: 3, pt: 5, pb: 1.5 }}>{item.section}</Typography>
            )}
            {showSection && collapsed && <Box sx={{ height: '1px', bgcolor: 'rgba(255,255,255,.08)', mx: 3, my: 3 }} />}
            <Tooltip title={collapsed ? item.label : ''} placement="right">
              <Box
                component={NavLink}
                to={item.to}
                onClick={onNavigate}
                end={item.to.endsWith('overview')}
                sx={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 3,
                  height: 36,
                  px: collapsed ? 0 : 3,
                  justifyContent: collapsed ? 'center' : 'flex-start',
                  borderRadius: '8px',
                  color: 'rgba(214,220,215,.78)',
                  textDecoration: 'none',
                  fontSize: 13.5,
                  fontWeight: 500,
                  transition: 'background-color .15s, color .15s',
                  '&:hover': { bgcolor: 'rgba(255,255,255,.06)', color: '#fff' },
                  '&.active': { bgcolor: 'rgba(255,255,255,.09)', color: '#fff' },
                  '&.active .nav-indicator': { opacity: 1 },
                  '&:focus-visible': { outline: `2px solid ${palette.lime}`, outlineOffset: -2 },
                }}
              >
                <Box className="nav-indicator" sx={{ position: 'absolute', left: -12, top: 9, bottom: 9, width: 3, borderRadius: 2, bgcolor: palette.lime, opacity: 0, transition: 'opacity .15s' }} />
                <Icon size={17} strokeWidth={1.8} style={{ flexShrink: 0 }} />
                {!collapsed && (
                  <Box component="span" sx={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.label}
                  </Box>
                )}
                {count > 0 &&
                  (collapsed ? (
                    <Box sx={{ position: 'absolute', top: 7, right: 14, width: 7, height: 7, borderRadius: '50%', bgcolor: palette.amber }} />
                  ) : (
                    <Box sx={{ minWidth: 20, height: 18, px: 1.5, borderRadius: '5px', bgcolor: item.badge === 'approvals' ? palette.amber : 'rgba(255,255,255,.12)', color: item.badge === 'approvals' ? palette.graphite : '#fff', fontSize: 11, fontWeight: 700, display: 'grid', placeItems: 'center' }} className="tabular">
                      {count}
                    </Box>
                  ))}
              </Box>
            </Tooltip>
          </Box>
        );
      })}
    </Stack>
  );
}

export function Sidebar() {
  const collapsed = useAppSelector((s) => s.ui.sidebarCollapsed);
  const user = useAppSelector((s) => s.session.user);
  const org = useAppSelector((s) => s.workspace.organizations.find((o) => o.id === s.session.user?.organizationId));
  const facility = useAppSelector((s) => s.workspace.facilities.find((f) => f.id === s.session.user?.facilityId));
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const platform = user?.baseRole === 'SUPER_ADMIN';
  const s = surfaces[theme.palette.mode];
  const listRef = useRef<HTMLDivElement>(null);

  // The shell remounts when a guest moves between the workspace and the platform console;
  // keep the current page's link in view in the (long) guest list.
  useEffect(() => {
    listRef.current?.querySelector('a.active')?.scrollIntoView({ block: 'nearest' });
  }, []);

  return (
    <motion.nav
      aria-label="Main navigation"
      animate={{ width: collapsed ? SIDEBAR_COLLAPSED_W : SIDEBAR_W }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      style={{ flexShrink: 0, position: 'sticky', top: 0, height: '100dvh', zIndex: 20 }}
    >
      <Box sx={{ height: '100%', bgcolor: platform ? s.sidebarPlatform : s.sidebar, display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRight: '1px solid rgba(255,255,255,.04)' }}>
        <Stack direction="row" alignItems="center" gap={2.5} sx={{ height: 64, px: collapsed ? 0 : 5, justifyContent: collapsed ? 'center' : 'flex-start', flexShrink: 0 }}>
          <LogoMark size={28} inverted={platform} />
          {!collapsed && (
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ color: '#fff', fontWeight: 700, fontSize: 16, letterSpacing: '-0.02em', lineHeight: 1.1 }}>GateFlow</Typography>
              <Typography sx={{ color: platform ? palette.lime : 'rgba(201,207,202,.6)', fontSize: 11, fontWeight: 550, lineHeight: 1.3 }} noWrap>
                {platform ? 'Platform console' : org?.name}
              </Typography>
            </Box>
          )}
        </Stack>

        {!collapsed && !platform && facility && (
          <Box sx={{ mx: 4, mb: 3, px: 3, py: 2.5, borderRadius: '10px', bgcolor: 'rgba(255,255,255,.05)', border: '1px solid rgba(255,255,255,.06)' }}>
            <Typography sx={{ fontSize: 11, color: 'rgba(201,207,202,.55)' }}>Facility</Typography>
            <Typography sx={{ fontSize: 13, color: '#fff', fontWeight: 550 }} noWrap>
              {facility.name}
            </Typography>
          </Box>
        )}

        <Box ref={listRef} sx={{ flex: 1, overflowY: 'auto', px: collapsed ? 2.5 : 3, py: 2, '&::-webkit-scrollbar': { width: 0 } }}>
          <NavList collapsed={collapsed} />
        </Box>

        <Box sx={{ p: 3, borderTop: '1px solid rgba(255,255,255,.06)', display: 'flex', justifyContent: collapsed ? 'center' : 'flex-end' }}>
          <Tooltip title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} placement="right">
            <IconButton size="small" onClick={() => dispatch(uiActions.toggleSidebar())} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} sx={{ color: 'rgba(201,207,202,.6)', '&:hover': { color: '#fff', bgcolor: 'rgba(255,255,255,.06)' } }}>
              {collapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
            </IconButton>
          </Tooltip>
        </Box>
      </Box>
    </motion.nav>
  );
}
