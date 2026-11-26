import { Alert, Box, Button, Dialog, DialogContent, DialogTitle, IconButton, Stack, TextField, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { Keyboard, ScanLine, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { palette } from '@/theme/tokens';

interface BarcodeDetectorLike {
  detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]>;
}

/**
 * Camera QR scanner. Uses the native BarcodeDetector where available and
 * falls back to jsQR (lazy-loaded). Manual entry is always offered.
 */
export function QrScanner({ open, onClose, onResult }: { open: boolean; onClose: () => void; onResult: (text: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    setError(null);
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Camera scanning is not supported in this browser. Enter the pass code manually.');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      } catch (e) {
        const n = (e as DOMException).name;
        setError(n === 'NotAllowedError' ? 'Camera permission denied. Allow camera access or enter the code manually.' : n === 'NotFoundError' ? 'No camera found. Enter the pass code manually.' : 'Could not start the camera. Enter the pass code manually.');
        return;
      }
      if (stopped) return stream.getTracks().forEach((t) => t.stop());
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play().catch(() => undefined);
      setActive(true);

      const Native = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => BarcodeDetectorLike }).BarcodeDetector;
      const detector = Native ? new Native({ formats: ['qr_code'] }) : null;
      const jsQR = detector ? null : (await import('jsqr')).default;
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

      const tick = async () => {
        if (stopped) return;
        if (video.readyState >= 2) {
          try {
            if (detector) {
              const codes = await detector.detect(video);
              if (codes[0]?.rawValue) return finish(codes[0].rawValue);
            } else if (jsQR) {
              const w = (canvas.width = Math.min(640, video.videoWidth));
              const h = (canvas.height = Math.round((video.videoHeight / video.videoWidth) * w));
              ctx.drawImage(video, 0, 0, w, h);
              const code = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
              if (code?.data) return finish(code.data);
            }
          } catch {
            /* keep scanning */
          }
        }
        raf = requestAnimationFrame(() => void tick());
      };
      const finish = (text: string) => {
        stopped = true;
        navigator.vibrate?.(60);
        onResult(text);
      };
      void tick();
    })();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      setActive(false);
    };
  }, [open, onResult]);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center' }}>
        <Box sx={{ flex: 1 }}>Scan visitor pass</Box>
        <IconButton aria-label="Close scanner" onClick={onClose}><X size={18} /></IconButton>
      </DialogTitle>
      <DialogContent>
        <Box sx={{ position: 'relative', aspectRatio: '1', borderRadius: '16px', overflow: 'hidden', bgcolor: '#0B0E0C' }}>
          <Box component="video" ref={videoRef} playsInline muted sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          <Box sx={{ position: 'absolute', inset: '14%', border: `2px solid ${palette.lime}`, borderRadius: '14px', boxShadow: '0 0 0 999px rgba(0,0,0,.35)' }} />
          {active && (
            <motion.div animate={{ top: ['16%', '82%', '16%'] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} style={{ position: 'absolute', left: '16%', right: '16%', height: 2, background: palette.lime, boxShadow: `0 0 12px ${palette.lime}` }} />
          )}
          {!active && !error && (
            <Stack sx={{ position: 'absolute', inset: 0 }} alignItems="center" justifyContent="center" color="#9AA49D"><ScanLine size={28} /><Typography variant="caption" sx={{ mt: 2 }}>Starting camera…</Typography></Stack>
          )}
        </Box>
        {error && <Alert severity="warning" sx={{ mt: 4 }}>{error}</Alert>}
        <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 5, mb: 2 }}>
          <Keyboard size={13} /> Or enter the pass number / code
        </Typography>
        <Stack direction="row" gap={2} component="form" onSubmit={(e) => { e.preventDefault(); if (manual.trim()) onResult(manual.trim()); }}>
          <TextField placeholder="GF-04821 or pass link" value={manual} onChange={(e) => setManual(e.target.value)} inputProps={{ 'aria-label': 'Pass code' }} />
          <Button type="submit" variant="contained" disabled={!manual.trim()}>Look up</Button>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
