import { Alert, Box, Button, IconButton, Slider, Stack, Tooltip, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, Check, Crop, ImageUp, RefreshCcw, SwitchCamera, Trash2, X, ZoomIn } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = ['image/jpeg', 'image/png', 'image/webp'];
const OUTPUT = 480;

type Mode = 'idle' | 'camera' | 'crop' | 'done';

interface Props {
  value?: string;
  onChange: (dataUrl: string | null, blob: Blob | null) => void;
  required?: boolean;
  error?: string;
}

function cameraErrorMessage(e: unknown): string {
  const name = (e as DOMException)?.name;
  if (!window.isSecureContext) return 'Camera access needs a secure (HTTPS) connection. Upload a photo instead.';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Camera permission was denied. Allow camera access in your browser’s site settings, or upload a photo instead.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No camera was found on this device. Upload a photo instead.';
    case 'NotReadableError':
    case 'AbortError':
      return 'The camera is in use by another application. Close it and try again, or upload a photo.';
    default:
      return 'The camera could not be started. Upload a photo instead.';
  }
}

async function toBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Could not encode image'))), 'image/jpeg', 0.84));
}

export function PhotoCapture({ value, onChange, required, error }: Props) {
  const [mode, setMode] = useState<Mode>(value ? 'done' : 'idle');
  const [camError, setCamError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [multiCam, setMultiCam] = useState(false);
  const [source, setSource] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [flash, setFlash] = useState(false);
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const supported = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => stop, [stop]);
  useEffect(() => {
    if (value && mode === 'idle') setMode('done');
    if (!value && mode === 'done') setMode('idle');
  }, [value, mode]);

  const start = useCallback(
    async (face: 'user' | 'environment' = facing) => {
      setCamError(null);
      if (!supported) {
        setCamError('This browser does not support camera capture. Upload a photo instead.');
        return;
      }
      stop();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: face, width: { ideal: 960 }, height: { ideal: 960 } }, audio: false });
        streamRef.current = stream;
        setMode('camera');
        requestAnimationFrame(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            void videoRef.current.play().catch(() => undefined);
          }
        });
        const devices = await navigator.mediaDevices.enumerateDevices();
        setMultiCam(devices.filter((d) => d.kind === 'videoinput').length > 1);
      } catch (e) {
        setCamError(cameraErrorMessage(e));
        setMode('idle');
      }
    },
    [facing, stop, supported],
  );

  const capture = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const size = Math.min(v.videoWidth, v.videoHeight);
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    if (facing === 'user') {
      // Mirror to match what the visitor saw in the preview
      ctx.translate(size, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, (v.videoWidth - size) / 2, (v.videoHeight - size) / 2, size, size, 0, 0, size, size);
    setFlash(true);
    setTimeout(() => setFlash(false), 180);
    stop();
    setSource(c.toDataURL('image/jpeg', 0.92));
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setMode('crop');
  };

  const onFile = (f?: File) => {
    setFileError(null);
    if (!f) return;
    if (!ACCEPT.includes(f.type)) return setFileError('Use a JPG, PNG or WebP image.');
    if (f.size > MAX_BYTES) return setFileError('The image is larger than 5 MB.');
    const reader = new FileReader();
    reader.onload = () => {
      setSource(reader.result as string);
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setMode('crop');
    };
    reader.onerror = () => setFileError('The file could not be read.');
    reader.readAsDataURL(f);
  };

  const applyCrop = async () => {
    const img = imgRef.current;
    if (!img) return;
    const box = 256; // viewport px
    const base = Math.max(box / img.naturalWidth, box / img.naturalHeight);
    const scale = base * zoom;
    const sw = box / scale;
    const sx = (img.naturalWidth - sw) / 2 - pan.x / scale;
    const sy = (img.naturalHeight - sw) / 2 - pan.y / scale;
    const c = document.createElement('canvas');
    c.width = OUTPUT;
    c.height = OUTPUT;
    c.getContext('2d')!.drawImage(img, sx, sy, sw, sw, 0, 0, OUTPUT, OUTPUT);
    const blob = await toBlob(c);
    onChange(c.toDataURL('image/jpeg', 0.84), blob);
    setSource(null);
    setMode('done');
  };

  const clampPan = (x: number, y: number) => {
    const img = imgRef.current;
    if (!img) return { x, y };
    const box = 256;
    const base = Math.max(box / img.naturalWidth, box / img.naturalHeight);
    const w = img.naturalWidth * base * zoom;
    const h = img.naturalHeight * base * zoom;
    const mx = Math.max(0, (w - box) / 2);
    const my = Math.max(0, (h - box) / 2);
    return { x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
  };

  const frame = {
    width: 256,
    height: 256,
    borderRadius: '16px',
    overflow: 'hidden',
    position: 'relative' as const,
    bgcolor: '#121513',
    mx: 'auto',
    maxWidth: '100%',
  };

  return (
    <Box>
      <input ref={fileRef} type="file" accept={ACCEPT.join(',')} hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
      <AnimatePresence mode="wait">
        {mode === 'idle' && (
          <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Box
              sx={{ border: '1.5px dashed', borderColor: error ? 'error.main' : 'surface.borderStrong', borderRadius: '16px', p: { xs: 6, sm: 8 }, textAlign: 'center', bgcolor: 'surface.sunken' }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); onFile(e.dataTransfer.files?.[0]); }}
            >
              <Box sx={{ width: 64, height: 64, borderRadius: '50%', mx: 'auto', bgcolor: 'background.paper', border: 1, borderColor: 'divider', display: 'grid', placeItems: 'center', color: 'text.secondary' }}>
                <Camera size={24} strokeWidth={1.6} />
              </Box>
              <Typography variant="h6" sx={{ mt: 4 }}>
                Visitor photograph{required && ' *'}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1, maxWidth: 360, mx: 'auto' }}>
                Use the camera for a live photo, or upload an existing one. Face the camera with good lighting.
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} justifyContent="center" sx={{ mt: 5 }}>
                <Button variant="contained" startIcon={<Camera size={16} />} onClick={() => start()} disabled={!supported}>
                  Use camera
                </Button>
                <Button variant="outlined" startIcon={<ImageUp size={16} />} onClick={() => fileRef.current?.click()}>
                  Upload photo
                </Button>
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 3 }}>
                JPG, PNG or WebP · up to 5 MB · or drop a file here
              </Typography>
            </Box>
          </motion.div>
        )}

        {mode === 'camera' && (
          <motion.div key="camera" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
            <Stack alignItems="center" gap={4}>
              <Box sx={{ ...frame, width: 288, height: 288 }}>
                <Box component="video" ref={videoRef} playsInline muted autoPlay sx={{ width: '100%', height: '100%', objectFit: 'cover', transform: facing === 'user' ? 'scaleX(-1)' : undefined }} />
                {/* Face guide */}
                <Box sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'radial-gradient(ellipse 34% 42% at 50% 46%, transparent 98%, rgba(0,0,0,.45) 100%)' }} />
                <Box sx={{ position: 'absolute', left: '16%', right: '16%', top: '4%', bottom: '12%', border: '2px dashed rgba(200,243,107,.75)', borderRadius: '50%', pointerEvents: 'none' }} />
                <AnimatePresence>{flash && <motion.div initial={{ opacity: 0.9 }} animate={{ opacity: 0 }} exit={{ opacity: 0 }} style={{ position: 'absolute', inset: 0, background: '#fff' }} />}</AnimatePresence>
              </Box>
              <Typography variant="caption" color="text.secondary">Centre the face inside the guide</Typography>
              <Stack direction="row" gap={2} alignItems="center">
                <Tooltip title="Cancel">
                  <IconButton aria-label="Cancel camera" onClick={() => { stop(); setMode(value ? 'done' : 'idle'); }} sx={{ border: 1, borderColor: 'divider' }}>
                    <X size={18} />
                  </IconButton>
                </Tooltip>
                <Box
                  component="button"
                  aria-label="Capture photo"
                  onClick={capture}
                  sx={{ all: 'unset', cursor: 'pointer', width: 64, height: 64, borderRadius: '50%', border: '4px solid', borderColor: 'primary.main', display: 'grid', placeItems: 'center', '&:focus-visible': { outline: 3, outlineColor: 'brand.lime', outlineStyle: 'solid' } }}
                >
                  <Box sx={{ width: 48, height: 48, borderRadius: '50%', bgcolor: 'primary.main', transition: 'transform .12s', '&:active': { transform: 'scale(.9)' } }} />
                </Box>
                <Tooltip title={multiCam ? 'Switch camera' : 'Only one camera available'}>
                  <span>
                    <IconButton
                      aria-label="Switch camera"
                      disabled={!multiCam}
                      onClick={() => {
                        const next = facing === 'user' ? 'environment' : 'user';
                        setFacing(next);
                        void start(next);
                      }}
                      sx={{ border: 1, borderColor: 'divider' }}
                    >
                      <SwitchCamera size={18} />
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
            </Stack>
          </motion.div>
        )}

        {mode === 'crop' && source && (
          <motion.div key="crop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Stack alignItems="center" gap={4}>
              <Box
                sx={{ ...frame, cursor: drag.current ? 'grabbing' : 'grab', touchAction: 'none' }}
                onPointerDown={(e) => {
                  (e.target as HTMLElement).setPointerCapture(e.pointerId);
                  drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
                }}
                onPointerMove={(e) => {
                  if (!drag.current) return;
                  setPan(clampPan(drag.current.px + e.clientX - drag.current.x, drag.current.py + e.clientY - drag.current.y));
                }}
                onPointerUp={() => (drag.current = null)}
                aria-label="Drag to position the photo"
              >
                <Box
                  component="img"
                  ref={imgRef}
                  src={source}
                  alt="Photo to crop"
                  draggable={false}
                  onLoad={(e) => {
                    const im = e.currentTarget;
                    const base = Math.max(256 / im.naturalWidth, 256 / im.naturalHeight);
                    setDims({ w: im.naturalWidth * base, h: im.naturalHeight * base });
                    setPan({ x: 0, y: 0 });
                  }}
                  sx={{ position: 'absolute', left: '50%', top: '50%', width: dims.w || '100%', height: dims.h || '100%', maxWidth: 'none', userSelect: 'none', transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px)) scale(${zoom})`, transformOrigin: 'center' }}
                />
                <Box sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', boxShadow: 'inset 0 0 0 2px rgba(200,243,107,.8)', borderRadius: '16px' }} />
              </Box>
              <Stack direction="row" alignItems="center" gap={3} sx={{ width: 256 }}>
                <ZoomIn size={16} />
                <Slider size="small" min={1} max={3} step={0.01} value={zoom} onChange={(_, v) => { setZoom(v as number); setPan((p) => clampPan(p.x, p.y)); }} aria-label="Zoom" />
              </Stack>
              <Stack direction="row" gap={2}>
                <Button variant="outlined" startIcon={<RefreshCcw size={15} />} onClick={() => { setSource(null); setMode('idle'); }}>
                  Retake
                </Button>
                <Button variant="contained" startIcon={<Crop size={15} />} onClick={applyCrop}>
                  Use photo
                </Button>
              </Stack>
            </Stack>
          </motion.div>
        )}

        {mode === 'done' && value && (
          <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
            <Stack direction="row" alignItems="center" gap={5} flexWrap="wrap" justifyContent="center">
              <Box sx={{ position: 'relative', flexShrink: 0 }}>
                <Box component="img" src={value} alt="Visitor photo preview" sx={{ width: 148, height: 148, borderRadius: '16px', objectFit: 'cover', border: 1, borderColor: 'divider', display: 'block' }} />
                <Box sx={{ position: 'absolute', right: -6, bottom: -6, width: 26, height: 26, borderRadius: '50%', bgcolor: 'primary.main', color: '#fff', display: 'grid', placeItems: 'center', border: '3px solid', borderColor: 'background.paper' }}>
                  <Check size={13} strokeWidth={3} />
                </Box>
              </Box>
              <Box sx={{ flex: '1 1 200px', minWidth: 0, textAlign: { xs: 'center', sm: 'left' } }}>
                <Typography variant="h6">Photo added</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  It appears on the pass, at the desk and in the visitor profile.
                </Typography>
                <Stack direction="row" gap={2} sx={{ mt: 3 }} flexWrap="wrap" justifyContent={{ xs: 'center', sm: 'flex-start' }}>
                  <Button size="small" variant="outlined" startIcon={<Camera size={14} />} onClick={() => start()} disabled={!supported}>
                    Retake
                  </Button>
                  <Button size="small" variant="outlined" startIcon={<ImageUp size={14} />} onClick={() => fileRef.current?.click()}>
                    Replace
                  </Button>
                  <Button size="small" color="error" startIcon={<Trash2 size={14} />} onClick={() => onChange(null, null)}>
                    Remove
                  </Button>
                </Stack>
              </Box>
            </Stack>
          </motion.div>
        )}
      </AnimatePresence>
      {(camError || fileError || error) && (
        <Alert severity={camError ? 'warning' : 'error'} sx={{ mt: 4 }} action={camError ? <Button size="small" onClick={() => fileRef.current?.click()}>Upload</Button> : undefined}>
          {camError ?? fileError ?? error}
        </Alert>
      )}
    </Box>
  );
}
