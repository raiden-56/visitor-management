import { Box, CircularProgress } from '@mui/material';
import { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Toaster } from '@/components/common/Toaster';

export function RootLayout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return (
    <>
      <Suspense
        fallback={
          <Box sx={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}>
            <CircularProgress size={26} />
          </Box>
        }
      >
        <Outlet />
      </Suspense>
      <Toaster />
    </>
  );
}
