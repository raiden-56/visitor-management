import { Box, Typography } from '@mui/material';

/** GateFlow mark: an open gate (frame + lime pivot) — also used for app icons. */
export function LogoMark({ size = 28, inverted = false }: { size?: number; inverted?: boolean }) {
  return (
    <Box component="svg" viewBox="0 0 64 64" sx={{ width: size, height: size, flexShrink: 0, display: 'block' }} aria-hidden>
      <rect width="64" height="64" rx="15" fill={inverted ? '#C8F36B' : '#174C34'} />
      <path d="M20 17h24v30H20z" stroke={inverted ? '#174C34' : '#F7F7F3'} strokeWidth="4" strokeLinejoin="round" fill="none" />
      <path d="M32 17v30" stroke={inverted ? '#174C34' : '#C8F36B'} strokeWidth="4" />
      <circle cx="37.5" cy="32" r="2.6" fill={inverted ? '#174C34' : '#C8F36B'} />
    </Box>
  );
}

export function Logo({ size = 28, color, subtitle }: { size?: number; color?: string; subtitle?: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
      <LogoMark size={size} />
      <Box sx={{ lineHeight: 1 }}>
        <Typography component="span" sx={{ fontWeight: 700, fontSize: size * 0.62, letterSpacing: '-0.02em', color: color ?? 'text.primary', display: 'block' }}>
          GateFlow
        </Typography>
        {subtitle && (
          <Typography component="span" sx={{ fontSize: 11, color: color ? `${color}99` : 'text.secondary', display: 'block', mt: 0.5, fontWeight: 500 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
    </Box>
  );
}
