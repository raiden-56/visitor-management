import { Box, Stack, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import {
  Ban,
  CalendarClock,
  Check,
  CircleAlert,
  Clock,
  FileQuestion,
  LogIn,
  LogOut,
  Mail,
  MessageSquare,
  UserPlus,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { VisitEventType } from '@/types';
import { fmtDateTime } from '@/utils/format';

const EVENT_META: Record<VisitEventType, { icon: LucideIcon; label: string; color: string }> = {
  REGISTERED: { icon: UserPlus, label: 'Registered', color: '#647067' },
  INVITED: { icon: Mail, label: 'Invitation sent', color: '#4C8C8C' },
  APPROVAL_REQUESTED: { icon: Clock, label: 'Approval requested', color: '#C9922F' },
  APPROVED: { icon: Check, label: 'Approved', color: '#2E8B57' },
  REJECTED: { icon: X, label: 'Rejected', color: '#C94A43' },
  INFO_REQUESTED: { icon: FileQuestion, label: 'More information requested', color: '#C9922F' },
  CHECKED_IN: { icon: LogIn, label: 'Checked in', color: '#246B45' },
  CHECKED_OUT: { icon: LogOut, label: 'Checked out', color: '#647067' },
  CANCELLED: { icon: Ban, label: 'Cancelled', color: '#8A948D' },
  RESCHEDULED: { icon: CalendarClock, label: 'Rescheduled', color: '#4C8C8C' },
  EXTENDED: { icon: Clock, label: 'Visit extended', color: '#4C8C8C' },
  NO_SHOW: { icon: CircleAlert, label: 'Marked no-show', color: '#8A948D' },
  EXPIRED: { icon: Clock, label: 'Expired', color: '#8A948D' },
  NOTE: { icon: MessageSquare, label: 'Note', color: '#647067' },
  INCIDENT: { icon: CircleAlert, label: 'Incident reported', color: '#C94A43' },
};

export interface TimelineItem {
  id: string;
  type?: VisitEventType;
  icon?: LucideIcon;
  color?: string;
  title: React.ReactNode;
  meta?: React.ReactNode;
  at: string;
}

export function ActivityTimeline({ items, dense }: { items: TimelineItem[]; dense?: boolean }) {
  return (
    <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {items.map((it, i) => {
        const meta = it.type ? EVENT_META[it.type] : undefined;
        const Icon = it.icon ?? meta?.icon ?? Clock;
        const color = it.color ?? meta?.color ?? '#647067';
        return (
          <motion.li key={it.id} initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i * 0.035, 0.3), duration: 0.22 }} style={{ display: 'flex', gap: 12, position: 'relative', paddingBottom: i === items.length - 1 ? 0 : dense ? 14 : 18 }}>
            {i < items.length - 1 && <Box sx={{ position: 'absolute', left: 13, top: 30, bottom: 2, width: '1px', bgcolor: 'divider' }} />}
            <Box sx={{ width: 27, height: 27, borderRadius: '8px', display: 'grid', placeItems: 'center', bgcolor: `${color}1A`, color, flexShrink: 0 }}>
              <Icon size={14} strokeWidth={2} />
            </Box>
            <Stack sx={{ minWidth: 0, pt: 0.5 }}>
              <Typography variant="body2" component="div" sx={{ fontWeight: 500 }}>
                {it.title ?? meta?.label}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {fmtDateTime(it.at)}
                {it.meta ? <> · {it.meta}</> : null}
              </Typography>
            </Stack>
          </motion.li>
        );
      })}
    </Box>
  );
}

export const eventLabel = (t: VisitEventType) => EVENT_META[t].label;
