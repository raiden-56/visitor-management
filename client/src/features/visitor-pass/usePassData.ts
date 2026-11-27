import { useMemo } from 'react';
import { useAppSelector } from '@/app/store';
import type { Department, Facility, Organization, User, Visit, Visitor } from '@/types';
import { appUrl } from '@/utils/url';

export interface PassData {
  visit: Visit;
  visitor: Visitor;
  host?: User;
  department?: Department;
  facility?: Facility;
  organization?: Organization;
}

export function usePassData(find: { visitId?: string; token?: string }): PassData | null {
  const w = useAppSelector((s) => s.workspace);
  return useMemo(() => {
    const visit = w.visits.find((v) => (find.visitId ? v.id === find.visitId : v.passToken === find.token));
    if (!visit) return null;
    const visitor = w.visitors.find((v) => v.id === visit.visitorId);
    if (!visitor) return null;
    return {
      visit,
      visitor,
      host: w.users.find((u) => u.id === visit.hostUserId),
      department: w.departments.find((d) => d.id === visit.departmentId),
      facility: w.facilities.find((f) => f.id === visit.facilityId),
      organization: w.organizations.find((o) => o.id === visit.organizationId),
    };
  }, [w, find.visitId, find.token]);
}

export const passUrl = (token: string) => appUrl(`/pass/${token}`);
