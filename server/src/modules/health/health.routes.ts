import { Router } from 'express';
import { APP_VERSION } from '../../config/env';
import { prisma } from '../../database/prisma';
import { authenticate, requireSuperAdmin } from '../../middleware/auth';
import { jobStatus } from '../../jobs/scheduler';
import { recentErrors } from '../../services/errorLog';
import { storage } from '../../services/storage';
import { ok } from '../../utils/http';

export const healthRouter = Router();

/** Liveness/readiness probe for load balancers — no details. */
healthRouter.get('/', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'down' });
  }
});

/** Real measurements only — nothing here is simulated. */
healthRouter.get('/details', authenticate, requireSuperAdmin, async (_req, res) => {
  const t0 = performance.now();
  let db: 'ok' | 'down' = 'ok';
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    db = 'down';
  }
  const dbMs = Math.round(performance.now() - t0);
  const storageOk = await storage.healthy();
  const jobs = jobStatus();
  const failing = jobs.filter((j) => j.lastError);
  const components = [
    { name: 'api', status: 'ok' as const, detail: `Node ${process.version}` },
    { name: 'database', status: db, latencyMs: db === 'ok' ? dbMs : undefined, detail: db === 'ok' ? undefined : 'Database unreachable' },
    { name: 'storage', status: storageOk ? ('ok' as const) : ('down' as const), detail: storageOk ? 'Writable' : 'Storage unavailable' },
    { name: 'jobs', status: failing.length ? ('degraded' as const) : ('ok' as const), detail: failing.length ? `${failing.map((j) => j.name).join(', ')} failing` : `${jobs.length} jobs scheduled` },
  ];
  ok(res, {
    status: components.some((c) => c.status === 'down') ? 'down' : components.some((c) => c.status === 'degraded') ? 'degraded' : 'ok',
    version: APP_VERSION,
    uptimeSeconds: Math.round(process.uptime()),
    checkedAt: new Date().toISOString(),
    components,
    jobs,
    recentErrors: recentErrors(),
  });
});
