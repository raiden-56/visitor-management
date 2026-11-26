import express, { Router } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { authenticate } from './middleware/auth';
import { errorHandler, notFound } from './middleware/errors';
import { globalLimiter, requestId, requestLogger } from './middleware/security';
import { approvalsRouter } from './modules/approvals/approvals.routes';
import { auditRouter } from './modules/audit-logs/audit.routes';
import { authRouter } from './modules/auth/auth.routes';
import { bootstrapRouter } from './modules/bootstrap/bootstrap.routes';
import { checkinRouter, checkoutRouter, incidentsRouter } from './modules/checkin/desk.routes';
import { departmentsRouter, facilitiesRouter } from './modules/facilities/facilities.routes';
import { healthRouter } from './modules/health/health.routes';
import { notificationsRouter } from './modules/notifications/notifications.routes';
import { organizationsRouter } from './modules/organizations/organizations.routes';
import { filesRouter, passesRouter } from './modules/passes/passes.routes';
import { publicRouter } from './modules/public/public.routes';
import { reportsRouter } from './modules/reports/reports.routes';
import { platformRouter, rolesRouter, settingsRouter, subscriptionsRouter } from './modules/settings/settings.routes';
import { usersRouter } from './modules/users/users.routes';
import { visitorsRouter } from './modules/visitors/visitors.routes';
import { visitsRouter } from './modules/visits/visits.routes';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(cors({ origin: env.corsOrigins, credentials: true, allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Request-Id'] }));
  app.use(requestId);
  app.use(requestLogger);
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  const api = Router();
  api.use(globalLimiter);

  // Public
  api.use('/health', healthRouter);
  api.use('/auth', authRouter);
  api.use('/passes', passesRouter);
  api.use('/files', filesRouter);
  api.use('/public', publicRouter);

  // Authenticated
  api.use(authenticate);
  api.use('/bootstrap', bootstrapRouter);
  api.use('/users', usersRouter);
  api.use('/visitors', visitorsRouter);
  api.use('/visits', visitsRouter);
  api.use('/approvals', approvalsRouter);
  api.use('/checkin', checkinRouter);
  api.use('/checkout', checkoutRouter);
  api.use('/incidents', incidentsRouter);
  api.use('/reports', reportsRouter);
  api.use('/organizations', organizationsRouter);
  api.use('/facilities', facilitiesRouter);
  api.use('/departments', departmentsRouter);
  api.use('/settings', settingsRouter);
  api.use('/platform', platformRouter);
  api.use('/roles', rolesRouter);
  api.use('/subscriptions', subscriptionsRouter);
  api.use('/notifications', notificationsRouter);
  api.use('/audit-logs', auditRouter);

  app.use('/api', api);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
