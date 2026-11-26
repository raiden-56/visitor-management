import { prisma } from '../database/prisma';
import { getOrgSettings } from '../services/settings';
import { storage } from '../services/storage';

/**
 * Lightweight in-process job runner. For multiple API instances, move these to a single
 * worker (or a queue like BullMQ) so jobs don't run concurrently on every node.
 */
interface Job {
  name: string;
  everyMs: number;
  run: () => Promise<string>;
  lastRunAt?: Date;
  lastResult?: string;
  lastError?: string;
  timer?: NodeJS.Timeout;
}

const jobs: Job[] = [
  {
    name: 'expire-visits',
    everyMs: 5 * 60_000,
    // Approved/invited/pending visits whose window has passed are marked EXPIRED
    async run() {
      const cutoff = new Date(Date.now() - 4 * 3_600_000);
      const r = await prisma.visit.updateMany({ where: { status: { in: ['APPROVED', 'INVITED', 'PENDING_APPROVAL'] }, expectedEnd: { lt: cutoff } }, data: { status: 'EXPIRED' } });
      return `${r.count} visits expired`;
    },
  },
  {
    name: 'auto-checkout',
    everyMs: 15 * 60_000,
    async run() {
      let total = 0;
      const orgs = await prisma.organization.findMany({ where: { status: 'ACTIVE' }, select: { id: true } });
      for (const o of orgs) {
        const s = await getOrgSettings(o.id);
        if (new Date().getHours() < s.checkin.autoCheckoutHour) continue;
        const inside = await prisma.visit.findMany({ where: { organizationId: o.id, status: 'CHECKED_IN' }, select: { id: true } });
        for (const v of inside) {
          await prisma.$transaction([
            prisma.visit.update({ where: { id: v.id }, data: { status: 'CHECKED_OUT', actualCheckOut: new Date() } }),
            prisma.visitEvent.create({ data: { visitId: v.id, type: 'CHECKED_OUT', note: 'Automatic end-of-day check-out' } }),
          ]);
          total++;
        }
      }
      return `${total} visitors auto checked-out`;
    },
  },
  {
    name: 'retention-purge',
    everyMs: 6 * 3_600_000,
    // Deletes visitor personal data (and photos) past the organization's retention window
    async run() {
      let total = 0;
      const orgs = await prisma.organization.findMany({ select: { id: true } });
      for (const o of orgs) {
        const s = await getOrgSettings(o.id);
        const cutoff = new Date(Date.now() - s.security.visitorRetentionDays * 86_400_000);
        const stale = await prisma.visitor.findMany({ where: { organizationId: o.id, createdAt: { lt: cutoff }, visits: { none: { expectedStart: { gte: cutoff } } } }, select: { id: true, photoKey: true } });
        for (const v of stale) {
          if (v.photoKey) await storage.remove(v.photoKey);
          await prisma.visitor.delete({ where: { id: v.id } });
          total++;
        }
        const auditCutoff = new Date(Date.now() - s.security.auditRetentionDays * 86_400_000);
        await prisma.auditLog.deleteMany({ where: { organizationId: o.id, createdAt: { lt: auditCutoff } } });
      }
      return `${total} visitor records purged`;
    },
  },
];

async function execute(job: Job) {
  try {
    job.lastResult = await job.run();
    job.lastError = undefined;
  } catch (e) {
    job.lastError = e instanceof Error ? e.message : String(e);
    console.error(`job ${job.name} failed`, e);
  } finally {
    job.lastRunAt = new Date();
  }
}

export function startJobs() {
  for (const job of jobs) {
    setTimeout(() => void execute(job), 10_000);
    job.timer = setInterval(() => void execute(job), job.everyMs);
    job.timer.unref();
  }
}

export function stopJobs() {
  jobs.forEach((j) => j.timer && clearInterval(j.timer));
}

export const jobStatus = () => jobs.map((j) => ({ name: j.name, everyMinutes: j.everyMs / 60_000, lastRunAt: j.lastRunAt?.toISOString(), lastResult: j.lastResult, lastError: j.lastError }));
