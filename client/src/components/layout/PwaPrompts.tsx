import { Box, Button, IconButton, Stack, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, RefreshCw, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LogoMark } from '@/components/common/Logo';
import { onPwaUpdate, applyPwaUpdate } from '@/app/pwa';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Install banner + "new version available" prompt. */
export function PwaPrompts() {
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem('gateflow.installDismissed') === '1';
    } catch {
      return false;
    }
  });
  const [update, setUpdate] = useState(false);

  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', h);
    const off = onPwaUpdate(() => setUpdate(true));
    return () => {
      window.removeEventListener('beforeinstallprompt', h);
      off();
    };
  }, []);

  const showInstall = !!installEvt && !dismissed && !update;

  return (
    <Box sx={{ position: 'fixed', left: { xs: 12, md: 'auto' }, right: { xs: 12, md: 24 }, bottom: { xs: 76, md: 24 }, zIndex: 1900, maxWidth: { md: 380 } }} className="no-print">
      <AnimatePresence>
        {(showInstall || update) && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} transition={{ duration: 0.25 }}>
            <Stack direction="row" gap={3} alignItems="center" sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: '14px', p: 3.5, boxShadow: '0 14px 40px rgba(16,38,26,.16)' }} role="status">
              <LogoMark size={36} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2" fontWeight={650}>
                  {update ? 'A new version is available' : 'Install GateFlow'}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {update ? 'Reload to get the latest improvements.' : 'Faster check-ins from your home screen.'}
                </Typography>
              </Box>
              {update ? (
                <Button size="small" variant="contained" startIcon={<RefreshCw size={14} />} onClick={applyPwaUpdate}>
                  Reload
                </Button>
              ) : (
                <>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<Download size={14} />}
                    onClick={async () => {
                      await installEvt!.prompt();
                      await installEvt!.userChoice;
                      setInstallEvt(null);
                    }}
                  >
                    Install
                  </Button>
                  <IconButton
                    size="small"
                    aria-label="Dismiss install banner"
                    onClick={() => {
                      setDismissed(true);
                      try {
                        localStorage.setItem('gateflow.installDismissed', '1');
                      } catch {
                        /* ignore */
                      }
                    }}
                  >
                    <X size={14} />
                  </IconButton>
                </>
              )}
            </Stack>
          </motion.div>
        )}
      </AnimatePresence>
    </Box>
  );
}
