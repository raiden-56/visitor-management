import { useCallback, useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { selectCan, selectLookups } from '@/app/store/selectors';
import { uiActions, type Toast } from '@/app/store/uiSlice';
import type { Permission } from '@/types';
import { ApiError } from '@/services/api/http';

export const useCan = (p: Permission) => useAppSelector(selectCan(p));
export const useLookups = () => useAppSelector(selectLookups);
export const useSessionUser = () => useAppSelector((s) => s.session.user);
export const useIsDemo = () => useAppSelector((s) => s.session.mode === 'demo');

export function useToast() {
  const dispatch = useAppDispatch();
  return useCallback(
    (message: string, tone: Toast['tone'] = 'success', action?: Toast['action']) =>
      dispatch(uiActions.pushToast({ id: Math.random().toString(36).slice(2), message, tone, action })),
    [dispatch],
  );
}

/** Wraps an async action with loading state and toast-based error reporting. */
export function useAsyncAction() {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const run = useCallback(
    async <T,>(fn: () => Promise<T>, success?: string): Promise<T | undefined> => {
      setPending(true);
      try {
        const r = await fn();
        if (success) toast(success, 'success');
        return r;
      } catch (e) {
        const msg = e instanceof ApiError || e instanceof Error ? e.message : 'Something went wrong';
        toast(msg, 'error');
        return undefined;
      } finally {
        setPending(false);
      }
    },
    [toast],
  );
  return { run, pending };
}

export function useOnline() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

/** Re-render every `ms` — used for live durations at the reception desk. */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const h = () => setReduced(mq.matches);
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, []);
  return reduced;
}

export function useDebounced<T>(value: T, ms = 200) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
