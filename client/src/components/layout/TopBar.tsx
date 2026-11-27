import { Box, Button, Divider, IconButton, ListItemIcon, Menu, MenuItem, Stack, Tooltip, Typography, useMediaQuery, useTheme } from '@mui/material';
import { LogOut, Menu as MenuIcon, Monitor, Moon, Plus, Sun, UserRound, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { uiActions } from '@/app/store/uiSlice';
import { roleLabel } from '@/app/config/labels';
import { PersonAvatar } from '@/components/common/Avatars';
import { LogoMark } from '@/components/common/Logo';
import { useCan, useOnline } from '@/hooks';
import { signOut } from '@/services/actions';
import { NotificationBell } from './NotificationPanel';
import { GlobalSearch } from './GlobalSearch';

export function ThemeSwitcher() {
  const mode = useAppSelector((s) => s.ui.colorMode);
  const dispatch = useAppDispatch();
  const next = mode === 'light' ? 'dark' : mode === 'dark' ? 'system' : 'light';
  const Icon = mode === 'light' ? Sun : mode === 'dark' ? Moon : Monitor;
  return (
    <Tooltip title={`Theme: ${mode} (switch to ${next})`}>
      <IconButton aria-label={`Switch theme to ${next}`} onClick={() => dispatch(uiActions.setColorMode(next))}>
        <Icon size={18} />
      </IconButton>
    </Tooltip>
  );
}

export function TopBar({ onOpenNav }: { onOpenNav: () => void }) {
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const user = useAppSelector((s) => s.session.user);
  const demo = useAppSelector((s) => s.session.mode === 'demo');
  const guest = useAppSelector((s) => s.session.mode === 'demo' && s.session.guest);
  const online = useOnline();
  const canRegister = useCan('visitors:create');
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  if (!user) return null;
  const platform = user.baseRole === 'SUPER_ADMIN';

  return (
    <Box component="header" sx={{ position: 'sticky', top: 0, zIndex: 15, bgcolor: 'background.default', borderBottom: 1, borderColor: 'divider', backdropFilter: 'saturate(1.4) blur(8px)', backgroundColor: (t) => (t.palette.mode === 'dark' ? 'rgba(18,21,19,.86)' : 'rgba(247,247,243,.86)') }}>
      <Stack direction="row" alignItems="center" gap={2} sx={{ height: 60, px: { xs: 3, md: 8 } }}>
        {!desktop && (
          <>
            <IconButton aria-label="Open navigation" onClick={onOpenNav} edge="start">
              <MenuIcon size={20} />
            </IconButton>
            <LogoMark size={26} inverted={platform} />
          </>
        )}
        <GlobalSearch />
        <Box sx={{ flex: 1 }} />
        {!online && (
          <Tooltip title="You are offline. Viewing cached data; changes that need the server are paused.">
            <Stack direction="row" alignItems="center" gap={1.5} sx={{ px: 2.5, height: 28, borderRadius: '7px', bgcolor: 'rgba(240,180,90,.16)', color: '#8A5A12', fontSize: 12, fontWeight: 600 }} role="status">
              <WifiOff size={14} /> {desktop && 'Offline'}
            </Stack>
          </Tooltip>
        )}
        {canRegister && !platform && desktop && (
          <Button variant="contained" size="small" startIcon={<Plus size={15} />} onClick={() => navigate('/app/visitors/new')}>
            Register visitor
          </Button>
        )}
        <ThemeSwitcher />
        <NotificationBell />
        <Box component="button" onClick={(e) => setAnchor(e.currentTarget)} aria-label="Account menu" sx={{ all: 'unset', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 2.5, pl: 1, borderRadius: '10px', '&:focus-visible': { outline: 2, outlineColor: 'primary.main' } }}>
          <PersonAvatar name={guest ? 'Guest' : user.name} size={32} />
          {desktop && (
            <Box sx={{ textAlign: 'left', lineHeight: 1.2 }}>
              <Typography variant="body2" fontWeight={600} noWrap>
                {guest ? 'Guest' : user.name}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {guest ? 'Full access' : roleLabel[user.baseRole]}
                {demo && ' · Demo'}
              </Typography>
            </Box>
          )}
        </Box>
        <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
          <Box sx={{ px: 3, py: 2, minWidth: 220 }}>
            <Typography variant="body2" fontWeight={600}>
              {guest ? 'Guest' : user.name}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {guest ? `This area is shown as ${user.name}, ${roleLabel[user.baseRole]}` : user.email}
            </Typography>
          </Box>
          <Divider sx={{ my: 1 }} />
          {!platform && (
            <MenuItem onClick={() => { setAnchor(null); navigate('/app/profile'); }}>
              <ListItemIcon><UserRound size={16} /></ListItemIcon>
              Profile
            </MenuItem>
          )}
          <MenuItem
            onClick={async () => {
              setAnchor(null);
              await dispatch(signOut());
              navigate(demo && !guest ? '/demo' : '/login');
            }}
          >
            <ListItemIcon><LogOut size={16} /></ListItemIcon>
            {demo ? 'Exit demo' : 'Sign out'}
          </MenuItem>
        </Menu>
      </Stack>
    </Box>
  );
}
