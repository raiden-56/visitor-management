import { useMemo } from 'react';
import { useAppSelector } from '@/app/store';
import { selectLookups, selectScopedVisits } from '@/app/store/selectors';
import type { Department, Facility, User, Visit, Visitor } from '@/types';

export interface VisitRow {
  visit: Visit;
  visitor: Visitor;
  host?: User;
  department?: Department;
  facility?: Facility;
  name: string;
}

export function useVisitRows(filter?: (v: Visit) => boolean): VisitRow[] {
  const visits = useAppSelector(selectScopedVisits);
  const l = useAppSelector(selectLookups);
  return useMemo(() => {
    const out: VisitRow[] = [];
    for (const visit of visits) {
      if (filter && !filter(visit)) continue;
      const visitor = l.visitors[visit.visitorId];
      if (!visitor) continue;
      out.push({
        visit,
        visitor,
        host: l.users[visit.hostUserId],
        department: l.departments[visit.departmentId],
        facility: l.facilities[visit.facilityId],
        name: `${visitor.firstName} ${visitor.lastName}`,
      });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visits, l, filter]);
}

export const rowSearchText = (r: VisitRow) =>
  [r.name, r.visitor.phone, r.visitor.company, r.visitor.visitorCode, r.visit.visitCode, r.host?.firstName, r.host?.lastName, r.department?.name, r.visitor.email].filter(Boolean).join(' ');
