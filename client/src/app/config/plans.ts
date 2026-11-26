import type { PlanId, SubscriptionPlan } from '@/types';

/** Plan catalogue. Billing provider integration is a placeholder (see server/src/modules/subscriptions). */
export const PLANS: Record<PlanId, SubscriptionPlan> = {
  FREE: { id: 'FREE', name: 'Free', priceMonthly: 0, limits: { users: 5, visitorsPerMonth: 100, facilities: 1 }, features: ['Visitor registration', 'QR passes', 'Basic reports'] },
  BASIC: { id: 'BASIC', name: 'Basic', priceMonthly: 2499, limits: { users: 25, visitorsPerMonth: 1000, facilities: 2 }, features: ['Everything in Free', 'Approval workflows', 'CSV/Excel export', 'Email notifications'] },
  PROFESSIONAL: { id: 'PROFESSIONAL', name: 'Professional', priceMonthly: 7999, limits: { users: 150, visitorsPerMonth: 10000, facilities: 10 }, features: ['Everything in Basic', 'SMS & WhatsApp', 'Custom roles', 'Audit log export', 'Branding'] },
  ENTERPRISE: { id: 'ENTERPRISE', name: 'Enterprise', priceMonthly: 24999, limits: { users: 100000, visitorsPerMonth: 1000000, facilities: 1000 }, features: ['Everything in Professional', 'SSO / SAML', 'Data residency', 'Dedicated support', 'SLA 99.9%'] },
};

export const formatINR = (n: number) => (n === 0 ? 'Free' : `₹${n.toLocaleString('en-IN')}`);
