import { Box, Breadcrumbs, Link, Stack, Typography, type SxProps, type Theme } from '@mui/material';
import { ChevronRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { Link as RouterLink } from 'react-router-dom';
import { motion as m } from '@/theme/tokens';

export function PageHeader({
  title,
  description,
  actions,
  crumbs,
  eyebrow,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  crumbs?: { label: string; to?: string }[];
  eyebrow?: React.ReactNode;
}) {
  return (
    <Box component="header" sx={{ mb: title ? { xs: 5, md: 7 } : 4 }}>
      {crumbs && crumbs.length > 0 && (
        <Breadcrumbs separator={<ChevronRight size={13} />} sx={{ mb: 2, fontSize: 13, '& .MuiBreadcrumbs-separator': { mx: 1, color: 'text.disabled' } }}>
          {crumbs.map((c, i) =>
            c.to ? (
              <Link key={i} component={RouterLink} to={c.to} underline="hover" color="text.secondary">
                {c.label}
              </Link>
            ) : (
              <Typography key={i} fontSize={13} color="text.primary">
                {c.label}
              </Typography>
            ),
          )}
        </Breadcrumbs>
      )}
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'stretch', sm: 'flex-end' }} justifyContent="space-between" gap={4}>
        <Box sx={{ minWidth: 0 }}>
          {eyebrow && <Box sx={{ mb: 1.5 }}>{eyebrow}</Box>}
          {title && (
            <Typography variant="h3" component="h1" sx={{ fontSize: { xs: '1.5rem', md: '1.75rem' } }}>
              {title}
            </Typography>
          )}
          {description && (
            <Typography color="text.secondary" sx={{ mt: 1, maxWidth: 680 }}>
              {description}
            </Typography>
          )}
        </Box>
        {actions && (
          <Stack direction="row" gap={2} flexWrap="wrap" sx={{ flexShrink: 0 }}>
            {actions}
          </Stack>
        )}
      </Stack>
    </Box>
  );
}

/** Bordered surface used for every content block. */
export function Panel({
  title,
  subtitle,
  action,
  children,
  sx,
  padded = true,
  id,
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  sx?: SxProps<Theme>;
  padded?: boolean;
  id?: string;
}) {
  return (
    <Box
      component="section"
      id={id}
      sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: '14px', overflow: 'hidden', display: 'flex', flexDirection: 'column', ...(sx as object) }}
    >
      {(title || action) && (
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={3} sx={{ px: 5, pt: 4.5, pb: padded ? 0 : 4 }}>
          <Box sx={{ minWidth: 0 }}>
            {title && (
              <Typography variant="h6" component="h2">
                {title}
              </Typography>
            )}
            {subtitle && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {subtitle}
              </Typography>
            )}
          </Box>
          {action}
        </Stack>
      )}
      <Box sx={{ p: padded ? 5 : 0, pt: title && padded ? 4 : undefined, flex: 1, minHeight: 0 }}>{children}</Box>
    </Box>
  );
}

export function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: m.base, ease: m.ease }}>
      {children}
    </motion.div>
  );
}

export function DetailList({ items, columns = 2 }: { items: { label: string; value: React.ReactNode; mono?: boolean }[]; columns?: 1 | 2 | 3 }) {
  return (
    <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: `repeat(${columns}, minmax(0,1fr))` }, columnGap: 6, rowGap: 4, m: 0 }}>
      {items.map((it) => (
        <Box key={it.label} sx={{ minWidth: 0 }}>
          <Typography component="dt" variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
            {it.label}
          </Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0, fontWeight: 500, overflowWrap: 'anywhere', fontFamily: it.mono ? 'var(--font-mono)' : undefined }}>
            {it.value || '—'}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

export function KeyValue({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Stack direction="row" justifyContent="space-between" gap={4} sx={{ py: 2, borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={550} textAlign="right">
        {children}
      </Typography>
    </Stack>
  );
}
