/**
 * Minimal fetch client for the GateFlow REST API.
 * - Access token in memory (Authorization header)
 * - Refresh token in an httpOnly, SameSite=strict cookie (sent via credentials: 'include')
 * - A single in-flight refresh is shared across concurrent 401s
 * - Never called while demo mode is active (guarded in callers and here)
 */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api';

interface Hooks {
  getToken: () => string | null;
  isDemo: () => boolean;
  onToken: (t: string) => void;
  onSessionExpired: () => void;
}

let hooks: Hooks = {
  getToken: () => null,
  isDemo: () => false,
  onToken: () => undefined,
  onSessionExpired: () => undefined,
};

export function configureHttp(h: Hooks) {
  hooks = h;
}

let refreshing: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  refreshing ??= fetch(`${API_BASE}/auth/refresh`, { method: 'POST', credentials: 'include', headers: { 'X-Requested-With': 'GateFlow' } })
    .then(async (r) => (r.ok ? ((await r.json()).data.accessToken as string) : null))
    .catch(() => null)
    .finally(() => setTimeout(() => (refreshing = null), 0));
  const token = await refreshing;
  if (token) hooks.onToken(token);
  return token;
}

export async function request<T>(path: string, init: RequestInit & { json?: unknown; retry?: boolean } = {}): Promise<T> {
  if (hooks.isDemo()) throw new ApiError(400, 'API calls are disabled in demo mode', 'DEMO_MODE');
  if (typeof navigator !== 'undefined' && !navigator.onLine) throw new ApiError(0, 'You are offline. This action needs a connection.', 'OFFLINE');

  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'GateFlow'); // CSRF mitigation alongside SameSite cookies
  const token = hooks.getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  let body = init.body;
  if (init.json !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(init.json);
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...init, body, headers, credentials: 'include' });
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your connection.', 'NETWORK');
  }

  if (res.status === 401 && init.retry !== false && !path.startsWith('/auth/')) {
    const fresh = await refreshAccessToken();
    if (fresh) return request<T>(path, { ...init, retry: false });
    hooks.onSessionExpired();
  }

  const payload = res.headers.get('content-type')?.includes('application/json') ? await res.json() : null;
  if (!res.ok) {
    throw new ApiError(res.status, payload?.error?.message ?? res.statusText, payload?.error?.code, payload?.error?.details);
  }
  return (payload?.data ?? payload) as T;
}

export const http = {
  get: <T,>(p: string) => request<T>(p),
  post: <T,>(p: string, json?: unknown) => request<T>(p, { method: 'POST', json }),
  put: <T,>(p: string, json?: unknown) => request<T>(p, { method: 'PUT', json }),
  patch: <T,>(p: string, json?: unknown) => request<T>(p, { method: 'PATCH', json }),
  del: <T,>(p: string) => request<T>(p, { method: 'DELETE' }),
  upload: <T,>(p: string, form: FormData) => request<T>(p, { method: 'POST', body: form }),
  refresh: refreshAccessToken,
};
