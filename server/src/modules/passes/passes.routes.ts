import { Router } from 'express';
import { prisma } from '../../database/prisma';
import { passLimiter } from '../../middleware/security';
import { toFacilityDto, toVisitDto, visitInclude } from '../../services/mappers';
import { storage, verifySignedUrl } from '../../services/storage';
import { ApiError, ok, P } from '../../utils/http';

/** Public, unauthenticated endpoints. They return only the fields printed on the pass. */
export const passesRouter = Router();
export const filesRouter = Router();

passesRouter.get('/:token', passLimiter, async (req, res) => {
  if (!/^[a-z0-9]{12,40}$/.test(P(req).token)) throw ApiError.notFound('Pass');
  const pass = await prisma.visitorPass.findUnique({
    where: { token: P(req).token },
    include: { visit: { include: { ...visitInclude, visitor: true, host: true, department: true, facility: true, organization: true } } },
  });
  if (!pass || pass.revokedAt) throw ApiError.notFound('Pass');
  const v = pass.visit;
  if (v.organization.status !== 'ACTIVE') throw ApiError.notFound('Pass');
  const visit = toVisitDto(v);
  ok(res, {
    visit: { ...visit, notes: undefined, timeline: [] },
    visitor: {
      id: v.visitor.id,
      visitorCode: v.visitor.visitorCode,
      firstName: v.visitor.firstName,
      lastName: v.visitor.lastName,
      company: v.visitor.company ?? undefined,
      designation: v.visitor.designation ?? undefined,
      visitorType: v.visitor.visitorType,
      photoUrl: v.visitor.photoKey ? storage.signedUrl(v.visitor.photoKey, 900) : undefined,
      // Contact details and identity documents are deliberately omitted
      phone: '',
      gender: 'UNDISCLOSED',
      organizationId: v.organizationId,
      facilityId: v.facilityId,
      createdAt: v.visitor.createdAt.toISOString(),
      createdBy: '',
    },
    host: { firstName: v.host.firstName, lastName: v.host.lastName },
    department: { id: v.department.id, name: v.department.name },
    facility: toFacilityDto(v.facility),
    organization: { id: v.organization.id, name: v.organization.name, brandColor: v.organization.brandColor },
  });
});

/** Serves stored images only with a valid, unexpired HMAC signature. */
filesRouter.get('/:key', async (req, res) => {
  const key = decodeURIComponent(P(req).key);
  if (!verifySignedUrl(key, String(req.query.exp ?? ''), String(req.query.sig ?? ''))) throw ApiError.forbidden('Link expired');
  const data = await storage.get(key).catch(() => {
    throw ApiError.notFound('File');
  });
  const ext = key.split('.').pop();
  res.setHeader('Content-Type', ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');
  res.setHeader('Cache-Control', 'private, max-age=600');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(data);
});
