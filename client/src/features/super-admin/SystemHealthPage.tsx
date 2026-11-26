import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import { Activity, Database, HardDrive, RefreshCw, Server, Smartphone, Timer, Workflow, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader, Panel } from '@/components/common/Layout';
import { Badge } from '@/components/common/StatusBadge';
import { useIsDemo, useOnline } from '@/hooks';
import { api, type SystemHealth } from '@/services/api/endpoints';
import { fmtDateTime } from '@/utils/format';
import type { StatusTone } from '@/theme/tokens';

const ICONS: Record<string, LucideIcon> = { api: Server, database: Database, storage: HardDrive, jobs: Workflow };
const tone = (s: string): StatusTone => (s === 'ok' ? 'success' : s === 'degraded' ? 'warning' : s === 'unknown' ? 'neutral' : 'error');

function fmtUptime(sec: number) {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
}

/**
 * Only real measurements are shown. Server metrics come from GET /api/health/details;
 * in demo mode the server is not contacted, so those rows say so instead of inventing numbers.
 */
export default function SystemHealthPage() {
  const demo = useIsDemo();
  const online = useOnline();
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [client, setClient] = useState<{ sw: string; storage?: string; persisted?: boolean }>({ sw: 'checking' });

  const load = useCallback(async () => {
    if (demo) return;
    setError(null);
    try {
      setHealth(await api.platform.health());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Health endpoint unreachable');
      setHealth(null);
    }
  }, [demo]);

  useEffect(() => {
    void load();
    (async () => {
      const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
      const est = await navigator.storage?.estimate?.().catch(() => undefined);
      const persisted = await navigator.storage?.persisted?.().catch(() => undefined);
      setClient({ sw: reg?.active ? 'active' : 'not registered', storage: est?.usage != null ? `${(est.usage / 1024 / 1024).toFixed(1)} MB of ${((est.quota ?? 0) / 1024 / 1024 / 1024).toFixed(1)} GB` : undefined, persisted });
    })();
  }, [load]);

  const components = health?.components ?? ['api', 'database', 'storage', 'jobs'].map((name) => ({ name, status: 'unknown' as const, latencyMs: undefined, detail: demo ? 'Not monitored in demo mode' : error ? 'Unreachable' : 'Checking…' }));

  return (
    <>
      <PageHeader title="System Health" description="Live status of platform services." actions={!demo && <Button variant="outlined" startIcon={<RefreshCw size={15} />} onClick={load}>Refresh</Button>} />
      {demo && <Alert severity="info" sx={{ mb: 5 }}>Demo mode doesn't connect to a server, so server metrics are not shown. Connect a GateFlow API to see real API, database, storage and job status. Browser checks below are real.</Alert>}
      {error && !demo && <Alert severity="error" sx={{ mb: 5 }}>{error}</Alert>}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', xl: 'repeat(4, 1fr)' }, gap: 4 }}>
        {components.map((c) => {
          const Icon = ICONS[c.name] ?? Activity;
          return (
            <Panel key={c.name}>
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Stack direction="row" gap={2} alignItems="center"><Icon size={17} /><Typography variant="subtitle1" sx={{ textTransform: 'capitalize' }}>{c.name}</Typography></Stack>
                <Badge tone={tone(c.status)}>{c.status === 'unknown' ? 'Unknown' : c.status === 'ok' ? 'Operational' : c.status === 'degraded' ? 'Degraded' : 'Down'}</Badge>
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 3 }}>{c.latencyMs != null ? `${c.latencyMs} ms response` : c.detail}</Typography>
            </Panel>
          );
        })}
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 5, mt: 5 }}>
        <Panel title="Service">
          <Stack gap={3}>
            {[
              [Timer, 'Uptime', health ? fmtUptime(health.uptimeSeconds) : '—'],
              [Server, 'API version', health?.version ?? '—'],
              [Activity, 'Last checked', health ? fmtDateTime(health.checkedAt) : '—'],
              [Smartphone, 'Web app version', import.meta.env.VITE_APP_VERSION ?? '0.1.0'],
            ].map(([I, l, v]) => {
              const Ico = I as LucideIcon;
              return (
                <Stack key={l as string} direction="row" alignItems="center" gap={3}><Ico size={16} style={{ opacity: 0.6 }} /><Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>{l as string}</Typography><Typography variant="body2" fontWeight={600} sx={{ fontFamily: 'var(--font-mono)' }}>{v as string}</Typography></Stack>
              );
            })}
          </Stack>
        </Panel>
        <Panel title="This device">
          <Stack gap={3}>
            {[
              ['Network', online ? 'Online' : 'Offline'],
              ['Service worker', client.sw],
              ['Offline storage used', client.storage ?? 'Unavailable'],
              ['Persistent storage', client.persisted == null ? 'Unknown' : client.persisted ? 'Granted' : 'Not granted'],
            ].map(([l, v]) => (
              <Stack key={l} direction="row" alignItems="center"><Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>{l}</Typography><Typography variant="body2" fontWeight={600}>{v}</Typography></Stack>
            ))}
          </Stack>
        </Panel>
      </Box>

      <Panel title="Recent errors" sx={{ mt: 5 }}>
        {health?.recentErrors.length ? (
          health.recentErrors.map((e, i) => <Stack key={i} direction="row" gap={4} sx={{ py: 2, borderTop: i ? 1 : 0, borderColor: 'divider' }}><Typography variant="caption" sx={{ fontFamily: 'var(--font-mono)', width: 140 }}>{fmtDateTime(e.at)}</Typography><Typography variant="body2" sx={{ flex: 1 }}>{e.message}</Typography><Typography variant="caption" color="text.secondary">{e.route}</Typography></Stack>)
        ) : (
          <Typography variant="body2" color="text.secondary">{health ? 'No errors in the last 24 hours.' : 'Error logs are available when connected to the API.'}</Typography>
        )}
      </Panel>
    </>
  );
}
