import { Box, CircularProgress } from '@mui/material';
import { useEffect, useLayoutEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { guestPersonaFor, homePath } from '@/app/config/navigation';
import { GUEST_ONLY } from '@/app/config/runtime';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { selectCan } from '@/app/store/selectors';
import { sessionActions } from '@/app/store/sessionSlice';
import { ErrorState } from '@/components/common/States';
import { enterGuestArea, loadLiveWorkspace } from '@/services/actions';
import { api } from '@/services/api/endpoints';
import { http } from '@/services/api/http';
import type { Permission, Role } from '@/types';

function FullscreenLoader() {
  return (
    <Box sx={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }} aria-busy="true">
      <CircularProgress size={28} />
    </Box>
  );
}

/** Restores a live session from the refresh cookie on reload. Demo sessions restore from sessionStorage. */
export function SessionRestorer({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const session = useAppSelector((s) => s.session);
  const [checked, setChecked] = useState(session.user !== null || session.status === 'ready');

  useEffect(() => {
    if (checked) return;
    let wantsLive = false;
    try {
      wantsLive = localStorage.getItem('gateflow.mode') === 'live';
    } catch {
      /* ignore */
    }
    // A guest-only build has no API to restore a session from
    if (!wantsLive || GUEST_ONLY) {
      dispatch(sessionActions.setStatus('ready'));
      setChecked(true);
      return;
    }
    dispatch(sessionActions.setStatus('restoring'));
    (async () => {
      const token = await http.refresh();
      if (token) {
        try {
          dispatch(sessionActions.tokenRefreshed(token));
          const user = await api.auth.me();
          dispatch(sessionActions.signedIn({ user, accessToken: token }));
        } catch {
          dispatch(sessionActions.signedOut());
        }
      } else dispatch(sessionActions.signedOut());
      setChecked(true);
    })();
  }, [checked, dispatch]);

  return checked ? <>{children}</> : <FullscreenLoader />;
}

export function RequireSession() {
  const user = useAppSelector((s) => s.session.user);
  const mode = useAppSelector((s) => s.session.mode);
  const loaded = useAppSelector((s) => s.workspace.loaded);
  const dispatch = useAppDispatch();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user && mode === 'live' && !loaded) {
      dispatch(loadLiveWorkspace()).catch((e: Error) => setError(e.message));
    }
  }, [user, mode, loaded, dispatch]);

  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (error) return <ErrorState title="Could not load your workspace" description={error} onRetry={() => { setError(null); dispatch(loadLiveWorkspace()).catch((e: Error) => setError(e.message)); }} />;
  if (!loaded) return <FullscreenLoader />;
  return <Outlet />;
}

/**
 * Shell-level guard: a user who lands in the other experience (e.g. an Admin on /platform,
 * or after switching demo role) is sent to their own home. Finer-grained checks inside a
 * shell use RequirePermission, which shows the 403 page.
 */
export function RequireRole({ roles }: { roles: Role[] }) {
  const user = useAppSelector((s) => s.session.user);
  const guest = useAppSelector((s) => s.session.mode === 'demo' && s.session.guest);
  const dispatch = useAppDispatch();
  const allowed = !!user && roles.includes(user.baseRole);
  const persona = guestPersonaFor(roles);

  // Guests may open every area: entering one adopts the sample persona that owns it,
  // so each page sees the role (and tenant scope) it was built for.
  useLayoutEffect(() => {
    if (user && guest && !allowed) dispatch(enterGuestArea(persona));
  }, [user, guest, allowed, persona, dispatch]);

  if (!user) return <Navigate to="/login" replace />;
  if (!allowed) return guest ? <FullscreenLoader /> : <Navigate to={homePath(user.baseRole)} replace />;
  return <Outlet />;
}

export function RequirePermission({ permission, children }: { permission: Permission; children: React.ReactNode }) {
  const can = useAppSelector(selectCan(permission));
  if (!can) return <Navigate to="/403" replace />;
  return <>{children}</>;
}

/** Redirect signed-in users away from /login. */
export function PublicOnly({ children }: { children: React.ReactNode }) {
  const user = useAppSelector((s) => s.session.user);
  if (user) return <Navigate to={homePath(user.baseRole)} replace />;
  return <>{children}</>;
}
