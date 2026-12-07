import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  BUSINESS_CATEGORIES,
  LEAD_SOURCES,
  PIPELINE_STAGES,
  type BusinessCategory,
  type Lead,
  type LeadInput,
  type LeadSource,
  type PipelineStage,
  type VerifiableField,
  type VerificationStatus,
} from '../src/types/lead';
import { compareLeadCandidate, sanitizeSafeUrl } from '../src/utils/dedupe';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const LEADS_FILE = path.join(DATA_DIR, 'leads.json');

let writeQueue: Promise<unknown> = Promise.resolve();

function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => undefined);
  return next;
}

async function ensureStorage(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(LEADS_FILE);
  } catch {
    await fs.writeFile(LEADS_FILE, '[]\n', 'utf8');
  }
}

export async function readLeads(): Promise<Lead[]> {
  await ensureStorage();
  try {
    const raw = await fs.readFile(LEADS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Lead[]) : [];
  } catch {
    return [];
  }
}

async function writeLeadsAtomic(leads: Lead[]): Promise<void> {
  await ensureStorage();
  const tempFile = path.join(DATA_DIR, `leads.${crypto.randomUUID()}.tmp`);
  await fs.writeFile(tempFile, `${JSON.stringify(leads, null, 2)}\n`, 'utf8');
  await fs.rename(tempFile, LEADS_FILE);
}

const VALID_VERIFIABLE_FIELDS: ReadonlySet<VerifiableField> = new Set([
  'name',
  'address',
  'phone',
  'website',
  'email',
  'contactName',
]);

function normalizeCategory(value: unknown): BusinessCategory {
  if (typeof value === 'string' && (BUSINESS_CATEGORIES as readonly string[]).includes(value)) {
    return value as BusinessCategory;
  }
  return 'Nightclub & Bar';
}

function normalizeStage(value: unknown): PipelineStage {
  if (typeof value === 'string' && (PIPELINE_STAGES as readonly string[]).includes(value)) {
    return value as PipelineStage;
  }
  return 'New';
}

function normalizeSource(value: unknown): LeadSource {
  if (typeof value === 'string' && (LEAD_SOURCES as readonly string[]).includes(value)) {
    return value as LeadSource;
  }
  return 'Manual Entry';
}

function cleanText(value: unknown, maxLen = 400): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function computeVerificationStatus(
  lead: Pick<Lead, 'source' | 'verifiedFields' | 'address' | 'phone' | 'website' | 'email'>,
): VerificationStatus {
  const hasLocation = Boolean(lead.address.trim());
  const hasContact = Boolean(lead.phone.trim() || lead.website.trim() || lead.email.trim());

  if (lead.verifiedFields.length === 0 && lead.source !== 'Google Places API') {
    return 'unverified';
  }
  if (hasLocation && hasContact && lead.verifiedFields.length >= 2) {
    return 'verified';
  }
  return 'partial';
}

function buildLeadRecord(input: LeadInput): Lead {
  const now = new Date().toISOString();
  const source = normalizeSource(input.source);
  const verifiedFields = Array.isArray(input.verifiedFields)
    ? input.verifiedFields.filter((f): f is VerifiableField => VALID_VERIFIABLE_FIELDS.has(f))
    : [];

  const draft: Lead = {
    id: crypto.randomUUID(),
    name: cleanText(input.name, 160),
    category: normalizeCategory(input.category),
    address: cleanText(input.address, 260),
    city: cleanText(input.city, 120),
    country: cleanText(input.country, 120),
    website: sanitizeSafeUrl(input.website),
    phone: cleanText(input.phone, 60),
    email: cleanText(input.email, 160),
    contactName: cleanText(input.contactName, 120),
    contactRole: cleanText(input.contactRole, 120),
    source,
    sourceRef: cleanText(input.sourceRef, 200) || (source === 'Manual Entry' ? 'Direct entry' : source),
    verificationStatus: 'unverified',
    verifiedFields,
    stage: normalizeStage(input.stage),
    notes: cleanText(input.notes, 4000),
    googleMapsUri: sanitizeSafeUrl(input.googleMapsUri) || undefined,
    rating: typeof input.rating === 'number' ? input.rating : null,
    userRatingCount: typeof input.userRatingCount === 'number' ? input.userRatingCount : null,
    createdAt: now,
    updatedAt: now,
  };

  draft.verificationStatus =
    input.verificationStatus === 'verified' ||
    input.verificationStatus === 'partial' ||
    input.verificationStatus === 'unverified'
      ? input.verificationStatus
      : computeVerificationStatus(draft);

  return draft;
}

export async function createLead(input: LeadInput): Promise<Lead> {
  return withWriteLock(async () => {
    const leads = await readLeads();
    const record = buildLeadRecord(input);
    leads.unshift(record);
    await writeLeadsAtomic(leads);
    return record;
  });
}

export async function bulkImportLeads(
  inputs: LeadInput[],
  strategy: 'skip' | 'update' | 'import_all',
): Promise<{
  created: number;
  updated: number;
  skipped: number;
  leads: Lead[];
}> {
  return withWriteLock(async () => {
    const existing = await readLeads();
    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const input of inputs) {
      if (!input.name?.trim()) {
        skipped++;
        continue;
      }

      const match =
        strategy === 'import_all'
          ? null
          : existing
              .map((lead) => compareLeadCandidate(input, lead))
              .find((m) => m !== null) ?? null;

      if (match) {
        if (strategy === 'skip') {
          skipped++;
          continue;
        }
        if (strategy === 'update') {
          const target = match.existingLead;
          const idx = existing.findIndex((l) => l.id === target.id);
          if (idx !== -1) {
            const merged: Lead = {
              ...target,
              address: target.address || cleanText(input.address, 260),
              city: target.city || cleanText(input.city, 120),
              country: target.country || cleanText(input.country, 120),
              website: target.website || sanitizeSafeUrl(input.website),
              phone: target.phone || cleanText(input.phone, 60),
              email: target.email || cleanText(input.email, 160),
              contactName: target.contactName || cleanText(input.contactName, 120),
              contactRole: target.contactRole || cleanText(input.contactRole, 120),
              notes:
                input.notes && !target.notes.includes(input.notes.trim())
                  ? [target.notes, cleanText(input.notes, 1000)].filter(Boolean).join('\n\n')
                  : target.notes,
              updatedAt: new Date().toISOString(),
            };
            existing[idx] = merged;
            updated++;
          }
          continue;
        }
      }

      const record = buildLeadRecord(input);
      existing.unshift(record);
      created++;
    }

    await writeLeadsAtomic(existing);
    return { created, updated, skipped, leads: existing };
  });
}

export async function restoreLeadsIfEmpty(backupLeads: Lead[]): Promise<Lead[]> {
  return withWriteLock(async () => {
    const existing = await readLeads();
    if (existing.length > 0) {
      return existing;
    }
    const valid = backupLeads.filter(
      (item): item is Lead =>
        Boolean(item && typeof item.id === 'string' && typeof item.name === 'string' && item.name.trim()),
    );
    if (valid.length === 0) {
      return existing;
    }
    await writeLeadsAtomic(valid);
    return valid;
  });
}

export async function updateLead(
  id: string,
  patch: Partial<Lead>,
): Promise<Lead | null> {
  return withWriteLock(async () => {
    const leads = await readLeads();
    const index = leads.findIndex((lead) => lead.id === id);
    if (index === -1) return null;

    const current = leads[index];
    const verifiedFields = Array.isArray(patch.verifiedFields)
      ? patch.verifiedFields.filter((f): f is VerifiableField => VALID_VERIFIABLE_FIELDS.has(f))
      : current.verifiedFields;

    const updated: Lead = {
      ...current,
      name: patch.name !== undefined ? cleanText(patch.name, 160) || current.name : current.name,
      category: patch.category !== undefined ? normalizeCategory(patch.category) : current.category,
      address: patch.address !== undefined ? cleanText(patch.address, 260) : current.address,
      city: patch.city !== undefined ? cleanText(patch.city, 120) : current.city,
      country: patch.country !== undefined ? cleanText(patch.country, 120) : current.country,
      website: patch.website !== undefined ? sanitizeSafeUrl(patch.website) : current.website,
      phone: patch.phone !== undefined ? cleanText(patch.phone, 60) : current.phone,
      email: patch.email !== undefined ? cleanText(patch.email, 160) : current.email,
      contactName: patch.contactName !== undefined ? cleanText(patch.contactName, 120) : current.contactName,
      contactRole: patch.contactRole !== undefined ? cleanText(patch.contactRole, 120) : current.contactRole,
      stage: patch.stage !== undefined ? normalizeStage(patch.stage) : current.stage,
      notes: patch.notes !== undefined ? cleanText(patch.notes, 4000) : current.notes,
      verifiedFields,
      aiOutreach: patch.aiOutreach !== undefined ? patch.aiOutreach : current.aiOutreach,
      updatedAt: new Date().toISOString(),
    };

    updated.verificationStatus =
      patch.verificationStatus !== undefined
        ? patch.verificationStatus
        : computeVerificationStatus(updated);

    leads[index] = updated;
    await writeLeadsAtomic(leads);
    return updated;
  });
}

export async function deleteLead(id: string): Promise<boolean> {
  return withWriteLock(async () => {
    const leads = await readLeads();
    const filtered = leads.filter((lead) => lead.id !== id);
    if (filtered.length === leads.length) return false;
    await writeLeadsAtomic(filtered);
    return true;
  });
}

export async function mergeLeads(
  primaryId: string,
  duplicateIds: string[],
): Promise<Lead | null> {
  return withWriteLock(async () => {
    const leads = await readLeads();
    const primary = leads.find((l) => l.id === primaryId);
    if (!primary) return null;

    const toMerge = leads.filter((l) => duplicateIds.includes(l.id) && l.id !== primaryId);
    if (toMerge.length === 0) return primary;

    const mergedVerified = new Set<VerifiableField>(primary.verifiedFields);
    const notesParts = [primary.notes].filter(Boolean);

    let merged: Lead = { ...primary };

    for (const dup of toMerge) {
      merged.address ||= dup.address;
      merged.city ||= dup.city;
      merged.country ||= dup.country;
      merged.website ||= dup.website;
      merged.phone ||= dup.phone;
      merged.email ||= dup.email;
      merged.contactName ||= dup.contactName;
      merged.contactRole ||= dup.contactRole;
      merged.googleMapsUri ||= dup.googleMapsUri;
      merged.rating ??= dup.rating;
      merged.userRatingCount ??= dup.userRatingCount;

      for (const vf of dup.verifiedFields) mergedVerified.add(vf);
      if (dup.notes && !notesParts.includes(dup.notes)) {
        notesParts.push(dup.notes);
      }
      if (dup.source === 'Google Places API' && merged.source !== 'Google Places API') {
        merged.source = dup.source;
        merged.sourceRef = dup.sourceRef;
      }
    }

    merged.verifiedFields = Array.from(mergedVerified);
    merged.notes = notesParts.join('\n\n---\n\n').slice(0, 4000);
    merged.verificationStatus = computeVerificationStatus(merged);
    merged.updatedAt = new Date().toISOString();

    const removeSet = new Set(duplicateIds.filter((id) => id !== primaryId));
    const nextLeads = leads
      .filter((l) => !removeSet.has(l.id))
      .map((l) => (l.id === primaryId ? merged : l));

    await writeLeadsAtomic(nextLeads);
    return merged;
  });
}
