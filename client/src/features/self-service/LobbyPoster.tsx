import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { Copy, MonitorSmartphone, Printer, QrCode, Tablet } from 'lucide-react';
import { useAppDispatch } from '@/app/store';
import { useIsDemo } from '@/hooks';
import { signOut } from '@/services/actions';
import { kioskPath, setKioskDevice } from './kioskDevice';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useAppSelector } from '@/app/store';
import { useToast } from '@/hooks';

import { font, palette } from '@/theme/tokens';
import { appUrl } from '@/utils/url';

export const selfServiceUrl = (orgCode: string, facilityCode: string) => appUrl(`/visit/${orgCode}/${facilityCode}`);

function Poster({ url, org, facility }: { url: string; org: string; facility: string }) {
  return (
    <Box sx={{ width: 420, bgcolor: palette.cream, color: palette.graphite, borderRadius: '18px', overflow: 'hidden', border: `1px solid ${palette.creamEdge}` }}>
      <Box sx={{ bgcolor: palette.deepGreen, color: '#F7F7F3', px: 6, py: 5 }}>
        <Typography sx={{ fontFamily: font.mono, fontSize: 12, color: palette.lime, letterSpacing: '.1em', textTransform: 'uppercase' }}>Visitors</Typography>
        <Typography sx={{ fontSize: 30, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1.1, mt: 1, color: '#fff' }}>Scan to register your visit</Typography>
        <Typography sx={{ fontSize: 14, mt: 1.5, color: 'rgba(255,255,255,.75)' }}>{org} · {facility}</Typography>
      </Box>
      <Stack alignItems="center" sx={{ p: 6 }}>
        <Box sx={{ p: 3, bgcolor: '#fff', borderRadius: '12px', lineHeight: 0 }}>
          <QRCodeSVG value={url} size={240} level="M" fgColor={palette.graphite} />
        </Box>
        <Stack component="ol" gap={1.5} sx={{ mt: 5, pl: 4, fontSize: 14, alignSelf: 'stretch' }}>
          <li>Point your phone camera at the code</li>
          <li>Enter your details and take a quick selfie</li>
          <li>Wait at reception while your host approves</li>
        </Stack>
        <Typography sx={{ fontFamily: font.mono, fontSize: 10.5, color: '#7C847E', mt: 4, wordBreak: 'break-all', textAlign: 'center' }}>{url}</Typography>
      </Stack>
    </Box>
  );
}

/** Lobby QR poster (printable) and kiosk launcher for the current facility. */
export function LobbyPosterDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const user = useAppSelector((s) => s.session.user);
  const org = useAppSelector((s) => s.workspace.organizations.find((o) => o.id === s.session.user?.organizationId));
  const facilities = useAppSelector((s) => s.workspace.facilities.filter((f) => f.organizationId === s.session.user?.organizationId && f.status === 'ACTIVE'));
  const [facId, setFacId] = useState(user?.facilityId ?? '');
  const [printing, setPrinting] = useState(false);
  const [setup, setSetup] = useState(false);
  const demo = useIsDemo();
  const dispatch = useAppDispatch();
  const toast = useToast();
  const navigate = useNavigate();
  const facility = facilities.find((f) => f.id === facId) ?? facilities[0];

  useEffect(() => {
    if (!printing) return;
    const t = setTimeout(() => {
      window.print();
      setPrinting(false);
    }, 60);
    return () => clearTimeout(t);
  }, [printing]);

  if (!org || !facility) return null;
  const url = selfServiceUrl(org.code, facility.code);

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 2 }}><QrCode size={18} /> Visitor self-registration</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            Walk-in visitors scan this code (or use a lobby tablet in kiosk mode) to register themselves. Their visit always waits for host approval before the pass becomes valid.
          </Typography>
          {facilities.length > 1 && (
            <TextField select label="Facility" value={facility.id} onChange={(e) => setFacId(e.target.value)} sx={{ mt: 4 }}>
              {facilities.map((f) => <MenuItem key={f.id} value={f.id}>{f.name}</MenuItem>)}
            </TextField>
          )}
          <Stack alignItems="center" sx={{ mt: 5, transform: { xs: 'scale(.78)', sm: 'none' }, transformOrigin: 'top center' }}>
            <Poster url={url} org={org.name} facility={facility.name} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 6, pb: 5, flexWrap: 'wrap', gap: 1 }}>
          <Button startIcon={<Copy size={15} />} onClick={() => navigator.clipboard?.writeText(url).then(() => toast('Registration link copied', 'info'))}>Copy link</Button>
          <Box sx={{ flex: 1 }} />
          <Button variant="outlined" startIcon={<MonitorSmartphone size={15} />} onClick={() => { onClose(); navigate(`/visit/${org.code}/${facility.code}?kiosk=1`); }}>Open kiosk mode</Button>
          <Button variant="outlined" startIcon={<Tablet size={15} />} onClick={() => setSetup(true)}>Set up this device as entrance kiosk</Button>
          <Button variant="contained" startIcon={<Printer size={15} />} onClick={() => setPrinting(true)}>Print poster</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={setup} onClose={() => setSetup(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Set up entrance kiosk</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" component="div">
            This tablet will open straight to the <b>{facility.name}</b> sign-in screen, replacing the paper visitor book.
            <Box component="ul" sx={{ pl: 4, mt: 2, mb: 0 }}>
              <li>Visitors register, check in with a pass and sign out on their own.</li>
              <li>{demo ? 'In the demo your session stays active so the sample data keeps working.' : 'You will be signed out of this device so visitors can never reach the staff app.'}</li>
              <li>The screen stays awake while the kiosk is open.</li>
              <li>Tip: install GateFlow to the home screen and turn on Guided Access (iPad) or Screen pinning (Android) to lock the tablet to this app.</li>
            </Box>
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 6, pb: 5 }}>
          <Button onClick={() => setSetup(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={async () => {
              setKioskDevice({ orgCode: org.code, facilityCode: facility.code, facilityName: facility.name });
              setSetup(false);
              onClose();
              if (!demo) await dispatch(signOut());
              navigate(kioskPath({ orgCode: org.code, facilityCode: facility.code }), { replace: true });
              void document.documentElement.requestFullscreen?.().catch(() => undefined);
            }}
          >
            Start kiosk
          </Button>
        </DialogActions>
      </Dialog>
      {printing && createPortal(<Box className="gf-print-only"><Poster url={url} org={org.name} facility={facility.name} /></Box>, document.body)}
    </>
  );
}
