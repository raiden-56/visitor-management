import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ColorMode } from '@/theme/theme';

export interface Toast {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info' | 'warning';
  action?: { label: string; to: string };
}

interface UiState {
  colorMode: ColorMode | 'system';
  sidebarCollapsed: boolean;
  notificationsOpen: boolean;
  toasts: Toast[];
}

const read = <T,>(key: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
};

const slice = createSlice({
  name: 'ui',
  initialState: {
    colorMode: read<UiState['colorMode']>('gateflow.colorMode', 'light'),
    sidebarCollapsed: read('gateflow.sidebarCollapsed', false),
    notificationsOpen: false,
    toasts: [],
  } as UiState,
  reducers: {
    setColorMode(s, a: PayloadAction<UiState['colorMode']>) {
      s.colorMode = a.payload;
    },
    toggleSidebar(s) {
      s.sidebarCollapsed = !s.sidebarCollapsed;
    },
    setNotificationsOpen(s, a: PayloadAction<boolean>) {
      s.notificationsOpen = a.payload;
    },
    pushToast(s, a: PayloadAction<Toast>) {
      s.toasts.push(a.payload);
      if (s.toasts.length > 4) s.toasts.shift();
    },
    dismissToast(s, a: PayloadAction<string>) {
      s.toasts = s.toasts.filter((t) => t.id !== a.payload);
    },
  },
});

export const uiActions = slice.actions;
export default slice.reducer;
