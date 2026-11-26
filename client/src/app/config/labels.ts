import type { StatusTone } from '@/theme/tokens';
import type { Gender, IdDocType, Role, VisitPurpose, VisitStatus, VisitorType } from '@/types';

export const visitStatusMeta: Record<VisitStatus, { label: string; tone: StatusTone; description: string }> = {
  INVITED: { label: 'Invited', tone: 'info', description: 'Invitation sent by the host' },
  PENDING_APPROVAL: { label: 'Pending approval', tone: 'warning', description: 'Waiting for host or admin decision' },
  APPROVED: { label: 'Approved', tone: 'success', description: 'Cleared for entry on the visit date' },
  REJECTED: { label: 'Rejected', tone: 'error', description: 'Entry declined' },
  CHECKED_IN: { label: 'Checked in', tone: 'active', description: 'Currently on the premises' },
  CHECKED_OUT: { label: 'Checked out', tone: 'neutral', description: 'Visit completed' },
  NO_SHOW: { label: 'No show', tone: 'neutral', description: 'Visitor did not arrive' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral', description: 'Visit cancelled' },
  EXPIRED: { label: 'Expired', tone: 'neutral', description: 'Visit window passed' },
};

export const visitorTypeLabel: Record<VisitorType, string> = {
  GUEST: 'Guest',
  VENDOR: 'Vendor',
  CLIENT: 'Client',
  CONTRACTOR: 'Contractor',
  INTERVIEW: 'Interview candidate',
  DELIVERY: 'Delivery personnel',
  EMPLOYEE_GUEST: 'Employee guest',
  OTHER: 'Other',
};

export const purposeLabel: Record<VisitPurpose, string> = {
  MEETING: 'Meeting',
  INTERVIEW: 'Interview',
  BUSINESS: 'Business',
  DELIVERY: 'Delivery',
  MAINTENANCE: 'Maintenance',
  TRAINING: 'Training',
  PERSONAL: 'Personal',
  OTHER: 'Other',
};

export const genderLabel: Record<Gender, string> = {
  MALE: 'Male',
  FEMALE: 'Female',
  OTHER: 'Other',
  UNDISCLOSED: 'Prefer not to say',
};

export const idDocLabel: Record<IdDocType, string> = {
  NONE: 'None',
  AADHAAR: 'Aadhaar',
  PAN: 'PAN card',
  PASSPORT: 'Passport',
  DRIVING_LICENCE: 'Driving licence',
  VOTER_ID: 'Voter ID',
  COMPANY_ID: 'Company ID',
};

export const roleLabel: Record<Role, string> = { USER: 'User', ADMIN: 'Admin', SUPER_ADMIN: 'Super Admin' };

export const ACTIVE_STATUSES: VisitStatus[] = ['INVITED', 'PENDING_APPROVAL', 'APPROVED', 'CHECKED_IN'];
export const ADMITTABLE_STATUSES: VisitStatus[] = ['INVITED', 'APPROVED'];
