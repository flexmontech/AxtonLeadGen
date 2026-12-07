import type { Lead } from '../types/lead';

export type FollowUpTiming = 'overdue' | 'today' | 'upcoming' | 'none' | 'completed';

export function getDateInputDaysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getFollowUpTiming(lead: Pick<Lead, 'followUpStatus' | 'nextFollowUpAt'>): FollowUpTiming {
  if (lead.followUpStatus === 'completed') return 'completed';
  const raw = lead.nextFollowUpAt?.trim();
  if (!raw || lead.followUpStatus === 'none') return 'none';

  const datePart = raw.slice(0, 10);
  const todayPart = getDateInputDaysFromNow(0);

  if (datePart < todayPart) return 'overdue';
  if (datePart === todayPart) return 'today';
  return 'upcoming';
}

export function isFollowUpDue(lead: Pick<Lead, 'followUpStatus' | 'nextFollowUpAt'>): boolean {
  const timing = getFollowUpTiming(lead);
  return timing === 'overdue' || timing === 'today';
}

export function formatFollowUpDateLabel(raw?: string): string {
  if (!raw?.trim()) return '';
  const datePart = raw.slice(0, 10);
  const parts = datePart.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return raw;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
