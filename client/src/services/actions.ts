/**
 * Application actions. Every mutation in the UI goes through here.
 *
 * Demo mode  → the change is applied to the isolated session store, with
 *              audit entries and notifications simulated locally.
 * Live mode  → the REST API is called first; the store is only updated
 *              with what the server returns. Nothing is reported as done
 *              until the server has accepted it.
 */
import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { ws } from '@/app/store/workspaceSlice';
import { sessionActions } from '@/app/store/sessionSlice';
import { createDemoDataset, DEMO_IDS } from '@/features/demo-mode/data/demoDataset';
import { clearDemoSnapshot } from '@/features/demo-mode/demoStorage';
import { decideInitialStatus } from '@/features/visits/domain';
import { DEFAULT_ORG_SETTINGS, withSettingDefaults } from '@/features/settings/defaultSettings';
import { api, type KioskLookup, type KioskResult, type SelfRegistration } from './api/endpoints';
import type {
  AppNotification,
  Department,
  EntityStatus,
  Facility,
  Incident,
  Organization,
  OrgSettings,
  PlatformSettings,
  Role,
  RoleDefinition,
  SessionUser,
  User,
  Visit,
  VisitEvent,
  VisitEventType,
  Visitor,
} from '@/types';
import { secureToken, uid } from '@/utils/random';

export type AppThunk<R = void> = ThunkAction<R, RootState, unknown, UnknownAction>;

const isDemo = (s: RootState) => s.session.mode === 'demo';
const me = (s: RootState) => s.session.user!;
const nowIso = () => new Date().toISOString();
const event = (type: VisitEventType, actorId?: string, note?: string): VisitEvent => ({ id: uid('ev'), type, at: nowIso(), actorId, note });

function visitorName(s: RootState, visitorId: string) {
  const v = s.workspace.visitors.find((x) => x.id === visitorId);
  return v ? `${v.firstName} ${v.lastName}` : 'Visitor';
}

/** Demo-only side effects: an audit entry, mirroring what the server records. */
const audit =
  (action: string, entityType: string, entityId: string, description: string): AppThunk =>
  (dispatch, getState) => {
    const s = getState();
    if (!isDemo(s)) return;
    dispatch(
      ws.addAudit({
        id: uid('log'),
        userId: me(s).id,
        organizationId: me(s).organizationId,
        action,
        entityType,
        entityId,
        description,
        ipAddress: 'demo-session',
        createdAt: nowIso(),
      }),
    );
  };

const notify =
  (n: Omit<AppNotification, 'id' | 'read' | 'createdAt'>): AppThunk =>
  (dispatch, getState) => {
    if (!isDemo(getState())) return;
    dispatch(ws.addNotification({ ...n, id: uid('ntf'), read: false, createdAt: nowIso() }));
  };

/* ───────────────────────────── Demo session ───────────────────────────── */

const DEMO_PERSONA: Record<Role, string> = { USER: DEMO_IDS.user, ADMIN: DEMO_IDS.admin, SUPER_ADMIN: DEMO_IDS.superAdmin };

export function demoSessionUser(role: Role, users: User[]): SessionUser {
  const u = users.find((x) => x.id === DEMO_PERSONA[role])!;
  return {
    id: u.id,
    name: `${u.firstName} ${u.lastName}`,
    email: u.email,
    role,
    baseRole: role,
    organizationId: u.organizationId,
    facilityId: u.facilityId,
  };
}

/** Loads the sample dataset unless a demo session already has one (so changes survive a role switch). */
const ensureDemoData = (): AppThunk<User[]> => (dispatch, getState) => {
  if (getState().workspace.source !== 'demo') dispatch(ws.hydrate({ data: createDemoDataset(), source: 'demo' }));
  return getState().workspace.users;
};

/** Explore the demo as one role. */
export const startDemo =
  (role: Role): AppThunk =>
  (dispatch) => {
    dispatch(sessionActions.startDemo({ user: demoSessionUser(role, dispatch(ensureDemoData())), guest: false }));
  };

/**
 * Explore the demo as a guest: every area is open from one navigation. The guest starts in the
 * workspace as the Admin persona; `enterGuestArea` swaps the persona when they open another area.
 */
export const startGuest = (): AppThunk => (dispatch) => {
  dispatch(sessionActions.startDemo({ user: demoSessionUser('ADMIN', dispatch(ensureDemoData())), guest: true }));
};

/** Guest sessions only: adopt the persona that owns the area being opened. */
export const enterGuestArea =
  (role: Role): AppThunk =>
  (dispatch, getState) => {
    const s = getState();
    if (!isDemo(s) || !s.session.guest || s.session.user?.baseRole === role) return;
    dispatch(sessionActions.startDemo({ user: demoSessionUser(role, s.workspace.users), guest: true }));
  };

/** Choosing a single role ends a guest session's open access; demo data is kept. */
export const switchDemoRole =
  (role: Role): AppThunk =>
  (dispatch, getState) => {
    dispatch(sessionActions.startDemo({ user: demoSessionUser(role, getState().workspace.users), guest: false }));
  };

/** Restore the original demo dataset, keeping the current role (or guest access). */
export const resetDemoData = (): AppThunk => (dispatch, getState) => {
  const { user, guest } = getState().session;
  dispatch(ws.hydrate({ data: createDemoDataset(), source: 'demo' }));
  dispatch(sessionActions.startDemo({ user: demoSessionUser(user?.baseRole ?? 'ADMIN', getState().workspace.users), guest }));
};

/** Leave demo mode and discard every demo change. */
export const exitDemo = (): AppThunk => (dispatch) => {
  dispatch(ws.clear());
  dispatch(sessionActions.signedOut());
  clearDemoSnapshot();
};

/* ───────────────────────────── Auth (live) ───────────────────────────── */

export const signIn =
  (email: string, password: string, remember: boolean): AppThunk<Promise<SessionUser>> =>
  async (dispatch) => {
    clearDemoSnapshot();
    dispatch(ws.clear());
    const res = await api.auth.login(email, password, remember);
    dispatch(sessionActions.signedIn(res));
    try {
      localStorage.setItem('gateflow.mode', 'live');
    } catch {
      /* ignore */
    }
    return res.user;
  };

export const loadLiveWorkspace = (): AppThunk<Promise<void>> => async (dispatch) => {
  const data = await api.bootstrap();
  dispatch(ws.hydrate({ data: { ...data, settings: Object.keys(data.settings ?? {}).length ? data.settings : {} }, source: 'live' }));
};

export const signOut = (): AppThunk<Promise<void>> => async (dispatch, getState) => {
  if (isDemo(getState())) {
    dispatch(exitDemo());
    return;
  }
  try {
    await api.auth.logout();
  } catch {
    /* session may already be gone */
  }
  try {
    localStorage.removeItem('gateflow.mode');
  } catch {
    /* ignore */
  }
  dispatch(ws.clear());
  dispatch(sessionActions.signedOut());
};

/* ───────────────────────────── Visitors & visits ───────────────────────────── */

export interface RegisterInput {
  existingVisitorId?: string;
  visitor: Omit<Visitor, 'id' | 'visitorCode' | 'createdAt' | 'createdBy' | 'organizationId' | 'facilityId'>;
  visit: Pick<Visit, 'hostUserId' | 'departmentId' | 'purpose' | 'expectedStart' | 'expectedEnd' | 'groupSize' | 'notes'>;
  isInvitation?: boolean;
  channel?: Visit['invitationChannel'];
  photoBlob?: Blob | null;
}

export const settingsFor = (s: RootState, orgId?: string | null): OrgSettings => withSettingDefaults((orgId && s.workspace.settings[orgId]) || DEFAULT_ORG_SETTINGS);

export const registerVisit =
  (input: RegisterInput): AppThunk<Promise<{ visit: Visit; visitor: Visitor; reason: string }>> =>
  async (dispatch, getState) => {
    const s = getState();
    const user = me(s);
    const orgId = user.organizationId ?? DEMO_IDS.org;
    const facilityId = user.facilityId ?? DEMO_IDS.facility;

    if (!isDemo(s)) {
      const visitor = input.existingVisitorId
        ? await api.visitors.update(input.existingVisitorId, input.visitor)
        : await api.visitors.create(input.visitor);
      if (input.photoBlob) {
        const { photoUrl } = await api.visitors.uploadPhoto(visitor.id, input.photoBlob);
        visitor.photoUrl = photoUrl;
      }
      const visit = await api.visits.create({ ...input.visit, visitorId: visitor.id, isInvitation: input.isInvitation, invitationChannel: input.channel });
      dispatch(ws.upsertVisitor(visitor));
      dispatch(ws.upsertVisit(visit));
      return { visit, visitor, reason: '' };
    }

    // ── Demo ──
    const existing = input.existingVisitorId ? s.workspace.visitors.find((v) => v.id === input.existingVisitorId) : undefined;
    const visitor: Visitor = existing
      ? { ...existing, ...input.visitor, photoUrl: input.visitor.photoUrl ?? existing.photoUrl }
      : {
          ...input.visitor,
          id: uid('vis'),
          visitorCode: `GV-${Math.floor(50000 + Math.random() * 49999)}`,
          organizationId: orgId,
          facilityId,
          createdAt: nowIso(),
          createdBy: user.id,
        };
    const decision = decideInitialStatus(settingsFor(s, orgId), {
      visitorType: visitor.visitorType,
      createdBy: user.id,
      hostUserId: input.visit.hostUserId,
      isInvitation: !!input.isInvitation,
    });
    const timeline: VisitEvent[] = [
      event(input.isInvitation ? 'INVITED' : 'REGISTERED', user.id, input.isInvitation ? `Invitation sent via ${(input.channel ?? 'EMAIL').toLowerCase()}` : undefined),
    ];
    if (decision.status === 'PENDING_APPROVAL') timeline.push(event('APPROVAL_REQUESTED', user.id));
    else if (decision.status === 'APPROVED') timeline.push(event('APPROVED', undefined, decision.reason));
    const seq = Math.floor(10000 + Math.random() * 89999);
    const visit: Visit = {
      id: uid('vst'),
      visitCode: `GF-${seq}`,
      visitorId: visitor.id,
      organizationId: orgId,
      facilityId,
      ...input.visit,
      status: decision.status,
      passToken: secureToken(),
      createdAt: nowIso(),
      createdBy: user.id,
      invitationChannel: input.isInvitation ? input.channel : undefined,
      timeline,
    };
    dispatch(ws.upsertVisitor(visitor));
    dispatch(ws.upsertVisit(visit));
    const name = `${visitor.firstName} ${visitor.lastName}`;
    dispatch(audit(input.isInvitation ? 'invitation.sent' : 'visitor.registered', 'Visit', visit.visitCode, `${input.isInvitation ? 'invited' : 'registered'} ${name}`));
    if (decision.status === 'PENDING_APPROVAL') {
      dispatch(notify({ userId: input.visit.hostUserId, title: 'Approval required', body: `${name} requested a visit with you.`, kind: 'APPROVAL', link: '/app/approvals' }));
    } else if (input.visit.hostUserId !== user.id) {
      dispatch(notify({ userId: input.visit.hostUserId, title: 'Visitor scheduled', body: `${name} is scheduled to visit you.`, kind: 'INVITE', link: `/app/visitors/${visitor.id}` }));
    }
    return { visit, visitor, reason: decision.reason };
  };

/* ───────────────────────────── Visitor self-registration ───────────────────────────── */

/** Marks visits/visitors created by visitors themselves (no staff account involved). */
export const SELF_SERVICE_ACTOR = 'self-service';

export function findSelfServiceFacility(s: RootState, orgCode: string, facilityCode: string) {
  const org = s.workspace.organizations.find((o) => o.code.toUpperCase() === orgCode.toUpperCase());
  const facility = org && s.workspace.facilities.find((f) => f.organizationId === org.id && f.code.toUpperCase() === facilityCode.toUpperCase());
  return org && facility ? { org, facility } : null;
}

/**
 * Demo implementation of POST /api/public/facilities/:org/:fac/register — same rules as the server:
 * always PENDING_APPROVAL, host falls back to department head → facility admin, and a repeat
 * submission from the same phone on the same day returns the existing pass.
 */
export const selfRegisterDemo =
  (orgCode: string, facilityCode: string, d: SelfRegistration, photoUrl?: string): AppThunk<{ passToken: string; duplicate: boolean }> =>
  (dispatch, getState) => {
    const s = getState();
    const found = findSelfServiceFacility(s, orgCode, facilityCode);
    if (!found || found.org.status !== 'ACTIVE' || found.facility.status !== 'ACTIVE') throw new Error('This registration page is not available.');
    const { org, facility } = found;
    const settings = settingsFor(s, org.id);
    if (!settings.selfService.enabled) throw new Error('Self-registration is not available here. Please see reception.');

    const digits = d.phone.replace(/\D/g, '').slice(-10);
    const today = new Date().toDateString();
    const dup = s.workspace.visits.find(
      (v) => v.facilityId === facility.id && new Date(v.expectedStart).toDateString() === today && ['PENDING_APPROVAL', 'APPROVED', 'INVITED', 'CHECKED_IN'].includes(v.status) && s.workspace.visitors.find((x) => x.id === v.visitorId)?.phone.replace(/\D/g, '').endsWith(digits),
    );
    if (dup) return { passToken: dup.passToken, duplicate: true };

    let hostId = d.hostUserId;
    let departmentId = d.departmentId;
    if (hostId) departmentId = s.workspace.users.find((u) => u.id === hostId)?.departmentId ?? departmentId;
    else hostId = s.workspace.departments.find((x) => x.id === departmentId)?.headUserId ?? facility.adminUserId;
    if (!hostId || !departmentId) throw new Error('Please choose who you are visiting.');

    const now = Date.now();
    const admit = settings.selfService.admitWithoutApproval;
    const visitor: Visitor = {
      id: uid('vis'),
      visitorCode: `GV-${Math.floor(50000 + Math.random() * 49999)}`,
      firstName: d.firstName,
      lastName: d.lastName,
      gender: d.gender,
      phone: d.phone,
      email: d.email || undefined,
      company: d.company || undefined,
      visitorType: d.visitorType,
      photoUrl,
      organizationId: org.id,
      facilityId: facility.id,
      createdAt: nowIso(),
      createdBy: SELF_SERVICE_ACTOR,
    };
    const visit: Visit = {
      id: uid('vst'),
      visitCode: `GF-${Math.floor(10000 + Math.random() * 89999)}`,
      visitorId: visitor.id,
      hostUserId: hostId,
      departmentId,
      facilityId: facility.id,
      organizationId: org.id,
      purpose: d.purpose,
      expectedStart: new Date(now).toISOString(),
      expectedEnd: new Date(now + Math.min(d.durationHours, settings.visitor.maxVisitHours) * 3_600_000).toISOString(),
      // Visitor-book mode admits on registration; otherwise a stranger always waits for approval
      status: admit ? 'CHECKED_IN' : 'PENDING_APPROVAL',
      actualCheckIn: admit ? nowIso() : undefined,
      notes: d.notes || undefined,
      groupSize: 1,
      passToken: secureToken(),
      createdAt: nowIso(),
      createdBy: SELF_SERVICE_ACTOR,
      timeline: admit
        ? [event('REGISTERED', SELF_SERVICE_ACTOR, 'Self-registered at the entrance kiosk'), event('CHECKED_IN', SELF_SERVICE_ACTOR, 'Admitted on registration (visitor-book mode)')]
        : [event('REGISTERED', SELF_SERVICE_ACTOR, 'Self-registered at the entrance kiosk'), event('APPROVAL_REQUESTED', SELF_SERVICE_ACTOR)],
    };
    dispatch(ws.upsertVisitor(visitor));
    dispatch(ws.upsertVisit(visit));
    const name = `${visitor.firstName} ${visitor.lastName}`;
    const who = `${name}${visitor.company ? ` (${visitor.company})` : ''}`;
    if (admit) {
      dispatch(ws.addNotification({ id: uid('ntf'), userId: hostId, title: 'Your visitor has arrived', body: `${who} signed in at the ${facility.name} entrance to see you.`, kind: 'CHECK_IN', read: false, createdAt: nowIso(), link: `/app/visitors/${visitor.id}` }));
      dispatch(ws.addNotification({ id: uid('ntf'), userId: null, audience: 'ADMIN', title: 'Visitor signed in at entrance', body: `${who} signed in at ${facility.name}.`, kind: 'CHECK_IN', read: false, createdAt: nowIso(), link: '/app/inside' }));
    } else {
      dispatch(ws.addNotification({ id: uid('ntf'), userId: hostId, title: 'Visitor at reception needs approval', body: `${who} self-registered to see you.`, kind: 'APPROVAL', read: false, createdAt: nowIso(), link: '/app/approvals' }));
      dispatch(ws.addNotification({ id: uid('ntf'), userId: null, audience: 'ADMIN', title: 'Walk-in visitor waiting', body: `${name} self-registered at ${facility.name} and is waiting for approval.`, kind: 'WAITING', read: false, createdAt: nowIso(), link: '/app/approvals' }));
    }
    dispatch(ws.addAudit({ id: uid('log'), userId: SELF_SERVICE_ACTOR, organizationId: org.id, action: 'visitor.self_registered', entityType: 'Visit', entityId: visit.visitCode, description: `${name} self-registered at ${facility.name}`, ipAddress: 'demo-session', createdAt: nowIso() }));
    return { passToken: visit.passToken, duplicate: false };
  };

/** Demo implementation of the kiosk self check-in / sign-out endpoints (same matching rules). */
export const kioskDemo =
  (orgCode: string, facilityCode: string, kind: 'check-in' | 'check-out', lookup: KioskLookup): AppThunk<KioskResult> =>
  (dispatch, getState) => {
    const s = getState();
    const found = findSelfServiceFacility(s, orgCode, facilityCode);
    if (!found) throw new Error('This kiosk is not available.');
    const settings = settingsFor(s, found.org.id);
    if (kind === 'check-in' && !settings.selfService.selfCheckIn) throw new Error('Please check in at reception.');
    if (kind === 'check-out' && !settings.selfService.selfCheckOut) throw new Error('Please sign out at reception.');
    const token = lookup.token?.match(/([a-z0-9]{12,40})\/?$/i)?.[1];
    const digits = lookup.phone?.replace(/\D/g, '').slice(-10);
    if (!token && (!digits || digits.length < 10)) throw new Error('Enter your full mobile number');
    const since = Date.now() - 2 * 86_400_000;
    const statuses = kind === 'check-in' ? ['APPROVED', 'INVITED', 'PENDING_APPROVAL', 'CHECKED_IN'] : ['CHECKED_IN'];
    const visit = s.workspace.visits
      .filter((v) => v.facilityId === found.facility.id && statuses.includes(v.status))
      .filter((v) => (token ? v.passToken === token : Date.parse(v.expectedStart) > since && !!s.workspace.visitors.find((x) => x.id === v.visitorId)?.phone.replace(/\D/g, '').endsWith(digits!)))
      .sort((a, b) => a.expectedStart.localeCompare(b.expectedStart))[0];
    if (!visit) throw new Error(kind === 'check-in' ? 'We couldn’t find a visit for today. Please register as a new visitor or see reception.' : 'We couldn’t find a signed-in visit for this number.');
    const vis = s.workspace.visitors.find((x) => x.id === visit.visitorId)!;
    const host = s.workspace.users.find((u) => u.id === visit.hostUserId);
    const name = `${vis.firstName} ${vis.lastName.charAt(0)}.`;
    const full = `${vis.firstName} ${vis.lastName}`;
    if (kind === 'check-in') {
      if (visit.status === 'CHECKED_IN') return { result: 'ALREADY_IN', name, at: visit.actualCheckIn };
      if (visit.status === 'PENDING_APPROVAL') return { result: 'PENDING', name, host: host?.firstName };
      dispatch(ws.patchVisit({ id: visit.id, changes: { status: 'CHECKED_IN', actualCheckIn: nowIso() }, event: event('CHECKED_IN', SELF_SERVICE_ACTOR, 'Self check-in at entrance kiosk') }));
      dispatch(ws.addNotification({ id: uid('ntf'), userId: visit.hostUserId, title: 'Your visitor has arrived', body: `${full} checked in at the ${found.facility.name} entrance.`, kind: 'CHECK_IN', read: false, createdAt: nowIso(), link: `/app/visitors/${vis.id}` }));
      dispatch(ws.addAudit({ id: uid('log'), userId: SELF_SERVICE_ACTOR, organizationId: found.org.id, action: 'visit.checked_in', entityType: 'Visit', entityId: visit.visitCode, description: `${full} checked in at the entrance kiosk`, ipAddress: 'demo-session', createdAt: nowIso() }));
      return { result: 'CHECKED_IN', name, host: host?.firstName, passToken: visit.passToken };
    }
    dispatch(ws.patchVisit({ id: visit.id, changes: { status: 'CHECKED_OUT', actualCheckOut: nowIso() }, event: event('CHECKED_OUT', SELF_SERVICE_ACTOR, 'Signed out at entrance kiosk') }));
    if (settings.notifications.notifyHostOnCheckout) dispatch(ws.addNotification({ id: uid('ntf'), userId: visit.hostUserId, title: 'Visitor checked out', body: `${full} signed out at the entrance.`, kind: 'CHECK_OUT', read: false, createdAt: nowIso() }));
    dispatch(ws.addAudit({ id: uid('log'), userId: SELF_SERVICE_ACTOR, organizationId: found.org.id, action: 'visit.checked_out', entityType: 'Visit', entityId: visit.visitCode, description: `${full} signed out at the entrance kiosk`, ipAddress: 'demo-session', createdAt: nowIso() }));
    return { result: 'CHECKED_OUT', name };
  };

type StatusChange = { status: Visit['status']; eventType: VisitEventType; extra?: Partial<Visit> };

const transition =
  (visitId: string, change: StatusChange, note: string | undefined, live: () => Promise<Visit>, auditAction: string, verb: string): AppThunk<Promise<Visit>> =>
  async (dispatch, getState) => {
    const s = getState();
    if (!isDemo(s)) {
      const updated = await live();
      dispatch(ws.upsertVisit(updated));
      return updated;
    }
    const v = s.workspace.visits.find((x) => x.id === visitId);
    if (!v) throw new Error('Visit not found');
    dispatch(ws.patchVisit({ id: visitId, changes: { status: change.status, ...change.extra }, event: event(change.eventType, me(s).id, note) }));
    dispatch(audit(auditAction, 'Visit', v.visitCode, `${verb} ${visitorName(s, v.visitorId)}`));
    return getState().workspace.visits.find((x) => x.id === visitId)!;
  };

export const approveVisit =
  (visitId: string, comment?: string): AppThunk<Promise<Visit>> =>
  async (dispatch, getState) => {
    const v = await dispatch(transition(visitId, { status: 'APPROVED', eventType: 'APPROVED' }, comment, () => api.approvals.approve(visitId, comment), 'visit.approved', 'approved the visit of'));
    dispatch(notify({ userId: v.createdBy, title: 'Visit approved', body: `${visitorName(getState(), v.visitorId)} is cleared for entry.`, kind: 'APPROVED', link: `/app/visits/${v.id}/pass` }));
    return v;
  };

export const rejectVisit =
  (visitId: string, reason: string): AppThunk<Promise<Visit>> =>
  async (dispatch, getState) => {
    const v = await dispatch(transition(visitId, { status: 'REJECTED', eventType: 'REJECTED', extra: { rejectionReason: reason } }, reason, () => api.approvals.reject(visitId, reason), 'visit.rejected', 'rejected the visit of'));
    dispatch(notify({ userId: v.createdBy, title: 'Visit rejected', body: `${visitorName(getState(), v.visitorId)}: ${reason}`, kind: 'REJECTED' }));
    return v;
  };

export const requestVisitInfo =
  (visitId: string, message: string): AppThunk<Promise<Visit>> =>
  async (dispatch, getState) => {
    const s = getState();
    if (!isDemo(s)) {
      const v = await api.approvals.requestInfo(visitId, message);
      dispatch(ws.upsertVisit(v));
      return v;
    }
    const v = s.workspace.visits.find((x) => x.id === visitId)!;
    dispatch(ws.patchVisit({ id: visitId, changes: {}, event: event('INFO_REQUESTED', me(s).id, message) }));
    dispatch(notify({ userId: v.createdBy, title: 'More information requested', body: message, kind: 'APPROVAL', link: `/app/visitors/${v.visitorId}` }));
    dispatch(audit('visit.info_requested', 'Visit', v.visitCode, `requested more information for ${visitorName(s, v.visitorId)}`));
    return getState().workspace.visits.find((x) => x.id === visitId)!;
  };

export const checkInVisit =
  (visitId: string): AppThunk<Promise<Visit>> =>
  async (dispatch, getState) => {
    const at = nowIso();
    const v = await dispatch(
      transition(visitId, { status: 'CHECKED_IN', eventType: 'CHECKED_IN', extra: { actualCheckIn: at, checkInBy: me(getState()).id } }, undefined, () => api.desk.checkIn(visitId), 'visit.checked_in', 'checked in'),
    );
    dispatch(notify({ userId: v.hostUserId, title: 'Your visitor has arrived', body: `${visitorName(getState(), v.visitorId)} checked in at reception.`, kind: 'CHECK_IN', link: `/app/visitors/${v.visitorId}` }));
    return v;
  };

export const checkOutVisit =
  (visitId: string, note?: string): AppThunk<Promise<Visit>> =>
  async (dispatch, getState) => {
    const v = await dispatch(
      transition(visitId, { status: 'CHECKED_OUT', eventType: 'CHECKED_OUT', extra: { actualCheckOut: nowIso(), checkOutBy: me(getState()).id } }, note, () => api.desk.checkOut(visitId, note), 'visit.checked_out', 'checked out'),
    );
    if (settingsFor(getState(), v.organizationId).notifications.notifyHostOnCheckout) {
      dispatch(notify({ userId: v.hostUserId, title: 'Visitor checked out', body: `${visitorName(getState(), v.visitorId)} has left the premises.`, kind: 'CHECK_OUT' }));
    }
    return v;
  };

export const cancelVisit = (visitId: string, reason: string) =>
  transition(visitId, { status: 'CANCELLED', eventType: 'CANCELLED' }, reason, () => api.visits.setStatus(visitId, 'CANCELLED', reason), 'visit.cancelled', 'cancelled the visit of');

export const markNoShow = (visitId: string) =>
  transition(visitId, { status: 'NO_SHOW', eventType: 'NO_SHOW' }, undefined, () => api.visits.setStatus(visitId, 'NO_SHOW'), 'visit.no_show', 'marked as no-show:');

export const forceCheckOut = (visitId: string, reason: string) =>
  transition(visitId, { status: 'CHECKED_OUT', eventType: 'CHECKED_OUT', extra: { actualCheckOut: nowIso() } }, `Forced: ${reason}`, () => api.desk.checkOut(visitId, `Forced: ${reason}`), 'visit.force_checkout', 'force checked out');

export const extendVisit =
  (visitId: string, minutes: number): AppThunk<Promise<Visit>> =>
  async (dispatch, getState) => {
    const s = getState();
    const v = s.workspace.visits.find((x) => x.id === visitId)!;
    const expectedEnd = new Date(Date.parse(v.expectedEnd) + minutes * 60_000).toISOString();
    if (!isDemo(s)) {
      const u = await api.visits.update(visitId, { expectedEnd });
      dispatch(ws.upsertVisit(u));
      return u;
    }
    dispatch(ws.patchVisit({ id: visitId, changes: { expectedEnd }, event: event('EXTENDED', me(s).id, `Extended by ${minutes} minutes`) }));
    dispatch(audit('visit.extended', 'Visit', v.visitCode, `extended the visit of ${visitorName(s, v.visitorId)} by ${minutes}m`));
    return getState().workspace.visits.find((x) => x.id === visitId)!;
  };

export const rescheduleVisit =
  (visitId: string, expectedStart: string, expectedEnd: string): AppThunk<Promise<Visit>> =>
  async (dispatch, getState) => {
    const s = getState();
    if (!isDemo(s)) {
      const u = await api.visits.update(visitId, { expectedStart, expectedEnd });
      dispatch(ws.upsertVisit(u));
      return u;
    }
    const v = s.workspace.visits.find((x) => x.id === visitId)!;
    const status = v.status === 'EXPIRED' || v.status === 'NO_SHOW' ? 'APPROVED' : v.status;
    dispatch(ws.patchVisit({ id: visitId, changes: { expectedStart, expectedEnd, status }, event: event('RESCHEDULED', me(s).id, new Date(expectedStart).toLocaleString()) }));
    dispatch(audit('visit.rescheduled', 'Visit', v.visitCode, `rescheduled the visit of ${visitorName(s, v.visitorId)}`));
    return getState().workspace.visits.find((x) => x.id === visitId)!;
  };

export const updateVisitor =
  (visitor: Visitor, photoBlob?: Blob | null): AppThunk<Promise<Visitor>> =>
  async (dispatch, getState) => {
    if (!isDemo(getState())) {
      const saved = await api.visitors.update(visitor.id, visitor);
      if (photoBlob) saved.photoUrl = (await api.visitors.uploadPhoto(visitor.id, photoBlob)).photoUrl;
      dispatch(ws.upsertVisitor(saved));
      return saved;
    }
    dispatch(ws.upsertVisitor(visitor));
    dispatch(audit('visitor.updated', 'Visitor', visitor.visitorCode, `updated visitor ${visitor.firstName} ${visitor.lastName}`));
    return visitor;
  };

export const archiveVisitors =
  (ids: string[], archived = true): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    const s = getState();
    for (const id of ids) {
      const v = s.workspace.visitors.find((x) => x.id === id);
      if (!v) continue;
      const next = { ...v, archived };
      if (!isDemo(s)) dispatch(ws.upsertVisitor(await api.visitors.update(id, { archived })));
      else dispatch(ws.upsertVisitor(next));
    }
    dispatch(audit(archived ? 'visitor.archived' : 'visitor.restored', 'Visitor', ids.join(','), `${archived ? 'archived' : 'restored'} ${ids.length} visitor record(s)`));
  };

export const deleteVisitors =
  (ids: string[]): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    const s = getState();
    for (const id of ids) {
      if (!isDemo(s)) await api.visitors.remove(id);
      dispatch(ws.removeVisitor(id));
    }
    dispatch(audit('visitor.deleted', 'Visitor', ids.join(','), `permanently deleted ${ids.length} visitor record(s) and their visits`));
  };

export const reportIncident =
  (input: Omit<Incident, 'id' | 'createdAt' | 'reportedBy'>): AppThunk<Promise<Incident>> =>
  async (dispatch, getState) => {
    const s = getState();
    const inc = isDemo(s) ? { ...input, id: uid('inc'), createdAt: nowIso(), reportedBy: me(s).id } : await api.desk.incident(input);
    dispatch(ws.addIncident(inc));
    if (isDemo(s)) {
      dispatch(ws.patchVisit({ id: input.visitId, changes: {}, event: event('INCIDENT', me(s).id, input.description) }));
      dispatch(audit('incident.reported', 'Incident', inc.id, `reported a ${input.severity.toLowerCase()} severity incident`));
    }
    return inc;
  };

/* ───────────────────────────── Administration ───────────────────────────── */

export const saveUser =
  (user: User): AppThunk<Promise<User>> =>
  async (dispatch, getState) => {
    const s = getState();
    const isNew = user.id.startsWith('new_');
    if (!isDemo(s)) {
      const saved = isNew ? await api.users.create(user) : await api.users.update(user.id, user);
      dispatch(ws.upsertUser(saved));
      return saved;
    }
    const saved = isNew ? { ...user, id: uid('u'), createdAt: nowIso() } : user;
    dispatch(ws.upsertUser(saved));
    dispatch(audit(isNew ? 'user.created' : 'user.updated', 'User', saved.id, `${isNew ? 'created' : 'updated'} user ${saved.firstName} ${saved.lastName}`));
    return saved;
  };

export const setUserStatus =
  (id: string, status: EntityStatus): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    const s = getState();
    if (!isDemo(s)) {
      dispatch(ws.upsertUser(await api.users.setStatus(id, status)));
      return;
    }
    const u = s.workspace.users.find((x) => x.id === id)!;
    dispatch(ws.setUserStatus({ id, status }));
    dispatch(audit(`user.${status.toLowerCase()}`, 'User', id, `set ${u.firstName} ${u.lastName} to ${status.toLowerCase()}`));
  };

export const resetUserPassword =
  (id: string): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    const s = getState();
    if (!isDemo(s)) return api.users.resetPassword(id);
    const u = s.workspace.users.find((x) => x.id === id)!;
    dispatch(audit('user.password_reset', 'User', id, `sent a password reset link to ${u.email}`));
  };

export const saveDepartment =
  (d: Department): AppThunk<Promise<Department>> =>
  async (dispatch, getState) => {
    const s = getState();
    const saved = isDemo(s) ? (d.id.startsWith('new_') ? { ...d, id: uid('dep') } : d) : await api.departments.save(d);
    dispatch(ws.upsertDepartment(saved));
    dispatch(audit(d.id.startsWith('new_') ? 'department.created' : 'department.updated', 'Department', saved.id, `saved department ${saved.name}`));
    return saved;
  };

export const deleteDepartment =
  (id: string): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    const s = getState();
    if (!isDemo(s)) await api.departments.remove(id);
    const d = s.workspace.departments.find((x) => x.id === id);
    dispatch(ws.removeDepartment(id));
    dispatch(audit('department.deleted', 'Department', id, `deleted department ${d?.name ?? id}`));
  };

export const saveOrganization =
  (o: Organization): AppThunk<Promise<Organization>> =>
  async (dispatch, getState) => {
    const s = getState();
    const isNew = o.id.startsWith('new_');
    const saved = isDemo(s) ? (isNew ? { ...o, id: uid('org'), createdAt: nowIso() } : o) : await api.organizations.save(o);
    dispatch(ws.upsertOrganization(saved));
    if (isNew && isDemo(s)) dispatch(ws.updateSettings({ orgId: saved.id, settings: DEFAULT_ORG_SETTINGS }));
    dispatch(audit(isNew ? 'organization.created' : 'organization.updated', 'Organization', saved.id, `${isNew ? 'created' : 'updated'} organization ${saved.name}`));
    return saved;
  };

export const setOrganizationStatus =
  (id: string, status: EntityStatus): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    const s = getState();
    const o = s.workspace.organizations.find((x) => x.id === id)!;
    const saved = isDemo(s) ? { ...o, status } : await api.organizations.setStatus(id, status);
    dispatch(ws.upsertOrganization(saved));
    dispatch(audit(`organization.${status === 'ACTIVE' ? 'activated' : 'suspended'}`, 'Organization', id, `${status === 'ACTIVE' ? 'activated' : 'suspended'} organization ${o.name}`));
  };

export const deleteOrganization =
  (id: string): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    const s = getState();
    const o = s.workspace.organizations.find((x) => x.id === id)!;
    if (!isDemo(s)) await api.organizations.remove(id);
    dispatch(ws.removeOrganization(id));
    dispatch(audit('organization.deleted', 'Organization', id, `deleted organization ${o.name} and all its data`));
  };

export const saveFacility =
  (f: Facility): AppThunk<Promise<Facility>> =>
  async (dispatch, getState) => {
    const s = getState();
    const isNew = f.id.startsWith('new_');
    const saved = isDemo(s) ? (isNew ? { ...f, id: uid('fac'), createdAt: nowIso() } : f) : await api.facilities.save(f);
    dispatch(ws.upsertFacility(saved));
    dispatch(audit(isNew ? 'facility.created' : 'facility.updated', 'Facility', saved.id, `saved facility ${saved.name}`));
    return saved;
  };

export const saveSettings =
  (orgId: string, settings: OrgSettings, section: string): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    const s = getState();
    const saved = isDemo(s) ? settings : await api.settings.save(settings);
    dispatch(ws.updateSettings({ orgId, settings: saved }));
    dispatch(audit('settings.updated', 'Settings', section, `updated ${section} settings`));
  };

export const saveRole =
  (role: RoleDefinition): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    const s = getState();
    const saved = isDemo(s) ? role : await api.roles.save(role);
    dispatch(ws.upsertRole(saved));
    dispatch(audit('role.updated', 'Role', role.id, `updated permissions for role ${role.name}`));
  };

export const deleteRole =
  (id: string): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    const s = getState();
    if (s.workspace.users.some((u) => u.role === id)) throw new Error('Reassign users before deleting this role.');
    if (!isDemo(s)) await api.roles.remove(id);
    dispatch(ws.removeRole(id));
    dispatch(audit('role.deleted', 'Role', id, `deleted role ${id}`));
  };

export const savePlatformSettings =
  (settings: PlatformSettings, section: string): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    const saved = isDemo(getState()) ? settings : await api.platform.saveSettings(settings);
    dispatch(ws.updatePlatformSettings(saved));
    dispatch(audit('platform.settings_updated', 'PlatformSettings', section, `updated platform ${section} settings`));
  };

export const markNotificationsRead =
  (ids: string[] | 'all'): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    if (!isDemo(getState())) await api.notifications.markRead(ids);
    dispatch(ws.markNotificationsRead(ids));
  };
