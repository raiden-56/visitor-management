/**
 * Service worker registration with an explicit "update available" handshake:
 * the new worker waits until the user chooses to reload, so an in-progress
 * check-in is never interrupted by a silent update.
 */
type Listener = () => void;
const listeners = new Set<Listener>();
let updateSW: ((reload?: boolean) => Promise<void>) | null = null;
let needRefresh = false;

export function onPwaUpdate(fn: Listener) {
  listeners.add(fn);
  if (needRefresh) fn();
  return () => {
    listeners.delete(fn);
  };
}

export function applyPwaUpdate() {
  void updateSW?.(true);
}

export async function registerPwa() {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  const { registerSW } = await import('virtual:pwa-register');
  updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      needRefresh = true;
      listeners.forEach((l) => l());
    },
    onRegisteredSW(_url, reg) {
      // Check for updates every 30 minutes while the app is open
      if (reg) setInterval(() => void reg.update(), 30 * 60_000);
    },
  });
}
