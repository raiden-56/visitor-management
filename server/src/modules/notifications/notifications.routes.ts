import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../../database/prisma';
import { validate } from '../../middleware/validate';
import { noContent, ok } from '../../utils/http';

export const notificationsRouter = Router();

/** A user's notifications: addressed to them, or broadcast to their role within their org. */
export const myNotificationsWhere = (req: Request) => {
  const a = req.auth!;
  return { OR: [{ userId: a.userId }, { userId: null, audience: a.baseRole, ...(a.baseRole === 'SUPER_ADMIN' ? {} : { organizationId: a.organizationId }) }] };
};

export const toNotificationDto = (n: { id: string; userId: string | null; audience: string | null; title: string; body: string; kind: string; readAt: Date | null; createdAt: Date; link: string | null }) => ({
  id: n.id,
  userId: n.userId,
  audience: n.audience ?? undefined,
  title: n.title,
  body: n.body,
  kind: n.kind,
  read: !!n.readAt,
  createdAt: n.createdAt.toISOString(),
  link: n.link ?? undefined,
});

notificationsRouter.get('/', async (req, res) => {
  const rows = await prisma.notification.findMany({ where: myNotificationsWhere(req), orderBy: { createdAt: 'desc' }, take: 100 });
  ok(res, rows.map(toNotificationDto));
});

notificationsRouter.post('/read', validate({ body: z.object({ ids: z.union([z.literal('all'), z.array(z.string()).max(200)]) }) }), async (req, res) => {
  const ids = req.body.ids as string[] | 'all';
  await prisma.notification.updateMany({ where: { AND: [myNotificationsWhere(req), ids === 'all' ? {} : { id: { in: ids } }] }, data: { readAt: new Date() } });
  noContent(res);
});
