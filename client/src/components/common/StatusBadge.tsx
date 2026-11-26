import { Box, useTheme } from '@mui/material';
import { status as light, statusDark, type StatusTone } from '@/theme/tokens';
import { visitStatusMeta } from '@/app/config/labels';
import type { EntityStatus, VisitStatus } from '@/types';

export function Badge({ tone, children, dot = true, size = 'sm' }: { tone: StatusTone; children: React.ReactNode; dot?: boolean; size?: 'sm' | 'xs' }) {
  const theme = useTheme();
  const t = (theme.palette.mode === 'dark' ? statusDark : light)[tone];
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 1.5,
        px: size === 'xs' ? 1.5 : 2,
        height: size === 'xs' ? 20 : 22,
        borderRadius: '6px',
        bgcolor: t.bg,
        color: t.fg,
        fontSize: size === 'xs' ? 11 : 12,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        lineHeight: 1,
      }}
    >
      {dot && <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: t.dot, flexShrink: 0 }} />}
      {children}
    </Box>
  );
}

export function VisitStatusBadge({ status, size }: { status: VisitStatus; size?: 'sm' | 'xs' }) {
  const m = visitStatusMeta[status];
  return (
    <Badge tone={m.tone} size={size}>
      {m.label}
    </Badge>
  );
}

export function EntityStatusBadge({ status }: { status: EntityStatus }) {
  const tone: StatusTone = status === 'ACTIVE' ? 'success' : status === 'SUSPENDED' ? 'error' : 'neutral';
  return <Badge tone={tone}>{status[0] + status.slice(1).toLowerCase()}</Badge>;
}
