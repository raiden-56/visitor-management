import { CssBaseline, GlobalStyles, ThemeProvider, useMediaQuery } from '@mui/material';
import { MotionConfig } from 'framer-motion';
import { useMemo } from 'react';
import { Provider } from 'react-redux';
import { store, useAppSelector } from '@/app/store';
import { buildTheme } from '@/theme/theme';
import { font } from '@/theme/tokens';
import { configureHttp } from '@/services/api/http';
import { sessionActions } from '@/app/store/sessionSlice';
import { ws } from '@/app/store/workspaceSlice';
import { BASE_PATH } from '@/utils/url';

configureHttp({
  getToken: () => store.getState().session.accessToken,
  isDemo: () => store.getState().session.mode === 'demo',
  onToken: (t) => store.dispatch(sessionActions.tokenRefreshed(t)),
  onSessionExpired: () => {
    store.dispatch(ws.clear());
    store.dispatch(sessionActions.signedOut());
    if (!location.pathname.startsWith(`${BASE_PATH}/login`)) location.assign(`${BASE_PATH}/login?expired=1`);
  },
});

const globalCss = (
  <GlobalStyles
    styles={{
      ':root': { '--font-mono': font.mono },
      'html, body, #root': { minHeight: '100%' },
      '.skip-link': { position: 'absolute', left: 8, top: -48, zIndex: 3000, background: '#202622', color: '#fff', padding: '8px 12px', borderRadius: 8, textDecoration: 'none', fontSize: 14 },
      '.skip-link:focus': { top: 8 },
      '.gf-print-only': { display: 'none' },
      '@media print': {
        '@page': { margin: '12mm' },
        'body > #root, .no-print': { display: 'none !important' },
        '.gf-print-only': { display: 'flex !important', justifyContent: 'center', paddingTop: 8 },
        '*': { WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' },
      },
    }}
  />
);

function Themed({ children }: { children: React.ReactNode }) {
  const pref = useAppSelector((s) => s.ui.colorMode);
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  const mode = pref === 'system' ? (systemDark ? 'dark' : 'light') : pref;
  const theme = useMemo(() => buildTheme(mode), [mode]);
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {globalCss}
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </ThemeProvider>
  );
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store}>
      <Themed>{children}</Themed>
    </Provider>
  );
}
