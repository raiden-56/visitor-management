import { useCallback, useEffect, useState } from 'react';

/**
 * Entrance-kiosk device configuration. Stored on the tablet itself (not in an account),
 * so the installed app opens straight to the kiosk for this facility after a restart.
 */
const KEY = 'gateflow.kioskDevice';

export interface KioskDevice {
  orgCode: string;
  facilityCode: string;
  facilityName: string;
}

export function getKioskDevice(): KioskDevice | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
}

export function setKioskDevice(d: KioskDevice | null) {
  try {
    if (d) localStorage.setItem(KEY, JSON.stringify(d));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
}

export const kioskPath = (d: Pick<KioskDevice, 'orgCode' | 'facilityCode'>) => `/visit/${d.orgCode}/${d.facilityCode}?kiosk=1`;

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

/** Keeps the tablet screen awake and offers full-screen for an unattended entrance device. */
export function useKioskDevice(active: boolean) {
  const [fullscreen, setFullscreen] = useState(() => typeof document !== 'undefined' && !!document.fullscreenElement);

  useEffect(() => {
    if (!active) return;
    let lock: WakeLockSentinelLike | null = null;
    const request = async () => {
      try {
        const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLockSentinelLike> } }).wakeLock;
        lock = (await wl?.request('screen')) ?? null;
      } catch {
        /* not supported or denied — the device's own sleep settings apply */
      }
    };
    void request();
    // The wake lock is released when the tab is hidden; re-acquire when visible again
    const onVis = () => document.visibilityState === 'visible' && void request();
    const onFs = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('visibilitychange', onVis);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      void lock?.release().catch(() => undefined);
      document.removeEventListener('visibilitychange', onVis);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, [active]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    } catch {
      /* not allowed on this browser */
    }
  }, []);

  return { fullscreen, toggleFullscreen, canFullscreen: typeof document !== 'undefined' && !!document.documentElement.requestFullscreen };
}
