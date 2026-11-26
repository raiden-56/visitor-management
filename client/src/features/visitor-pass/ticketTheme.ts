import type { TicketState } from '@/features/visits/domain';

export interface TicketLook {
  header: string;
  headerText: string;
  accent: string;
  title: string;
  pill: string;
  stamp?: string;
  stampColor?: string;
  qr: 'live' | 'locked' | 'void' | 'used';
  muted?: boolean;
}

/** Visual identity of the pass for each state. */
export const TICKET_LOOK: Record<TicketState, TicketLook> = {
  APPROVED: { header: '#174C34', headerText: '#F7F7F3', accent: '#C8F36B', title: 'Visitor Entry Pass', pill: 'Approved', qr: 'live' },
  READY: { header: '#174C34', headerText: '#F7F7F3', accent: '#C8F36B', title: 'Visitor Entry Pass', pill: 'Ready for check-in', qr: 'live' },
  CHECKED_IN: { header: '#123D29', headerText: '#F7F7F3', accent: '#C8F36B', title: 'Visitor Entry Pass', pill: 'On site', qr: 'live' },
  PENDING: { header: '#202622', headerText: '#F7F7F3', accent: '#F0B45A', title: 'Provisional Invitation', pill: 'Pending approval', qr: 'locked' },
  CHECKED_OUT: { header: '#2B3A31', headerText: '#E7EAE6', accent: '#A9C98A', title: 'Visit Completed', pill: 'Checked out', qr: 'used', stamp: 'Used', stampColor: '#4F5852' },
  REJECTED: { header: '#5A2622', headerText: '#F7EDEB', accent: '#E8A39C', title: 'Entry Declined', pill: 'Rejected', qr: 'void', stamp: 'Void', stampColor: '#A8362F', muted: true },
  EXPIRED: { header: '#565D58', headerText: '#EEF0EC', accent: '#C9CFCA', title: 'Pass Expired', pill: 'Expired', qr: 'void', stamp: 'Expired', stampColor: '#6B726D', muted: true },
  CANCELLED: { header: '#565D58', headerText: '#EEF0EC', accent: '#C9CFCA', title: 'Visit Cancelled', pill: 'Cancelled', qr: 'void', stamp: 'Cancelled', stampColor: '#6B726D', muted: true },
};
