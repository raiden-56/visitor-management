/**
 * GateFlow design tokens. Every colour, radius, spacing step and motion value
 * used by the app is defined here so branding can be swapped in one place.
 */

export const palette = {
  graphite: '#202622',
  forest: '#246B45',
  deepGreen: '#174C34',
  ivory: '#F7F7F3',
  white: '#FFFFFF',
  slate: '#647067',
  softGray: '#E7EAE6',
  lime: '#C8F36B',
  amber: '#F0B45A',
  // Ticket paper
  cream: '#FBF8EF',
  creamEdge: '#EFE9D8',
} as const;

export const status = {
  success: { fg: '#1F6B42', bg: '#E5F2E9', dot: '#2E8B57' },
  warning: { fg: '#8A5A12', bg: '#FCF1DE', dot: '#F0B45A' },
  error: { fg: '#9B2C2C', bg: '#FBE7E5', dot: '#C94A43' },
  info: { fg: '#2F6566', bg: '#E3EFEE', dot: '#4C8C8C' },
  neutral: { fg: '#4F5852', bg: '#EEF0EC', dot: '#8A948D' },
  active: { fg: '#20330B', bg: '#E9F9C9', dot: '#7DB52A' },
} as const;

export const statusDark = {
  success: { fg: '#8FD3A9', bg: 'rgba(46,139,87,.16)', dot: '#4CB37A' },
  warning: { fg: '#F3C77E', bg: 'rgba(240,180,90,.14)', dot: '#F0B45A' },
  error: { fg: '#F0A19B', bg: 'rgba(201,74,67,.16)', dot: '#E0675F' },
  info: { fg: '#93C9C8', bg: 'rgba(76,140,140,.18)', dot: '#6FB0AF' },
  neutral: { fg: '#B7BFB9', bg: 'rgba(138,148,141,.14)', dot: '#8A948D' },
  active: { fg: '#D7F59A', bg: 'rgba(200,243,107,.13)', dot: '#C8F36B' },
} as const;

export type StatusTone = keyof typeof status;

export const surfaces = {
  light: {
    bg: palette.ivory,
    paper: palette.white,
    sunken: '#F1F2EE',
    border: palette.softGray,
    borderStrong: '#D5DAD4',
    text: palette.graphite,
    textMuted: palette.slate,
    textFaint: '#8E978F',
    sidebar: palette.graphite,
    sidebarPlatform: '#10301F',
    sidebarText: '#C9CFCA',
  },
  dark: {
    bg: '#121513',
    paper: '#191D1A',
    sunken: '#151916',
    border: '#272D29',
    borderStrong: '#343C36',
    text: '#ECEFEA',
    textMuted: '#9AA49D',
    textFaint: '#6D766F',
    sidebar: '#0E110F',
    sidebarPlatform: '#0B1F14',
    sidebarText: '#AEB6B0',
  },
} as const;

export const radius = { sm: 8, input: 10, card: 14, panel: 18, modal: 20, pill: 999 } as const;

/** 4 · 8 · 12 · 16 · 24 · 32 · 40 · 48 · 64 */
export const space = [0, 4, 8, 12, 16, 24, 32, 40, 48, 64] as const;

export const font = {
  sans: '"Inter Variable", Inter, system-ui, -apple-system, "Segoe UI", sans-serif',
  mono: '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
} as const;

export const motion = {
  fast: 0.15,
  base: 0.24,
  slow: 0.42,
  ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
  easeIn: [0.4, 0, 1, 1] as [number, number, number, number],
} as const;

export const shadow = {
  xs: '0 1px 2px rgba(32,38,34,.05)',
  sm: '0 1px 2px rgba(32,38,34,.04), 0 2px 8px rgba(32,38,34,.05)',
  md: '0 4px 16px rgba(32,38,34,.08), 0 1px 3px rgba(32,38,34,.05)',
  lg: '0 18px 48px rgba(23,40,30,.16), 0 4px 12px rgba(23,40,30,.08)',
  ticket: '0 24px 60px -12px rgba(16,38,26,.35), 0 6px 18px rgba(16,38,26,.12)',
} as const;

/** Chart palette — ordered for categorical series; validated against both surfaces. */
export const chart = ['#246B45', '#C9A227', '#4C8C8C', '#9C5B3B', '#7DB52A', '#6B6F9E', '#B5546B', '#8A948D'];
