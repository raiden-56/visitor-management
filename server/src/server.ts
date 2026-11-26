import { env } from './config/env';
import { createApp } from './app';
import { prisma } from './database/prisma';
import { startJobs, stopJobs } from './jobs/scheduler';

const app = createApp();
const server = app.listen(env.PORT, () => {
  console.log(`GateFlow API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  startJobs();
});

async function shutdown(signal: string) {
  console.log(`${signal} received — shutting down`);
  stopJobs();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
