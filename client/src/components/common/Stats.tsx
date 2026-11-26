import { Box, Stack, Typography } from '@mui/material';
import { motion, useMotionValue, useTransform, animate } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from 'lucide-react';
import { useEffect } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useReducedMotion } from '@/hooks';

export function CountUp({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const reduced = useReducedMotion();
  const mv = useMotionValue(reduced ? value : 0);
  const text = useTransform(mv, (v) => v.toFixed(decimals));
  useEffect(() => {
    if (reduced) {
      mv.set(value);
      return;
    }
    const c = animate(mv, value, { duration: 0.7, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [value, mv, reduced]);
  return <motion.span>{text}</motion.span>;
}

export interface Kpi {
  label: string;
  value: number | string;
  suffix?: string;
  delta?: { value: number; label: string; goodWhenUp?: boolean };
  hint?: string;
  icon?: LucideIcon;
  to?: string;
  accent?: boolean;
}

/**
 * KPIs rendered as one segmented strip rather than a row of floating cards —
 * reads as a single instrument panel and keeps the dashboard calm.
 */
export function KpiStrip({ items }: { items: Kpi[] }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'repeat(2, minmax(0,1fr))', lg: `repeat(${items.length}, minmax(0,1fr))` },
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'divider',
        borderRadius: '14px',
        overflow: 'hidden',
      }}
    >
      {items.map((k, i) => {
        const Icon = k.icon;
        const up = (k.delta?.value ?? 0) >= 0;
        const good = k.delta ? (k.delta.goodWhenUp === false ? !up : up) : true;
        const content = (
          <Stack
            sx={{
              p: { xs: 4, md: 5 },
              height: '100%',
              borderLeft: { lg: i === 0 ? 0 : 1 },
              borderTop: { xs: i >= 2 ? 1 : 0, lg: 0 },
              borderRight: { xs: i % 2 === 0 ? 1 : 0, lg: 0 },
              borderColor: 'divider',
              position: 'relative',
              transition: 'background-color .15s',
              '&:hover': k.to ? { bgcolor: 'surface.sunken' } : undefined,
            }}
          >
            <Stack direction="row" alignItems="center" gap={2} sx={{ color: 'text.secondary' }}>
              {Icon && <Icon size={15} strokeWidth={1.9} />}
              <Typography variant="body2" color="inherit" fontWeight={500} noWrap>
                {k.label}
              </Typography>
              {k.accent && <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'brand.lime', boxShadow: '0 0 0 3px rgba(200,243,107,.25)', ml: 'auto' }} />}
            </Stack>
            <Typography className="tabular" sx={{ fontSize: { xs: 26, md: 32 }, fontWeight: 650, letterSpacing: '-0.03em', mt: 2, lineHeight: 1.1 }}>
              {typeof k.value === 'number' ? <CountUp value={k.value} /> : k.value}
              {k.suffix && (
                <Typography component="span" sx={{ fontSize: 15, color: 'text.secondary', ml: 1, fontWeight: 500 }}>
                  {k.suffix}
                </Typography>
              )}
            </Typography>
            {(k.delta || k.hint) && (
              <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 1.5 }}>
                {k.delta && (
                  <Typography component="span" variant="caption" sx={{ display: 'inline-flex', alignItems: 'center', fontWeight: 600, color: good ? 'success.main' : 'error.main' }}>
                    {up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                    {Math.abs(k.delta.value)}%
                  </Typography>
                )}
                <Typography variant="caption" color="text.secondary" noWrap>
                  {k.delta?.label ?? k.hint}
                </Typography>
              </Stack>
            )}
          </Stack>
        );
        return k.to ? (
          <Box key={k.label} component={RouterLink} to={k.to} sx={{ color: 'inherit', textDecoration: 'none', '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: -2 } }}>
            {content}
          </Box>
        ) : (
          <Box key={k.label}>{content}</Box>
        );
      })}
    </Box>
  );
}

export function Meter({ value, max, color = 'primary.main' }: { value: number; max: number; color?: string }) {
  const pct = max ? Math.min(100, (value / max) * 100) : 0;
  return (
    <Box sx={{ height: 6, borderRadius: 3, bgcolor: 'surface.sunken', overflow: 'hidden' }} role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} style={{ height: '100%' }}>
        <Box sx={{ height: '100%', bgcolor: color, borderRadius: 3 }} />
      </motion.div>
    </Box>
  );
}
