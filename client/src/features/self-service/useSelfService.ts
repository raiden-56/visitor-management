import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector, type RootState } from '@/app/store';
import { findSelfServiceFacility, kioskDemo, selfRegisterDemo, settingsFor } from '@/services/actions';
import { api, type KioskLookup, type KioskResult, type PublicFacility, type PublicHost, type SelfRegistration } from '@/services/api/endpoints';
import { ApiError } from '@/services/api/http';

/**
 * Data source for the public self-registration page.
 * Demo session in this tab → the isolated demo store. Otherwise → the public REST API.
 */
export function useSelfService(orgCode: string, facilityCode: string) {
  const dispatch = useAppDispatch();
  const demo = useAppSelector((s) => s.session.mode === 'demo');
  const workspace = useAppSelector((s) => s.workspace);
  // Helpers only read the workspace slice
  const state = useMemo(() => ({ workspace }) as RootState, [workspace]);
  const [info, setInfo] = useState<PublicFacility | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    if (demo) {
      const found = findSelfServiceFacility(state, orgCode, facilityCode);
      const settings = found ? settingsFor(state, found.org.id) : null;
      if (!found || found.org.status !== 'ACTIVE' || found.facility.status !== 'ACTIVE') setError('This registration page is not available.');
      else if (!settings!.selfService.enabled) setError('Self-registration is switched off here. Please see reception.');
      else
        setInfo({
          organization: { name: found.org.name, brandColor: found.org.brandColor },
          facility: { name: found.facility.name, address: found.facility.address, code: found.facility.code },
          departments: state.workspace.departments.filter((d) => d.organizationId === found.org.id).map((d) => ({ id: d.id, name: d.name })),
          policy: { photoRequired: settings!.visitor.photoRequired, emailRequired: settings!.visitor.emailRequired, maxVisitHours: settings!.visitor.maxVisitHours, consentText: settings!.visitor.consentText, allowUnknownHost: settings!.selfService.allowUnknownHost, welcomeMessage: settings!.selfService.welcomeMessage, selfCheckIn: settings!.selfService.selfCheckIn, selfCheckOut: settings!.selfService.selfCheckOut, admitWithoutApproval: settings!.selfService.admitWithoutApproval },
        });
      setLoading(false);
      return;
    }
    api.public
      .facility(orgCode, facilityCode)
      .then((r) => alive && setInfo(r))
      .catch((e: ApiError) => alive && setError(e.code === 'NETWORK' ? 'Could not reach the server. Please see reception.' : e.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // state is read once per load; re-running on every store change is unnecessary
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, orgCode, facilityCode]);

  const searchHosts = useCallback(
    async (q: string): Promise<PublicHost[]> => {
      const term = q.trim().toLowerCase();
      if (term.length < 2) return [];
      if (demo) {
        const found = findSelfServiceFacility(state, orgCode, facilityCode);
        if (!found) return [];
        return state.workspace.users
          .filter((u) => u.organizationId === found.org.id && u.status === 'ACTIVE' && (u.firstName.toLowerCase().startsWith(term) || u.lastName.toLowerCase().startsWith(term)))
          .slice(0, 5)
          .map((u) => ({ id: u.id, name: `${u.firstName} ${u.lastName}`, department: state.workspace.departments.find((d) => d.id === u.departmentId)?.name ?? '' }));
      }
      return api.public.hosts(orgCode, facilityCode, term);
    },
    [demo, state, orgCode, facilityCode],
  );

  const register = useCallback(
    async (data: SelfRegistration, photo: { url?: string; blob?: Blob | null }) => {
      if (demo) return dispatch(selfRegisterDemo(orgCode, facilityCode, data, photo.url));
      return api.public.register(orgCode, facilityCode, data, photo.blob);
    },
    [demo, dispatch, orgCode, facilityCode],
  );

  const kiosk = useCallback(
    async (kind: 'check-in' | 'check-out', lookup: KioskLookup): Promise<KioskResult> => {
      if (demo) return dispatch(kioskDemo(orgCode, facilityCode, kind, lookup));
      return api.public.kiosk(orgCode, facilityCode, kind, lookup);
    },
    [demo, dispatch, orgCode, facilityCode],
  );

  return { info, error, loading, searchHosts, register, kiosk, demo };
}
