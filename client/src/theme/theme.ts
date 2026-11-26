import { alpha, createTheme, type Theme } from '@mui/material/styles';
import { font, palette, radius, shadow, surfaces } from './tokens';

declare module '@mui/material/styles' {
  interface Palette {
    surface: (typeof surfaces)['light'] | (typeof surfaces)['dark'];
    brand: typeof palette;
  }
  interface PaletteOptions {
    surface?: (typeof surfaces)['light'] | (typeof surfaces)['dark'];
    brand?: typeof palette;
  }
}

export type ColorMode = 'light' | 'dark';

export function buildTheme(mode: ColorMode): Theme {
  const s = surfaces[mode];
  const isDark = mode === 'dark';
  const primary = isDark ? '#4FA36F' : palette.forest;

  return createTheme({
    palette: {
      mode,
      primary: { main: primary, dark: palette.deepGreen, light: '#3C8A5E', contrastText: '#FFFFFF' },
      secondary: { main: isDark ? palette.lime : palette.graphite, contrastText: isDark ? palette.graphite : '#fff' },
      success: { main: '#2E8B57' },
      warning: { main: palette.amber, contrastText: palette.graphite },
      error: { main: '#C94A43' },
      info: { main: '#4C8C8C' },
      background: { default: s.bg, paper: s.paper },
      text: { primary: s.text, secondary: s.textMuted, disabled: s.textFaint },
      divider: s.border,
      surface: s,
      brand: palette,
    },
    shape: { borderRadius: radius.sm },
    spacing: 4,
    typography: {
      fontFamily: font.sans,
      fontSize: 14,
      h1: { fontSize: '2.75rem', fontWeight: 650, letterSpacing: '-0.03em', lineHeight: 1.08 },
      h2: { fontSize: '2.25rem', fontWeight: 650, letterSpacing: '-0.025em', lineHeight: 1.12 },
      h3: { fontSize: '1.75rem', fontWeight: 640, letterSpacing: '-0.02em', lineHeight: 1.2 },
      h4: { fontSize: '1.375rem', fontWeight: 620, letterSpacing: '-0.015em', lineHeight: 1.25 },
      h5: { fontSize: '1.0625rem', fontWeight: 620, letterSpacing: '-0.01em' },
      h6: { fontSize: '0.9375rem', fontWeight: 620 },
      subtitle1: { fontSize: '0.9375rem', fontWeight: 550 },
      subtitle2: { fontSize: '0.8125rem', fontWeight: 600 },
      body1: { fontSize: '0.9375rem', lineHeight: 1.55 },
      body2: { fontSize: '0.8125rem', lineHeight: 1.5 },
      caption: { fontSize: '0.75rem', lineHeight: 1.4 },
      overline: { fontSize: '0.6875rem', fontWeight: 600, letterSpacing: '0.04em', textTransform: 'none' },
      button: { textTransform: 'none', fontWeight: 600, letterSpacing: 0 },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          ':root': { colorScheme: mode },
          body: {
            backgroundColor: s.bg,
            fontFeatureSettings: '"cv11", "ss01"',
            WebkitFontSmoothing: 'antialiased',
          },
          '.tabular': { fontVariantNumeric: 'tabular-nums' },
          '.mono': { fontFamily: font.mono },
          '::selection': { background: alpha(palette.lime, 0.6), color: palette.graphite },
          '@media (prefers-reduced-motion: reduce)': {
            '*, *::before, *::after': { animationDuration: '0.01ms !important', transitionDuration: '0.01ms !important' },
          },
        },
      },
      MuiButtonBase: { defaultProps: { disableRipple: true } },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            borderRadius: radius.sm,
            paddingInline: 14,
            minHeight: 36,
            transition: 'background-color .15s, border-color .15s, color .15s, transform .15s',
            '&:active': { transform: 'translateY(1px)' },
            '&.Mui-focusVisible': { outline: `2px solid ${alpha(primary, 0.5)}`, outlineOffset: 2 },
          },
          sizeSmall: { minHeight: 30, paddingInline: 10, fontSize: '0.8125rem' },
          sizeLarge: { minHeight: 44, paddingInline: 20, fontSize: '0.9375rem' },
          containedPrimary: { '&:hover': { backgroundColor: palette.deepGreen } },
          outlined: {
            borderColor: s.borderStrong,
            color: s.text,
            '&:hover': { borderColor: s.textFaint, backgroundColor: s.sunken },
          },
          text: { color: s.text, '&:hover': { backgroundColor: s.sunken } },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            borderRadius: radius.sm,
            color: s.textMuted,
            '&:hover': { backgroundColor: s.sunken, color: s.text },
            '&.Mui-focusVisible': { outline: `2px solid ${alpha(primary, 0.5)}` },
          },
        },
      },
      MuiPaper: {
        defaultProps: { elevation: 0 },
        styleOverrides: { root: { backgroundImage: 'none' }, rounded: { borderRadius: radius.card } },
      },
      MuiCard: {
        styleOverrides: { root: { border: `1px solid ${s.border}`, borderRadius: radius.card, boxShadow: 'none' } },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: radius.input,
            backgroundColor: s.paper,
            '& .MuiOutlinedInput-notchedOutline': { borderColor: s.borderStrong },
            '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: s.textFaint },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: primary, borderWidth: 1.5 },
            '&.Mui-focused': { boxShadow: `0 0 0 3px ${alpha(primary, 0.14)}` },
          },
          input: { paddingBlock: 10 },
          inputSizeSmall: { paddingBlock: 7 },
        },
      },
      MuiInputLabel: { styleOverrides: { root: { fontSize: '0.875rem' } } },
      MuiTextField: { defaultProps: { size: 'small', fullWidth: true } },
      MuiSelect: { defaultProps: { size: 'small' } },
      MuiFormHelperText: { styleOverrides: { root: { marginLeft: 2 } } },
      MuiDialog: {
        styleOverrides: {
          paper: { borderRadius: radius.modal, border: `1px solid ${s.border}`, boxShadow: shadow.lg },
        },
      },
      MuiDialogTitle: { styleOverrides: { root: { fontSize: '1.125rem', fontWeight: 620, paddingBottom: 4 } } },
      MuiDrawer: { styleOverrides: { paper: { borderColor: s.border } } },
      MuiTooltip: {
        defaultProps: { arrow: false, enterDelay: 300 },
        styleOverrides: {
          tooltip: { backgroundColor: isDark ? '#E7EAE6' : palette.graphite, color: isDark ? palette.graphite : '#fff', fontSize: 12, borderRadius: 6, padding: '6px 8px' },
        },
      },
      MuiTabs: {
        styleOverrides: {
          root: { minHeight: 40, borderBottom: `1px solid ${s.border}` },
          indicator: { height: 2, borderRadius: 2, backgroundColor: isDark ? palette.lime : palette.graphite },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            minHeight: 40,
            minWidth: 0,
            paddingInline: 4,
            marginRight: 20,
            fontWeight: 550,
            color: s.textMuted,
            '&.Mui-selected': { color: s.text },
          },
        },
      },
      MuiChip: { styleOverrides: { root: { borderRadius: 6, fontWeight: 550 }, sizeSmall: { height: 24 } } },
      MuiMenu: {
        styleOverrides: { paper: { border: `1px solid ${s.border}`, boxShadow: shadow.md, borderRadius: 12, marginTop: 4 } },
      },
      MuiMenuItem: { styleOverrides: { root: { fontSize: '0.875rem', borderRadius: 6, marginInline: 4, minHeight: 34 } } },
      MuiSwitch: {
        styleOverrides: {
          switchBase: { '&.Mui-checked + .MuiSwitch-track': { backgroundColor: primary, opacity: 1 } },
        },
      },
      MuiLinearProgress: { styleOverrides: { root: { borderRadius: 4, backgroundColor: s.border } } },
      MuiSkeleton: { defaultProps: { animation: 'wave' }, styleOverrides: { root: { backgroundColor: s.sunken } } },
      MuiAlert: { styleOverrides: { root: { borderRadius: radius.input, alignItems: 'center' } } },
      MuiStepIcon: {
        styleOverrides: {
          root: { color: s.borderStrong, '&.Mui-active': { color: primary }, '&.Mui-completed': { color: primary } },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: { borderColor: s.border, fontSize: '0.8125rem', paddingBlock: 10 },
          head: { color: s.textMuted, fontWeight: 600, fontSize: '0.75rem', backgroundColor: s.paper, whiteSpace: 'nowrap' },
        },
      },
      MuiCheckbox: { defaultProps: { size: 'small' } },
    },
  });
}
