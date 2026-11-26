import { Badge, Box, Button, Drawer, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, BellOff, CheckCheck, CircleAlert, ClipboardCheck, LogIn, LogOut, Mail, Settings2, X, XCircle, type LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { selectMyNotifications } from '@/app/store/selectors';
import { uiActions } from '@/app/store/uiSlice';
import { EmptyState } from '@/components/common/States';
import { markNotificationsRead } from '@/services/actions';
import type { AppNotification } from '@/types';
import { fromNow } from '@/utils/format';

export const NOTIFICATION_ICON: Record<AppNotification['kind'], { icon: LucideIcon; color: string }> = {
  APPROVAL: { icon: ClipboardCheck, color: '#C9922F' },
  CHECK_IN: { icon: LogIn, color: '#246B45' },
  CHECK_OUT: { icon: LogOut, color: '#647067' },
  INVITE: { icon: Mail, color: '#4C8C8C' },
  REJECTED: { icon: XCircle, color: '#C94A43' },
  APPROVED: { icon: CheckCheck, color: '#2E8B57' },
  SYSTEM: { icon: Settings2, color: '#647067' },
  CANCELLED: { icon: X, color: '#8A948D' },
  WAITING: { icon: CircleAlert, color: '#C9922F' },
};

export function NotificationRow({ n, onOpen }: { n: AppNotification; onOpen: (n: AppNotification) => void }) {
  const meta = NOTIFICATION_ICON[n.kind];
  const Icon = meta.icon;
  return (
    <Box
      component="button"
      onClick={() => onOpen(n)}
      sx={{
        all: 'unset',
        boxSizing: 'border-box',
        width: '100%',
        display: 'flex',
        gap: 3,
        px: 5,
        py: 3.5,
        cursor: 'pointer',
        position: 'relative',
        '&:hover': { bgcolor: 'surface.sunken' },
        '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: -2 },
      }}
    >
      <Box sx={{ width: 32, height: 32, borderRadius: '9px', bgcolor: `${meta.color}1A`, color: meta.color, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
        <Icon size={15} />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" fontWeight={n.read ? 500 : 650}>
          {n.title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
          {n.body}
        </Typography>
        <Typography variant="caption" color="text.disabled" sx={{ mt: 1, display: 'block' }}>
          {fromNow(n.createdAt)}
        </Typography>
      </Box>
      {!n.read && <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'primary.main', mt: 1.5, flexShrink: 0 }} aria-label="Unread" />}
    </Box>
  );
}

export function NotificationBell() {
  const dispatch = useAppDispatch();
  const unread = useAppSelector(selectMyNotifications).filter((n) => !n.read).length;
  return (
    <Tooltip title="Notifications">
      <IconButton aria-label={`Notifications, ${unread} unread`} onClick={() => dispatch(uiActions.setNotificationsOpen(true))}>
        <Badge
          badgeContent={unread}
          max={9}
          sx={{ '& .MuiBadge-badge': { bgcolor: 'brand.amber', color: 'brand.graphite', fontSize: 10, fontWeight: 700, minWidth: 16, height: 16, px: 0.75 } }}
        >
          <motion.span key={unread} initial={{ rotate: 0 }} animate={unread ? { rotate: [0, -14, 12, -6, 0] } : {}} transition={{ duration: 0.5 }} style={{ display: 'inline-flex' }}>
            <Bell size={18} />
          </motion.span>
        </Badge>
      </IconButton>
    </Tooltip>
  );
}

export function NotificationPanel() {
  const open = useAppSelector((s) => s.ui.notificationsOpen);
  const list = useAppSelector(selectMyNotifications);
  const role = useAppSelector((s) => s.session.user?.baseRole);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const close = () => dispatch(uiActions.setNotificationsOpen(false));
  const unread = list.filter((n) => !n.read);

  const openItem = (n: AppNotification) => {
    if (!n.read) dispatch(markNotificationsRead([n.id]));
    if (n.link) {
      navigate(n.link);
      close();
    }
  };

  return (
    <Drawer anchor="right" open={open} onClose={close} PaperProps={{ sx: { width: { xs: '100%', sm: 400 }, borderLeft: 1, borderColor: 'divider' } }}>
      <Stack direction="row" alignItems="center" sx={{ px: 5, height: 64, borderBottom: 1, borderColor: 'divider', flexShrink: 0 }}>
        <Typography variant="h6" sx={{ flex: 1 }}>
          Notifications
        </Typography>
        {unread.length > 0 && (
          <Button size="small" startIcon={<CheckCheck size={15} />} onClick={() => dispatch(markNotificationsRead(unread.map((n) => n.id)))}>
            Mark all read
          </Button>
        )}
        <IconButton aria-label="Close notifications" onClick={close} sx={{ ml: 1 }}>
          <X size={18} />
        </IconButton>
      </Stack>
      <Box sx={{ flex: 1, overflowY: 'auto' }}>
        {list.length === 0 ? (
          <EmptyState icon={BellOff} title="No notifications" description="Approvals, arrivals and updates about your visitors will appear here." />
        ) : (
          <AnimatePresence initial={false}>
            {list.slice(0, 40).map((n) => (
              <motion.div key={n.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0 }}>
                <NotificationRow n={n} onOpen={openItem} />
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </Box>
      {role !== 'SUPER_ADMIN' && (
        <Box sx={{ p: 3, borderTop: 1, borderColor: 'divider' }}>
          <Button
            fullWidth
            onClick={() => {
              navigate('/app/notifications');
              close();
            }}
          >
            View all notifications
          </Button>
        </Box>
      )}
    </Drawer>
  );
}
