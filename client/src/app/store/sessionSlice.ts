import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { SessionUser } from '@/types';

export type SessionMode = 'demo' | 'live';

export interface SessionState {
  mode: SessionMode | null;
  user: SessionUser | null;
  /** Access token is kept in memory only; the refresh token is an httpOnly cookie. */
  accessToken: string | null;
  status: 'idle' | 'restoring' | 'ready';
  /**
   * Demo only. A guest is not tied to one role: every area is open, and `user` is the
   * sample persona that owns the area being viewed (Admin in /app, Super Admin in /platform).
   */
  guest: boolean;
}

const initialState: SessionState = { mode: null, user: null, accessToken: null, status: 'idle', guest: false };

const slice = createSlice({
  name: 'session',
  initialState,
  reducers: {
    startDemo(s, a: PayloadAction<{ user: SessionUser; guest: boolean }>) {
      s.mode = 'demo';
      s.user = a.payload.user;
      s.guest = a.payload.guest;
      s.accessToken = null;
      s.status = 'ready';
    },
    signedIn(s, a: PayloadAction<{ user: SessionUser; accessToken: string }>) {
      s.mode = 'live';
      s.user = a.payload.user;
      s.guest = false;
      s.accessToken = a.payload.accessToken;
      s.status = 'ready';
    },
    tokenRefreshed(s, a: PayloadAction<string>) {
      s.accessToken = a.payload;
    },
    setStatus(s, a: PayloadAction<SessionState['status']>) {
      s.status = a.payload;
    },
    signedOut() {
      return { ...initialState, status: 'ready' as const };
    },
  },
});

export const sessionActions = slice.actions;
export default slice.reducer;
