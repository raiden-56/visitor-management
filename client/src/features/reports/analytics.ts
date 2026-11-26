import dayjs from 'dayjs';
import { purposeLabel, visitorTypeLabel } from '@/app/config/labels';
import type { Department, Visit, Visitor } from '@/types';
import { visitDurationMinutes } from '@/features/visits/domain';

const ATTENDED = new Set(['CHECKED_IN', 'CHECKED_OUT']);

export const inRange = (v: Visit, from: number, to: number) => {
  const t = Date.parse(v.expectedStart);
  return t >= from && t < to;
};

export function dailyTrend(visits: Visit[], days = 14, end = dayjs().endOf('day')) {
  const out: { label: string; date: string; visits: number; attended: number; noShow: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = end.subtract(i, 'day');
    const from = d.startOf('day').valueOf();
    const to = d.endOf('day').valueOf();
    const day = visits.filter((v) => inRange(v, from, to));
    out.push({
      label: d.format(days > 20 ? 'DD/MM' : 'DD MMM'),
      date: d.format('YYYY-MM-DD'),
      visits: day.length,
      attended: day.filter((v) => ATTENDED.has(v.status)).length,
      noShow: day.filter((v) => v.status === 'NO_SHOW').length,
    });
  }
  return out;
}

/** Average arrivals per hour of day (by actual check-in). */
export function hourlyTraffic(visits: Visit[], startHour = 8, endHour = 19) {
  const counts = new Map<number, number>();
  const days = new Set<string>();
  for (const v of visits) {
    if (!v.actualCheckIn) continue;
    const d = new Date(v.actualCheckIn);
    days.add(d.toDateString());
    counts.set(d.getHours(), (counts.get(d.getHours()) ?? 0) + 1);
  }
  const n = Math.max(1, days.size);
  return Array.from({ length: endHour - startHour + 1 }, (_, i) => {
    const h = startHour + i;
    return { label: `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`, value: Math.round(((counts.get(h) ?? 0) / n) * 10) / 10 };
  });
}

export function byPurpose(visits: Visit[]) {
  const m = new Map<string, number>();
  visits.forEach((v) => m.set(purposeLabel[v.purpose], (m.get(purposeLabel[v.purpose]) ?? 0) + 1));
  return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

export function byDepartment(visits: Visit[], departments: Record<string, Department>) {
  const m = new Map<string, number>();
  visits.forEach((v) => {
    const k = departments[v.departmentId]?.name ?? 'Other';
    m.set(k, (m.get(k) ?? 0) + 1);
  });
  return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

export function byVisitorType(visits: Visit[], visitors: Record<string, Visitor>) {
  const m = new Map<string, number>();
  visits.forEach((v) => {
    const t = visitors[v.visitorId]?.visitorType;
    if (!t) return;
    m.set(visitorTypeLabel[t], (m.get(visitorTypeLabel[t]) ?? 0) + 1);
  });
  return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

export function averageDuration(visits: Visit[]) {
  const done = visits.filter((v) => v.actualCheckIn && v.actualCheckOut);
  if (!done.length) return null;
  return Math.round(done.reduce((s, v) => s + (visitDurationMinutes(v) ?? 0), 0) / done.length);
}

export function frequentVisitors(visits: Visit[], visitors: Record<string, Visitor>, limit = 6) {
  const m = new Map<string, number>();
  visits.filter((v) => ATTENDED.has(v.status)).forEach((v) => m.set(v.visitorId, (m.get(v.visitorId) ?? 0) + 1));
  return [...m.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id, count]) => ({ visitor: visitors[id], count }))
    .filter((x) => x.visitor);
}

/** Percentage change between two numbers, rounded. */
export const pctChange = (now: number, prev: number) => (prev === 0 ? (now > 0 ? 100 : 0) : Math.round(((now - prev) / prev) * 100));

export function periodCounts(visits: Visit[], days: number) {
  const now = Date.now();
  const cur = visits.filter((v) => inRange(v, now - days * 86_400_000, now)).length;
  const prev = visits.filter((v) => inRange(v, now - 2 * days * 86_400_000, now - days * 86_400_000)).length;
  return { cur, prev, delta: pctChange(cur, prev) };
}
