import type { OrgSettings, Visit, VisitStatus, VisitorType } from '@/types';

/** Decide the starting status of a new visit from the organization's approval policy. */
export function decideInitialStatus(
  settings: OrgSettings,
  input: { visitorType: VisitorType; createdBy: string; hostUserId: string; isInvitation: boolean },
): { status: VisitStatus; reason: string } {
  const { mode, autoApproveTypes, hostSelfApprove } = settings.approval;
  const hostIsCreator = input.createdBy === input.hostUserId;

  if (mode === 'NONE') {
    return { status: input.isInvitation ? 'INVITED' : 'APPROVED', reason: 'Approval is not required by organization policy' };
  }
  if (mode === 'POLICY') {
    if (autoApproveTypes.includes(input.visitorType)) {
      return { status: input.isInvitation ? 'INVITED' : 'APPROVED', reason: 'Auto-approved for this visitor type' };
    }
    if (hostSelfApprove && hostIsCreator) {
      return { status: input.isInvitation ? 'INVITED' : 'APPROVED', reason: 'Registered by the host — pre-approved' };
    }
  }
  return { status: 'PENDING_APPROVAL', reason: 'Requires approval from the host' };
}

export type TicketState =
  | 'PENDING'
  | 'APPROVED'
  | 'READY'
  | 'CHECKED_IN'
  | 'CHECKED_OUT'
  | 'REJECTED'
  | 'EXPIRED'
  | 'CANCELLED';

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** Map a visit to the visual state of its pass. */
export function ticketStateOf(visit: Pick<Visit, 'status' | 'expectedStart' | 'expectedEnd'>, now = new Date()): TicketState {
  switch (visit.status) {
    case 'PENDING_APPROVAL':
      return Date.parse(visit.expectedEnd) < now.getTime() ? 'EXPIRED' : 'PENDING';
    case 'INVITED':
    case 'APPROVED':
      if (Date.parse(visit.expectedEnd) < now.getTime()) return 'EXPIRED';
      return sameDay(new Date(visit.expectedStart), now) ? 'READY' : 'APPROVED';
    case 'CHECKED_IN':
      return 'CHECKED_IN';
    case 'CHECKED_OUT':
      return 'CHECKED_OUT';
    case 'REJECTED':
      return 'REJECTED';
    case 'CANCELLED':
      return 'CANCELLED';
    case 'NO_SHOW':
    case 'EXPIRED':
      return 'EXPIRED';
  }
}

/** Is a pass in a state that grants entry? Never true before approval. */
export const isEntryValid = (state: TicketState) => state === 'APPROVED' || state === 'READY' || state === 'CHECKED_IN';

export const canCheckIn = (v: Pick<Visit, 'status' | 'expectedEnd'>, now = Date.now()) =>
  (v.status === 'APPROVED' || v.status === 'INVITED') && Date.parse(v.expectedEnd) > now - 4 * 3_600_000;

export const canCheckOut = (v: Pick<Visit, 'status'>) => v.status === 'CHECKED_IN';
export const canApprove = (v: Pick<Visit, 'status'>) => v.status === 'PENDING_APPROVAL';
export const canCancel = (v: Pick<Visit, 'status'>) => ['INVITED', 'PENDING_APPROVAL', 'APPROVED'].includes(v.status);

/** Minutes between check-in and check-out (or now if still inside). */
export function visitDurationMinutes(v: Pick<Visit, 'actualCheckIn' | 'actualCheckOut'>, now = Date.now()): number | null {
  if (!v.actualCheckIn) return null;
  const end = v.actualCheckOut ? Date.parse(v.actualCheckOut) : now;
  return Math.max(0, Math.round((end - Date.parse(v.actualCheckIn)) / 60_000));
}

export function formatDuration(mins: number | null): string {
  if (mins == null) return '—';
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** Parse a pass token from raw QR text — accepts full pass URLs or bare tokens. */
export function parsePassToken(raw: string): string | null {
  const text = raw.trim();
  const m = text.match(/\/pass\/([a-z0-9]{12,40})/i);
  if (m) return m[1];
  if (/^[a-z0-9]{12,40}$/i.test(text)) return text;
  return null;
}
