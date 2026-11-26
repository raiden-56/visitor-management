import { describe, expect, it } from 'vitest';
import { DEFAULT_ORG_SETTINGS } from '@/features/settings/defaultSettings';
import { canCheckIn, decideInitialStatus, formatDuration, isEntryValid, parsePassToken, ticketStateOf, visitDurationMinutes } from './domain';

const H = 3_600_000;
const iso = (ms: number) => new Date(ms).toISOString();

describe('approval policy', () => {
  it('requires approval when reception registers a vendor for a host', () => {
    expect(decideInitialStatus(DEFAULT_ORG_SETTINGS, { visitorType: 'VENDOR', createdBy: 'reception', hostUserId: 'host', isInvitation: false }).status).toBe('PENDING_APPROVAL');
  });
  it('pre-approves visits registered by the host themselves', () => {
    expect(decideInitialStatus(DEFAULT_ORG_SETTINGS, { visitorType: 'CLIENT', createdBy: 'host', hostUserId: 'host', isInvitation: false }).status).toBe('APPROVED');
  });
  it('auto-approves delivery personnel by policy', () => {
    expect(decideInitialStatus(DEFAULT_ORG_SETTINGS, { visitorType: 'DELIVERY', createdBy: 'r', hostUserId: 'h', isInvitation: true }).status).toBe('INVITED');
  });
});

describe('pass state', () => {
  const now = new Date();
  it('never treats a pending visit as a valid entry pass', () => {
    const s = ticketStateOf({ status: 'PENDING_APPROVAL', expectedStart: iso(now.getTime() + H), expectedEnd: iso(now.getTime() + 2 * H) }, now);
    expect(s).toBe('PENDING');
    expect(isEntryValid(s)).toBe(false);
  });
  it('marks approved visits today as ready for check-in', () => {
    expect(ticketStateOf({ status: 'APPROVED', expectedStart: iso(now.getTime()), expectedEnd: iso(now.getTime() + H) }, now)).toBe('READY');
  });
  it('expires approved passes whose window has passed', () => {
    expect(ticketStateOf({ status: 'APPROVED', expectedStart: iso(now.getTime() - 5 * H), expectedEnd: iso(now.getTime() - 4 * H) }, now)).toBe('EXPIRED');
  });
  it.each([['REJECTED', 'REJECTED'], ['CANCELLED', 'CANCELLED'], ['CHECKED_OUT', 'CHECKED_OUT'], ['NO_SHOW', 'EXPIRED']] as const)('%s → %s', (status, state) => {
    expect(ticketStateOf({ status, expectedStart: iso(now.getTime()), expectedEnd: iso(now.getTime() + H) }, now)).toBe(state);
  });
});

describe('desk rules', () => {
  it('only approved or invited visits can be checked in', () => {
    const end = iso(Date.now() + H);
    expect(canCheckIn({ status: 'APPROVED', expectedEnd: end })).toBe(true);
    expect(canCheckIn({ status: 'PENDING_APPROVAL', expectedEnd: end })).toBe(false);
    expect(canCheckIn({ status: 'CHECKED_IN', expectedEnd: end })).toBe(false);
  });
  it('computes durations', () => {
    expect(visitDurationMinutes({ actualCheckIn: iso(0), actualCheckOut: iso(95 * 60_000) })).toBe(95);
    expect(formatDuration(95)).toBe('1h 35m');
    expect(formatDuration(null)).toBe('—');
  });
});

describe('QR parsing', () => {
  it('accepts pass URLs and bare tokens, rejects anything else', () => {
    expect(parsePassToken('https://gateflow.app/pass/abcdefghijkmnpqrstuvwx')).toBe('abcdefghijkmnpqrstuvwx');
    expect(parsePassToken('abcdefghijkmnpqr')).toBe('abcdefghijkmnpqr');
    expect(parsePassToken('javascript:alert(1)')).toBeNull();
  });
});
