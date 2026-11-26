import { Box } from '@mui/material';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useReducedMotion } from '@/hooks';

const Scene = lazy(() => import('./SecurityEmblemScene'));

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Static fallback — also what renders while three.js loads. */
export function EmblemFallback() {
  return (
    <Box component="svg" viewBox="0 0 200 200" sx={{ width: '62%', maxWidth: 260, opacity: 0.95 }} aria-hidden>
      <ellipse cx="100" cy="100" rx="92" ry="34" fill="none" stroke="#C8F36B" strokeOpacity=".55" strokeWidth="1.2" transform="rotate(-18 100 100)" />
      <rect x="58" y="44" width="84" height="112" rx="14" fill="#246B45" />
      <rect x="72" y="58" width="56" height="84" rx="6" fill="#123D29" />
      <rect x="97.5" y="58" width="5" height="84" fill="#C8F36B" />
      <circle cx="114" cy="100" r="3.6" fill="#C8F36B" />
    </Box>
  );
}

export function LazyEmblem() {
  const reduced = useReducedMotion();
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    // Defer 3D until the page is interactive and only on capable, wide screens.
    const ok = hasWebGL() && window.matchMedia('(min-width: 900px)').matches && (navigator.hardwareConcurrency ?? 4) >= 4;
    if (!ok) return;
    const idle = typeof window.requestIdleCallback === 'function';
    const id = idle ? window.requestIdleCallback(() => setEnabled(true)) : globalThis.setTimeout(() => setEnabled(true), 300);
    return () => {
      if (idle) window.cancelIdleCallback(id as number);
      else clearTimeout(id as unknown as number);
    };
  }, []);
  return (
    <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
      {enabled ? (
        <Suspense fallback={<EmblemFallback />}>
          <Scene animate={!reduced} />
        </Suspense>
      ) : (
        <EmblemFallback />
      )}
    </Box>
  );
}
