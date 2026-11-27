import { configureStore } from '@reduxjs/toolkit';
import { describe, expect, it, vi } from 'vitest';
import workspace from '@/app/store/workspaceSlice';
import session from '@/app/store/sessionSlice';
import ui from '@/app/store/uiSlice';
import { selectCan, selectPendingApprovals, selectScopedVisits } from '@/app/store/selectors';
import { GUEST_NAVIGATION, guestPersonaFor, NAVIGATION } from '@/app/config/navigation';
import { approveVisit, checkInVisit, checkOutVisit, enterGuestArea, exitDemo, kioskDemo, registerVisit, resetDemoData, selfRegisterDemo, startDemo, startGuest, switchDemoRole } from '@/services/actions';
import { configureHttp, request } from '@/services/api/http';
import { createDemoDataset } from './data/demoDataset';
import { exportCsv } from '@/utils/export';

const makeStore = () => configureStore({ reducer: { workspace, session, ui }, middleware: (g) => g({ serializableCheck: false, immutableCheck: false }) });

describe('demo dataset', () => {
  const d = createDemoDataset();
  it('meets the sample-data requirements', () => {
    expect(d.visitors.filter((v) => v.organizationId === 'org_nwt').length).toBeGreaterThanOrEqual(50);
    expect(d.users.length).toBeGreaterThanOrEqual(10);
    expect(d.organizations.length).toBeGreaterThanOrEqual(2);
    expect(d.facilities.length).toBeGreaterThanOrEqual(2);
    expect(d.departments.length).toBeGreaterThanOrEqual(3);
    for (const s of ['CHECKED_IN', 'CHECKED_OUT', 'PENDING_APPROVAL', 'REJECTED', 'APPROVED', 'NO_SHOW'] as const) expect(d.visits.some((v) => v.status === s)).toBe(true);
  });
  it('never has timeline events in the future', () => {
    const now = Date.now() + 1000;
    expect(d.visits.every((v) => v.timeline.every((e) => Date.parse(e.at) <= now))).toBe(true);
  });
  it('never has the same visitor checked in twice', () => {
    const inside = d.visits.filter((v) => v.status === 'CHECKED_IN').map((v) => v.visitorId);
    expect(new Set(inside).size).toBe(inside.length);
  });
  it('is deterministic across resets', () => {
    const a = createDemoDataset(1_700_000_000_000);
    const b = createDemoDataset(1_700_000_000_000);
    expect(a.visits.map((v) => v.visitCode)).toEqual(b.visits.map((v) => v.visitCode));
  });
});

describe('demo isolation', () => {
  it('blocks API calls while demo mode is active', async () => {
    const store = makeStore();
    store.dispatch(startDemo('ADMIN'));
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    configureHttp({ getToken: () => null, isDemo: () => store.getState().session.mode === 'demo', onToken: () => {}, onSessionExpired: () => {} });
    await expect(request('/visitors')).rejects.toMatchObject({ code: 'DEMO_MODE' });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('exiting the demo clears all demo data', () => {
    const store = makeStore();
    store.dispatch(startDemo('USER'));
    expect(store.getState().workspace.visits.length).toBeGreaterThan(0);
    store.dispatch(exitDemo());
    expect(store.getState().workspace.visits).toHaveLength(0);
    expect(store.getState().session.user).toBeNull();
  });
});

describe('role scoping & permissions', () => {
  it('users only see visits they host or created; admins see the organization', () => {
    const store = makeStore();
    store.dispatch(startDemo('USER'));
    const mine = selectScopedVisits(store.getState());
    expect(mine.every((v) => v.hostUserId === 'u_priya' || v.createdBy === 'u_priya')).toBe(true);
    store.dispatch(switchDemoRole('ADMIN'));
    const org = selectScopedVisits(store.getState());
    expect(org.length).toBeGreaterThan(mine.length);
    expect(org.every((v) => v.organizationId === 'org_nwt')).toBe(true);
  });

  it('applies role permissions', () => {
    const store = makeStore();
    store.dispatch(startDemo('USER'));
    expect(selectCan('users:view')(store.getState())).toBe(false);
    expect(selectCan('visitors:create')(store.getState())).toBe(true);
    store.dispatch(switchDemoRole('ADMIN'));
    expect(selectCan('checkin:create')(store.getState())).toBe(true);
    expect(selectCan('roles:edit')(store.getState())).toBe(false);
  });
});

describe('guest access', () => {
  it('opens every area: the persona follows the area and guest access is kept', () => {
    const store = makeStore();
    store.dispatch(startGuest());
    expect(store.getState().session).toMatchObject({ mode: 'demo', guest: true, user: { id: 'u_vikram', baseRole: 'ADMIN' } });
    expect(selectCan('reports:view')(store.getState())).toBe(true);

    store.dispatch(enterGuestArea('SUPER_ADMIN'));
    expect(store.getState().session).toMatchObject({ guest: true, user: { id: 'u_aditi', baseRole: 'SUPER_ADMIN' } });
    expect(selectCan('roles:edit')(store.getState())).toBe(true);
    expect(new Set(selectScopedVisits(store.getState()).map((v) => v.organizationId)).size).toBeGreaterThan(1);

    store.dispatch(enterGuestArea('ADMIN'));
    expect(selectScopedVisits(store.getState()).every((v) => v.organizationId === 'org_nwt')).toBe(true);
  });

  it('lists every workspace and platform screen exactly once', () => {
    const targets = GUEST_NAVIGATION.map((i) => i.to);
    expect(new Set(targets).size).toBe(targets.length);
    expect(new Set(GUEST_NAVIGATION.map((i) => i.label)).size).toBe(GUEST_NAVIGATION.length);
    for (const item of [...NAVIGATION.USER, ...NAVIGATION.ADMIN, ...NAVIGATION.SUPER_ADMIN]) expect(targets).toContain(item.to);
    expect(guestPersonaFor(['USER', 'ADMIN'])).toBe('ADMIN');
    expect(guestPersonaFor(['SUPER_ADMIN'])).toBe('SUPER_ADMIN');
  });

  it('keeps demo changes when a guest starts, and ends when one role is chosen', async () => {
    const store = makeStore();
    store.dispatch(startDemo('ADMIN'));
    const v = store.getState().workspace.visits.find((x) => x.status === 'CHECKED_IN' && x.organizationId === 'org_nwt')!;
    await store.dispatch(checkOutVisit(v.id));
    store.dispatch(startGuest());
    expect(store.getState().workspace.visits.find((x) => x.id === v.id)!.status).toBe('CHECKED_OUT');

    store.dispatch(switchDemoRole('USER'));
    expect(store.getState().session.guest).toBe(false);
    store.dispatch(enterGuestArea('SUPER_ADMIN')); // no effect outside a guest session
    expect(store.getState().session.user!.baseRole).toBe('USER');
  });

  it('survives a demo data reset and is cleared on exit', () => {
    const store = makeStore();
    store.dispatch(startGuest());
    store.dispatch(enterGuestArea('SUPER_ADMIN'));
    store.dispatch(resetDemoData());
    expect(store.getState().session).toMatchObject({ guest: true, user: { baseRole: 'SUPER_ADMIN' } });
    store.dispatch(exitDemo());
    expect(store.getState().session).toMatchObject({ guest: false, user: null });
  });
});

describe('visit workflow (demo)', () => {
  it('register → pending → approve → check in → check out', async () => {
    const store = makeStore();
    store.dispatch(startDemo('ADMIN'));
    const start = new Date(Date.now() + 30 * 60_000).toISOString();
    const end = new Date(Date.now() + 90 * 60_000).toISOString();
    const { visit } = await store.dispatch(
      registerVisit({
        visitor: { firstName: 'Kavita', lastName: 'Joshi', gender: 'FEMALE', phone: '+91 98765 43210', visitorType: 'VENDOR', photoUrl: 'data:image/jpeg;base64,xx' },
        visit: { hostUserId: 'u_priya', departmentId: 'dep_eng', purpose: 'MEETING', expectedStart: start, expectedEnd: end, groupSize: 1 },
      }),
    );
    expect(visit.status).toBe('PENDING_APPROVAL');
    expect(visit.passToken).toMatch(/^[a-z2-9]{22}$/);

    store.dispatch(switchDemoRole('USER'));
    expect(selectPendingApprovals(store.getState()).some((v) => v.id === visit.id)).toBe(true);
    expect(store.getState().workspace.notifications.some((n) => n.userId === 'u_priya' && n.title === 'Approval required')).toBe(true);
    await store.dispatch(approveVisit(visit.id));

    store.dispatch(switchDemoRole('ADMIN'));
    const inV = await store.dispatch(checkInVisit(visit.id));
    expect(inV.status).toBe('CHECKED_IN');
    expect(inV.actualCheckIn).toBeTruthy();
    const outV = await store.dispatch(checkOutVisit(visit.id));
    expect(outV.status).toBe('CHECKED_OUT');
    expect(outV.timeline.map((e) => e.type)).toEqual(['REGISTERED', 'APPROVAL_REQUESTED', 'APPROVED', 'CHECKED_IN', 'CHECKED_OUT']);
    expect(store.getState().workspace.auditLogs[0].action).toBe('visit.checked_out');

    store.dispatch(resetDemoData());
    expect(store.getState().workspace.visits.some((v) => v.id === visit.id)).toBe(false);
  });
});

describe('visitor self-registration (walk-in)', () => {
  const data = { firstName: 'Meena', lastName: 'Iyer', phone: '+91 90000 11223', gender: 'FEMALE' as const, visitorType: 'DELIVERY' as const, purpose: 'DELIVERY' as const, hostUserId: 'u_priya', durationHours: 1, consent: true as const };

  it('is always pending approval — even for types that staff registrations auto-approve', () => {
    const store = makeStore();
    store.dispatch(startDemo('ADMIN'));
    const r = store.dispatch(selfRegisterDemo('NWT', 'PNQ-HQ', data));
    const v = store.getState().workspace.visits.find((x) => x.passToken === r.passToken)!;
    expect(v.status).toBe('PENDING_APPROVAL');
    expect(v.createdBy).toBe('self-service');
    expect(store.getState().workspace.notifications.some((n) => n.userId === 'u_priya' && /needs approval/.test(n.title))).toBe(true);
  });

  it('returns the existing pass for a repeat submission the same day', () => {
    const store = makeStore();
    store.dispatch(startDemo('ADMIN'));
    const a = store.dispatch(selfRegisterDemo('NWT', 'PNQ-HQ', data));
    const b = store.dispatch(selfRegisterDemo('NWT', 'PNQ-HQ', { ...data, phone: '90000 11223' }));
    expect(b.duplicate).toBe(true);
    expect(b.passToken).toBe(a.passToken);
  });

  it('routes "I don\'t know who I\'m meeting" to the department head', () => {
    const store = makeStore();
    store.dispatch(startDemo('ADMIN'));
    const r = store.dispatch(selfRegisterDemo('NWT', 'PNQ-HQ', { ...data, phone: '+91 91111 22222', hostUserId: undefined, departmentId: 'dep_fin' }));
    expect(store.getState().workspace.visits.find((x) => x.passToken === r.passToken)!.hostUserId).toBe('u_karan');
  });

  it('is refused when self-service is disabled or the organization is suspended', () => {
    const store = makeStore();
    store.dispatch(startDemo('ADMIN'));
    expect(() => store.dispatch(selfRegisterDemo('IRV', 'AMD-01', data))).toThrow();
    const s = store.getState().workspace.settings.org_nwt;
    store.dispatch({ type: 'workspace/updateSettings', payload: { orgId: 'org_nwt', settings: { ...s, selfService: { ...s.selfService, enabled: false } } } });
    expect(() => store.dispatch(selfRegisterDemo('NWT', 'PNQ-HQ', { ...data, phone: '+91 93333 44444' }))).toThrow(/not available/);
  });
});

describe('entrance kiosk (visitor-book replacement)', () => {
  const phoneOf = (store: ReturnType<typeof makeStore>, visitorId: string) => store.getState().workspace.visitors.find((v) => v.id === visitorId)!.phone;

  it('lets an approved visitor check themselves in and notifies the host', () => {
    const store = makeStore();
    store.dispatch(startDemo('ADMIN'));
    const v = store.getState().workspace.visits.find((x) => x.status === 'APPROVED' && x.facilityId === 'fac_pune' && new Date(x.expectedStart).toDateString() === new Date().toDateString())!;
    const r = store.dispatch(kioskDemo('NWT', 'PNQ-HQ', 'check-in', { token: `https://x/pass/${v.passToken}` }));
    expect(r.result).toBe('CHECKED_IN');
    expect(r.name).toMatch(/^\S+ \S\.$/); // first name + initial only
    const after = store.getState().workspace.visits.find((x) => x.id === v.id)!;
    expect(after.status).toBe('CHECKED_IN');
    expect(store.getState().workspace.notifications.some((n) => n.userId === v.hostUserId && n.title === 'Your visitor has arrived')).toBe(true);
  });

  it('does not admit a visitor who is still waiting for approval', () => {
    const store = makeStore();
    store.dispatch(startDemo('ADMIN'));
    const { passToken } = store.dispatch(selfRegisterDemo('NWT', 'PNQ-HQ', { firstName: 'A', lastName: 'B', phone: '+91 95555 66666', gender: 'MALE', visitorType: 'GUEST', purpose: 'MEETING', hostUserId: 'u_priya', durationHours: 1, consent: true }));
    expect(store.dispatch(kioskDemo('NWT', 'PNQ-HQ', 'check-in', { token: passToken })).result).toBe('PENDING');
  });

  it('signs a visitor out by mobile number', () => {
    const store = makeStore();
    store.dispatch(startDemo('ADMIN'));
    const v = store.getState().workspace.visits.find((x) => x.status === 'CHECKED_IN' && x.facilityId === 'fac_pune')!;
    const r = store.dispatch(kioskDemo('NWT', 'PNQ-HQ', 'check-out', { phone: phoneOf(store, v.visitorId) }));
    expect(r.result).toBe('CHECKED_OUT');
    expect(store.getState().workspace.visits.find((x) => x.id === v.id)!.actualCheckOut).toBeTruthy();
    expect(() => store.dispatch(kioskDemo('NWT', 'PNQ-HQ', 'check-out', { phone: '123' }))).toThrow(/full mobile number/);
  });

  it('visitor-book mode admits walk-ins immediately', () => {
    const store = makeStore();
    store.dispatch(startDemo('ADMIN'));
    const s = store.getState().workspace.settings.org_nwt;
    store.dispatch({ type: 'workspace/updateSettings', payload: { orgId: 'org_nwt', settings: { ...s, selfService: { ...s.selfService, admitWithoutApproval: true } } } });
    const { passToken } = store.dispatch(selfRegisterDemo('NWT', 'PNQ-HQ', { firstName: 'Ravi', lastName: 'K', phone: '+91 97777 88888', gender: 'MALE', visitorType: 'GUEST', purpose: 'MEETING', hostUserId: 'u_priya', durationHours: 1, consent: true }));
    const v = store.getState().workspace.visits.find((x) => x.passToken === passToken)!;
    expect(v.status).toBe('CHECKED_IN');
    expect(v.actualCheckIn).toBeTruthy();
  });
});

describe('exports', () => {
  it('neutralises spreadsheet formula injection', async () => {
    let captured = '';
    const OrigBlob = globalThis.Blob;
    globalThis.Blob = class extends OrigBlob {
      constructor(parts: BlobPart[], opts?: BlobPropertyBag) {
        super(parts, opts);
        captured = String(parts[0]);
      }
    } as typeof Blob;
    URL.createObjectURL = () => 'blob:x';
    URL.revokeObjectURL = () => {};
    HTMLAnchorElement.prototype.click = () => {};
    exportCsv([{ Name: '=HYPERLINK("http://evil")', Company: 'Acme' }], 'x');
    globalThis.Blob = OrigBlob;
    expect(captured).toContain(`"'=HYPERLINK`);
  });
});
