import { Box, Button, Stack, Typography } from '@mui/material';
import { Compass, Construction, ShieldOff, WifiOff, type LucideIcon } from 'lucide-react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Logo } from '@/components/common/Logo';
import { useAppSelector } from '@/app/store';
import { homePath } from '@/app/config/navigation';
import { font } from '@/theme/tokens';

function Utility({ code, icon: Icon, title, body, actions }: { code: string; icon: LucideIcon; title: string; body: string; actions: React.ReactNode }) {
  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default', p: { xs: 5, md: 10 } }}>
      <Logo size={26} />
      <Stack sx={{ flex: 1, justifyContent: 'center', maxWidth: 520 }}>
        <Stack direction="row" alignItems="center" gap={3}>
          <Box sx={{ width: 44, height: 44, borderRadius: '12px', border: 1, borderColor: 'divider', bgcolor: 'background.paper', display: 'grid', placeItems: 'center', color: 'text.secondary' }}><Icon size={20} /></Box>
          <Typography sx={{ fontFamily: font.mono, color: 'text.secondary', fontSize: 14 }}>{code}</Typography>
        </Stack>
        <Typography variant="h2" sx={{ mt: 6, fontSize: { xs: 30, md: 40 } }}>{title}</Typography>
        <Typography color="text.secondary" sx={{ mt: 3, fontSize: 16 }}>{body}</Typography>
        <Stack direction="row" gap={2} sx={{ mt: 8 }}>{actions}</Stack>
      </Stack>
    </Box>
  );
}

function useHome() {
  const role = useAppSelector((s) => s.session.user?.baseRole);
  return role ? homePath(role) : '/login';
}

export function ForbiddenPage() {
  const home = useHome();
  const navigate = useNavigate();
  return <Utility code="403 · Access denied" icon={ShieldOff} title="You don't have access to this page" body="Your role doesn't include permission for this area. If you think this is a mistake, ask your administrator to update your role." actions={<><Button variant="contained" component={RouterLink} to={home}>Go to dashboard</Button><Button variant="outlined" onClick={() => navigate(-1)}>Go back</Button></>} />;
}

export function NotFoundPage() {
  const home = useHome();
  return <Utility code="404 · Not found" icon={Compass} title="This page doesn't exist" body="The link may be broken or the page may have moved." actions={<Button variant="contained" component={RouterLink} to={home}>Go to dashboard</Button>} />;
}

export function OfflinePage() {
  return <Utility code="Offline" icon={WifiOff} title="You're offline" body="GateFlow needs a connection to check visitors in or out, so nothing is recorded twice. Cached pages stay available — reconnect to continue." actions={<Button variant="contained" onClick={() => window.location.reload()}>Try again</Button>} />;
}

export function MaintenancePage() {
  return <Utility code="Scheduled maintenance" icon={Construction} title="We'll be back shortly" body="GateFlow is being upgraded. Reception can continue with the paper fallback register; entries can be added afterwards." actions={<Button variant="outlined" onClick={() => window.location.reload()}>Check again</Button>} />;
}
