import type { Lead, LeadInput } from '../types/lead';

export interface DuplicateMatch {
  existingLead: Lead;
  reasons: string[];
  confidence: 'exact' | 'high';
}

export interface DuplicateGroup {
  key: string;
  leads: Lead[];
  reasons: string[];
}

const BUSINESS_SUFFIXES =
  /\b(llc|inc|ltd|corp|co|group|hospitality|entertainment|venue|club|bar|lounge|the)\b/g;

export function normalizeBusinessName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(BUSINESS_SUFFIXES, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('1')) {
    return digits.slice(1);
  }
  return digits;
}

export function normalizeWebsiteDomain(website: string): string {
  const raw = website.trim().toLowerCase();
  if (!raw) return '';
  try {
    const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const url = new URL(withProtocol);
    return url.hostname.replace(/^www\./, '');
  } catch {
    return raw
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0]
      .trim();
  }
}

export function normalizeAddress(address: string): string {
  return address
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(street|st|avenue|ave|boulevard|blvd|road|rd|drive|dr|lane|ln|suite|ste)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeCity(city: string): string {
  return city
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeSafeUrl(url: string | undefined): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function compareLeadCandidate(
  candidate: Pick<LeadInput, 'name' | 'city' | 'address' | 'phone' | 'website' | 'sourceRef'>,
  existing: Lead,
): DuplicateMatch | null {
  const reasons: string[] = [];
  let confidence: 'exact' | 'high' = 'high';

  if (
    candidate.sourceRef &&
    existing.sourceRef &&
    candidate.sourceRef !== 'Direct entry' &&
    candidate.sourceRef === existing.sourceRef
  ) {
    reasons.push('Same source reference ID');
    confidence = 'exact';
  }

  const candPhone = normalizePhone(candidate.phone ?? '');
  const existPhone = normalizePhone(existing.phone ?? '');
  if (candPhone.length >= 7 && existPhone.length >= 7 && candPhone === existPhone) {
    reasons.push('Matching phone number');
    confidence = 'exact';
  }

  const candDomain = normalizeWebsiteDomain(candidate.website ?? '');
  const existDomain = normalizeWebsiteDomain(existing.website ?? '');
  if (candDomain && existDomain && candDomain === existDomain) {
    // Only count domain alone as a match if name or city also overlaps, or if name is similar
    const candName = normalizeBusinessName(candidate.name);
    const existName = normalizeBusinessName(existing.name);
    if (candName && existName && (candName === existName || candName.includes(existName) || existName.includes(candName))) {
      reasons.push('Matching website domain and business name');
      confidence = 'exact';
    } else if (!candName || !existName) {
      reasons.push('Matching website domain');
    }
  }

  const candName = normalizeBusinessName(candidate.name);
  const existName = normalizeBusinessName(existing.name);
  if (candName && existName && candName === existName) {
    const candCity = normalizeCity(candidate.city ?? '');
    const existCity = normalizeCity(existing.city ?? '');
    const candAddr = normalizeAddress(candidate.address ?? '');
    const existAddr = normalizeAddress(existing.address ?? '');

    if (candAddr && existAddr && (candAddr === existAddr || candAddr.includes(existAddr) || existAddr.includes(candAddr))) {
      reasons.push('Matching business name and address');
      confidence = 'exact';
    } else if (candCity && existCity && candCity === existCity) {
      reasons.push('Matching business name in same city');
    } else if (!candCity && !existCity && !candAddr && !existAddr) {
      reasons.push('Matching business name');
    }
  }

  if (reasons.length === 0) return null;
  return { existingLead: existing, reasons, confidence };
}

export function findDuplicatesForCandidate(
  candidate: Pick<LeadInput, 'name' | 'city' | 'address' | 'phone' | 'website' | 'sourceRef'>,
  leads: Lead[],
  excludeId?: string,
): DuplicateMatch[] {
  const matches: DuplicateMatch[] = [];
  for (const lead of leads) {
    if (excludeId && lead.id === excludeId) continue;
    const match = compareLeadCandidate(candidate, lead);
    if (match) matches.push(match);
  }
  return matches;
}

export function detectDuplicateGroups(leads: Lead[]): DuplicateGroup[] {
  const parent = new Map<string, string>();
  const reasonMap = new Map<string, Set<string>>();

  const find = (id: string): string => {
    const p = parent.get(id) ?? id;
    if (p === id) return id;
    const root = find(p);
    parent.set(id, root);
    return root;
  };

  const union = (a: string, b: string, reasons: string[]) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) {
      parent.set(rb, ra);
    }
    const target = find(a);
    if (!reasonMap.has(target)) reasonMap.set(target, new Set());
    const set = reasonMap.get(target)!;
    for (const r of reasons) set.add(r);
  };

  for (const lead of leads) {
    parent.set(lead.id, lead.id);
  }

  for (let i = 0; i < leads.length; i++) {
    for (let j = i + 1; j < leads.length; j++) {
      const match = compareLeadCandidate(leads[i], leads[j]);
      if (match) {
        union(leads[i].id, leads[j].id, match.reasons);
      }
    }
  }

  const groupsByRoot = new Map<string, Lead[]>();
  for (const lead of leads) {
    const root = find(lead.id);
    if (!groupsByRoot.has(root)) groupsByRoot.set(root, []);
    groupsByRoot.get(root)!.push(lead);
  }

  const result: DuplicateGroup[] = [];
  for (const [root, groupLeads] of groupsByRoot.entries()) {
    if (groupLeads.length > 1) {
      result.push({
        key: root,
        leads: groupLeads,
        reasons: Array.from(reasonMap.get(root) ?? []),
      });
    }
  }

  return result;
}
