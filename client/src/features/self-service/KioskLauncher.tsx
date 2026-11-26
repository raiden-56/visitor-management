import { Box, Button, Stack, Typography } from '@mui/material';
import { MonitorSmartphone } from 'lucide-react';
import { Link as RouterLink, Navigate } from 'react-router-dom';
import { Logo } from '@/components/common/Logo';
import { getKioskDevice, kioskPath } from './kioskDevice';

/** `/kiosk` — the entrance tablet's start page. Opens the configured facility's kiosk. */
export default function KioskLauncher() {
  const device = getKioskDevice();
  if (device) return <Navigate to={kioskPath(device)} replace />;
  return (
    <Box sx={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', p: 6, bgcolor: 'background.default' }}>
      <Stack alignItems="center" textAlign="center" sx={{ maxWidth: 460 }}>
        <Logo size={28} />
        <Box sx={{ mt: 10, width: 56, height: 56, borderRadius: '14px', bgcolor: 'surface.sunken', border: 1, borderColor: 'divider', display: 'grid', placeItems: 'center' }}>
          <MonitorSmartphone size={24} />
        </Box>
        <Typography variant="h4" sx={{ mt: 5 }}>This device isn't set up as a kiosk yet</Typography>
        <Typography color="text.secondary" sx={{ mt: 2 }}>
          An admin signs in on this tablet, opens <b>Reception Desk → Self-registration QR</b> and chooses <b>Set up this device as entrance kiosk</b>.
        </Typography>
        <Button component={RouterLink} to="/login" variant="contained" sx={{ mt: 6 }}>Staff sign-in</Button>
      </Stack>
    </Box>
  );
}
