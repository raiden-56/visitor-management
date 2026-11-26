import { Box, Button, IconButton, Stack, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, TriangleAlert, X, XCircle } from 'lucide-react';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { uiActions, type Toast } from '@/app/store/uiSlice';

const ICON = { success: CheckCircle2, error: XCircle, info: Info, warning: TriangleAlert };
const COLOR = { success: '#4CB37A', error: '#E0675F', info: '#6FB0AF', warning: '#F0B45A' };

function ToastItem({ t }: { t: Toast }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const Icon = ICON[t.tone];
  useEffect(() => {
    const id = setTimeout(() => dispatch(uiActions.dismissToast(t.id)), t.tone === 'error' ? 7000 : 4200);
    return () => clearTimeout(id);
  }, [dispatch, t.id, t.tone]);
  return (
    <motion.div layout initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 24 }} transition={{ duration: 0.22 }}>
      <Stack
        direction="row"
        alignItems="center"
        gap={3}
        role={t.tone === 'error' ? 'alert' : 'status'}
        sx={{ bgcolor: '#202622', color: '#F7F7F3', borderRadius: '12px', pl: 4, pr: 2, py: 2.5, minWidth: 280, maxWidth: 420, boxShadow: '0 12px 32px rgba(0,0,0,.24)' }}
      >
        <Icon size={18} color={COLOR[t.tone]} style={{ flexShrink: 0 }} />
        <Typography variant="body2" sx={{ flex: 1, color: 'inherit' }}>
          {t.message}
        </Typography>
        {t.action && (
          <Button size="small" sx={{ color: '#C8F36B', minHeight: 26 }} onClick={() => { navigate(t.action!.to); dispatch(uiActions.dismissToast(t.id)); }}>
            {t.action.label}
          </Button>
        )}
        <IconButton size="small" aria-label="Dismiss" onClick={() => dispatch(uiActions.dismissToast(t.id))} sx={{ color: '#9AA49D', '&:hover': { color: '#fff', bgcolor: 'rgba(255,255,255,.08)' } }}>
          <X size={14} />
        </IconButton>
      </Stack>
    </motion.div>
  );
}

export function Toaster() {
  const toasts = useAppSelector((s) => s.ui.toasts);
  return (
    <Box aria-live="polite" sx={{ position: 'fixed', zIndex: 2000, bottom: { xs: 84, md: 24 }, right: { xs: 12, md: 24 }, left: { xs: 12, sm: 'auto' }, display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'flex-end' }}>
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <ToastItem key={t.id} t={t} />
        ))}
      </AnimatePresence>
    </Box>
  );
}
