/**
 * Demo session persistence. Demo state lives in sessionStorage so it is
 * scoped to the current browser tab and disappears when the tab closes.
 * Nothing here is ever sent to the API.
 */
import type { SessionState } from '@/app/store/sessionSlice';
import type { WorkspaceState } from '@/app/store/workspaceSlice';

const KEY = 'gateflow.demo.v1';

interface Snapshot {
  workspace: WorkspaceState;
  session: SessionState;
}

export function loadDemoSnapshot(): Snapshot | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw) as Snapshot;
    if (snap.session?.mode !== 'demo' || snap.workspace?.source !== 'demo') return null;
    return snap;
  } catch {
    return null;
  }
}

export function persistDemoSnapshot(state: { workspace: WorkspaceState; session: SessionState }) {
  try {
    if (state.session.mode === 'demo' && state.workspace.source === 'demo') {
      sessionStorage.setItem(KEY, JSON.stringify({ workspace: state.workspace, session: state.session }));
    } else {
      sessionStorage.removeItem(KEY);
    }
  } catch {
    // Quota exceeded (e.g. many captured photos) — demo keeps working in memory.
  }
}

export function clearDemoSnapshot() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
