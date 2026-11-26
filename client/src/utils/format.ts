import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import type { User, Visitor } from '@/types';

dayjs.extend(relativeTime);

export const fullName = (p?: Pick<Visitor | User, 'firstName' | 'lastName'> | null) => (p ? `${p.firstName} ${p.lastName}` : '—');
/** Display name for whoever performed an action — a staff member, the visitor (self-service), or the system. */
export function actorName(id: string | undefined, users: Record<string, Pick<User, 'firstName' | 'lastName'>>) {
  if (!id) return 'System';
  if (id === 'self-service') return 'Visitor (self-service)';
  return users[id] ? fullName(users[id]) : 'Unknown user';
}

export const initials =(name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]!.toUpperCase())
    .join('');

export const fmtDate = (d?: string | number | Date) => (d ? dayjs(d).format('DD MMM YYYY') : '—');
export const fmtDay = (d?: string | number | Date) => (d ? dayjs(d).format('ddd, DD MMM') : '—');
export const fmtTime = (d?: string | number | Date) => (d ? dayjs(d).format('h:mm A') : '—');
export const fmtDateTime = (d?: string | number | Date) => (d ? dayjs(d).format('DD MMM, h:mm A') : '—');
export const fromNow = (d?: string | number | Date) => (d ? dayjs(d).fromNow() : '—');
export const isToday = (d: string | number | Date) => dayjs(d).isSame(dayjs(), 'day');

/** Mask all but the last 4 digits of a phone number. */
export const maskPhone = (p?: string) => (p ? p.replace(/\d(?=(?:\D*\d){4})/g, '•') : '—');

export const toLocalInput = (iso: string) => dayjs(iso).format('YYYY-MM-DDTHH:mm');

const AVATAR_TONES = ['#246B45', '#2F6566', '#9C5B3B', '#6B6F9E', '#7A6A2E', '#5B6B61', '#8A4B5C', '#3D5A80'];
export function toneFor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_TONES[h % AVATAR_TONES.length];
}
