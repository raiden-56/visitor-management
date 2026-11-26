import type { BaseRole } from '@prisma/client';

export interface AuthContext {
  userId: string;
  roleKey: string;
  baseRole: BaseRole;
  organizationId: string | null;
  facilityId: string | null;
  permissions: Set<string>;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
      requestId?: string;
    }
  }
}

export {};
