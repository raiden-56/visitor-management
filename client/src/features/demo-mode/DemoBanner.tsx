import { Box, Button, ListItemIcon, ListItemText, Menu, MenuItem, Stack, Typography, Divider } from '@mui/material';
import { Check, ChevronDown, FlaskConical, LogOut, RotateCcw, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { homePath } from '@/app/config/navigation';
import { roleLabel } from '@/app/config/labels';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { useToast } from '@/hooks';
import { exitDemo, resetDemoData, startGuest, switchDemoRole } from '@/services/actions';
import { palette } from '@/theme/tokens';
import type { Role } from '@/types';

const ROLES: { role: Role; who: string; desc: string }[] = [
  { role: 'USER', who: 'Priya Menon', desc: 'Host — invites visitors, approves requests' },
  { role: 'ADMIN', who: 'Vikram Desai', desc: 'Facility admin — desk, reports, users' },
  { role: 'SUPER_ADMIN', who: 'Aditi Rao', desc: 'Platform owner — tenants, plans, health' },
];

/** Demo-only control strip. Never rendered outside demo mode. */
export function DemoBanner() {
  const user = useAppSelector((s) => s.session.user);
  const mode = useAppSelector((s) => s.session.mode);
  const guest = useAppSelector((s) => s.session.guest);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const { confirm, dialog } = useConfirm();
  const [roleMenu, setRoleMenu] = useState<HTMLElement | null>(null);
  const [demoMenu, setDemoMenu] = useState<HTMLElement | null>(null);
  if (mode !== 'demo' || !user) return null;

  const switchTo = (role: Role) => {
    setRoleMenu(null);
    if (!guest && role === user.baseRole) return;
    dispatch(switchDemoRole(role));
    navigate(homePath(role));
    toast(`Now viewing as ${roleLabel[role]}`, 'info');
  };
  const switchToGuest = () => {
    setRoleMenu(null);
    if (guest) return;
    dispatch(startGuest());
    navigate(homePath('ADMIN'));
    toast('Guest access: every screen is open', 'info');
  };

  return (
    <Box role="region" aria-label="Demo mode" sx={{ bgcolor: palette.lime, color: palette.graphite, position: 'relative', zIndex: 30 }}>
      <Stack direction="row" alignItems="center" gap={{ xs: 2, md: 4 }} sx={{ minHeight: 40, px: { xs: 3, md: 6 }, py: 1 }}>
        <FlaskConical size={16} style={{ flexShrink: 0 }} />
        <Typography variant="body2" sx={{ fontWeight: 600, display: { xs: 'none', lg: 'block' }, color: 'inherit' }}>
          {guest ? "You're exploring GateFlow as a guest." : "You're exploring GateFlow Demo."}
          <Box component="span" sx={{ fontWeight: 450, ml: 1 }}>
            {guest ? 'Every screen is open. Changes are temporary and use sample data only.' : "Changes made here are temporary and won't affect real records."}
          </Box>
        </Typography>
        <Typography variant="body2" sx={{ fontWeight: 650, display: { xs: 'block', lg: 'none' }, color: 'inherit' }}>
          {guest ? 'Guest mode' : 'Demo mode'}
        </Typography>
        <Box sx={{ flex: 1 }} />
        <Button
          size="small"
          onClick={(e) => setRoleMenu(e.currentTarget)}
          endIcon={<ChevronDown size={14} />}
          aria-haspopup="menu"
          sx={{ color: palette.graphite, bgcolor: 'rgba(32,38,34,.08)', minHeight: 28, '&:hover': { bgcolor: 'rgba(32,38,34,.14)' } }}
        >
          <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' }, fontWeight: 450, mr: 1 }}>
            Viewing as
          </Box>
          {guest ? 'Guest' : roleLabel[user.baseRole]}
        </Button>
        <Button size="small" onClick={(e) => setDemoMenu(e.currentTarget)} endIcon={<ChevronDown size={14} />} sx={{ color: palette.graphite, minHeight: 28, '&:hover': { bgcolor: 'rgba(32,38,34,.08)' } }}>
          Demo
        </Button>
      </Stack>

      <Menu anchorEl={roleMenu} open={!!roleMenu} onClose={() => setRoleMenu(null)}>
        <Typography variant="caption" color="text.secondary" sx={{ px: 3, py: 1, display: 'block' }}>
          Switch view
        </Typography>
        <MenuItem onClick={switchToGuest} selected={guest} sx={{ py: 1.5, alignItems: 'flex-start' }}>
          <ListItemIcon sx={{ mt: 0.5 }}>{guest ? <Check size={16} /> : <span />}</ListItemIcon>
          <ListItemText primary="Guest · full access" secondary="Every screen from one menu" primaryTypographyProps={{ fontSize: 14, fontWeight: 550 }} secondaryTypographyProps={{ fontSize: 12 }} />
        </MenuItem>
        <Divider />
        {ROLES.map((r) => {
          const current = !guest && r.role === user.baseRole;
          return (
            <MenuItem key={r.role} onClick={() => switchTo(r.role)} selected={current} sx={{ py: 1.5, alignItems: 'flex-start' }}>
              <ListItemIcon sx={{ mt: 0.5 }}>{current ? <Check size={16} /> : <span />}</ListItemIcon>
              <ListItemText primary={`${roleLabel[r.role]} · ${r.who}`} secondary={r.desc} primaryTypographyProps={{ fontSize: 14, fontWeight: 550 }} secondaryTypographyProps={{ fontSize: 12 }} />
            </MenuItem>
          );
        })}
      </Menu>

      <Menu anchorEl={demoMenu} open={!!demoMenu} onClose={() => setDemoMenu(null)}>
        <MenuItem
          onClick={async () => {
            setDemoMenu(null);
            const ok = await confirm({ title: 'Reset demo data?', description: 'This restores the original sample data and discards every change you made in this demo session. Your current view is kept.', confirmLabel: 'Reset data' });
            if (ok === null) return;
            dispatch(resetDemoData());
            toast('Demo data restored to the original sample set', 'success');
          }}
        >
          <ListItemIcon><RotateCcw size={16} /></ListItemIcon>
          <ListItemText primary="Reset demo data" secondary="Restore the original sample data" secondaryTypographyProps={{ fontSize: 12 }} />
        </MenuItem>
        <MenuItem
          onClick={async () => {
            setDemoMenu(null);
            const ok = await confirm({ title: 'Restart demo session?', description: 'Clears all demo modifications and returns you to role selection.', confirmLabel: 'Restart' });
            if (ok === null) return;
            dispatch(exitDemo());
            navigate('/demo');
          }}
        >
          <ListItemIcon><RefreshCw size={16} /></ListItemIcon>
          <ListItemText primary="Restart demo session" secondary="Clear changes and pick a role again" secondaryTypographyProps={{ fontSize: 12 }} />
        </MenuItem>
        <Divider />
        <MenuItem
          onClick={() => {
            setDemoMenu(null);
            dispatch(exitDemo());
            navigate('/login');
          }}
        >
          <ListItemIcon><LogOut size={16} /></ListItemIcon>
          Exit demo
        </MenuItem>
      </Menu>
      {dialog}
    </Box>
  );
}
