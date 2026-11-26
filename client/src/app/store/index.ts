import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector, type TypedUseSelectorHook } from 'react-redux';
import workspace from './workspaceSlice';
import session from './sessionSlice';
import ui from './uiSlice';
import { loadDemoSnapshot, persistDemoSnapshot } from '@/features/demo-mode/demoStorage';

export function makeStore() {
  const preloaded = loadDemoSnapshot();
  const store = configureStore({
    reducer: { workspace, session, ui },
    preloadedState: preloaded ?? undefined,
    middleware: (gdm) => gdm({ serializableCheck: false, immutableCheck: { warnAfter: 128 } }),
  });

  // Demo-mode persistence: only demo state is ever written to sessionStorage.
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastWs = store.getState().workspace;
  let lastSession = store.getState().session;
  store.subscribe(() => {
    const s = store.getState();
    if (s.workspace === lastWs && s.session === lastSession) return;
    lastWs = s.workspace;
    lastSession = s.session;
    clearTimeout(timer);
    timer = setTimeout(() => persistDemoSnapshot(store.getState()), 250);
  });

  // UI preferences
  let lastUi = store.getState().ui;
  store.subscribe(() => {
    const u = store.getState().ui;
    if (u === lastUi) return;
    lastUi = u;
    try {
      localStorage.setItem('gateflow.colorMode', JSON.stringify(u.colorMode));
      localStorage.setItem('gateflow.sidebarCollapsed', JSON.stringify(u.sidebarCollapsed));
    } catch {
      /* storage unavailable */
    }
  });
  return store;
}

export const store = makeStore();
export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];

export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
