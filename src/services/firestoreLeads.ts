import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BUSINESS_CATEGORIES,
  LEAD_SOURCES,
  PIPELINE_STAGES,
  type AiOutreachDraft,
  type BusinessCategory,
  type EmailLog,
  type EmailLogKind,
  type FollowUpStatus,
  type Lead,
  type LeadInput,
  type LeadSource,
  type PipelineStage,
  type VerifiableField,
  type VerificationStatus,
} from '../types/lead';
import { compareLeadCandidate, sanitizeSafeUrl } from '../utils/dedupe';

const VALID_VERIFIABLE_FIELDS: ReadonlySet<VerifiableField> = new Set([
  'name',
  'address',
  'phone',
  'website',
  'email',
  'contactName',
]);

function normalizeCategory(value: unknown): BusinessCategory {
  if (
    typeof value === 'string' &&
    (BUSINESS_CATEGORIES as readonly string[]).includes(value)
  ) {
    return value as BusinessCategory;
  }
  return 'Nightclub & Bar';
}

function normalizeStage(value: unknown): PipelineStage {
  if (
    typeof value === 'string' &&
    (PIPELINE_STAGES as readonly string[]).includes(value)
  ) {
    return value as PipelineStage;
  }
  return 'New';
}

function normalizeSource(value: unknown): LeadSource {
  if (
    typeof value === 'string' &&
    (LEAD_SOURCES as readonly string[]).includes(value)
  ) {
    return value as LeadSource;
  }
  return 'Manual Entry';
}

function normalizeFollowUpStatus(value: unknown): FollowUpStatus {
  if (
    value === 'scheduled' ||
    value === 'sent' ||
    value === 'completed' ||
    value === 'none'
  ) {
    return value;
  }
  return 'none';
}

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function generateDocId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (
    val &&
    typeof val === 'object' &&
    'toDate' in val &&
    typeof (val as { toDate: unknown }).toDate === 'function'
  ) {
    return ((val as { toDate: () => Date }).toDate()).toISOString();
  }
  if (typeof val === 'string' && val) {
    return val;
  }
  return new Date().toISOString();
}

export function computeVerificationStatus(
  lead: Pick<Lead, 'source' | 'verifiedFields' | 'address' | 'phone' | 'website' | 'email'>,
): VerificationStatus {
  const hasLocation = Boolean(lead.address.trim());
  const hasContact = Boolean(
    lead.phone.trim() || lead.website.trim() || lead.email.trim(),
  );

  if (lead.verifiedFields.length === 0 && lead.source !== 'Google Places API') {
    return 'unverified';
  }
  if (hasLocation && hasContact && lead.verifiedFields.length >= 2) {
    return 'verified';
  }
  return 'partial';
}

function sanitizeAiOutreachForStore(draft: AiOutreachDraft): AiOutreachDraft {
  return {
    suitabilityReasons: (Array.isArray(draft.suitabilityReasons)
      ? draft.suitabilityReasons
      : []
    )
      .slice(0, 4)
      .map((r) => cleanText(r, 400)),
    subject: cleanText(draft.subject, 300),
    emailBody: cleanText(draft.emailBody, 4000),
    shortMessage: cleanText(draft.shortMessage, 1000),
    tone:
      draft.tone === 'Consultative' || draft.tone === 'Direct'
        ? draft.tone
        : 'Professional',
    generatedAt: cleanText(draft.generatedAt, 64) || new Date().toISOString(),
  };
}

function docToLead(id: string, data: Record<string, unknown>): Lead {
  const verifiedFields = Array.isArray(data.verifiedFields)
    ? data.verifiedFields.filter((f): f is VerifiableField =>
        VALID_VERIFIABLE_FIELDS.has(f as VerifiableField),
      )
    : [];

  return {
    id,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    name: typeof data.name === 'string' ? data.name : 'Unnamed Venue',
    category: normalizeCategory(data.category),
    address: typeof data.address === 'string' ? data.address : '',
    city: typeof data.city === 'string' ? data.city : '',
    country: typeof data.country === 'string' ? data.country : '',
    website: typeof data.website === 'string' ? data.website : '',
    phone: typeof data.phone === 'string' ? data.phone : '',
    email: typeof data.email === 'string' ? data.email : '',
    contactName: typeof data.contactName === 'string' ? data.contactName : '',
    contactRole: typeof data.contactRole === 'string' ? data.contactRole : '',
    source: normalizeSource(data.source),
    sourceRef: typeof data.sourceRef === 'string' ? data.sourceRef : '',
    verificationStatus:
      data.verificationStatus === 'verified' ||
      data.verificationStatus === 'partial' ||
      data.verificationStatus === 'unverified'
        ? data.verificationStatus
        : 'unverified',
    verifiedFields,
    stage: normalizeStage(data.stage),
    notes: typeof data.notes === 'string' ? data.notes : '',
    googleMapsUri:
      typeof data.googleMapsUri === 'string' && data.googleMapsUri
        ? data.googleMapsUri
        : undefined,
    rating: typeof data.rating === 'number' ? data.rating : null,
    userRatingCount:
      typeof data.userRatingCount === 'number' ? data.userRatingCount : null,
    aiOutreach:
      data.aiOutreach && typeof data.aiOutreach === 'object'
        ? (data.aiOutreach as AiOutreachDraft)
        : undefined,
    followUpStatus: normalizeFollowUpStatus(data.followUpStatus),
    nextFollowUpAt:
      typeof data.nextFollowUpAt === 'string' ? data.nextFollowUpAt : '',
    followUpNote:
      typeof data.followUpNote === 'string' ? data.followUpNote : '',
    lastEmailedAt:
      typeof data.lastEmailedAt === 'string' ? data.lastEmailedAt : '',
    lastEmailSubject:
      typeof data.lastEmailSubject === 'string' ? data.lastEmailSubject : '',
    lastGmailThreadId:
      typeof data.lastGmailThreadId === 'string' ? data.lastGmailThreadId : '',
    emailsSentCount:
      typeof data.emailsSentCount === 'number' ? data.emailsSentCount : 0,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function buildFirestoreLeadCreatePayload(uid: string, input: LeadInput) {
  const source = normalizeSource(input.source);
  const verifiedFields = Array.isArray(input.verifiedFields)
    ? input.verifiedFields.filter((f): f is VerifiableField =>
        VALID_VERIFIABLE_FIELDS.has(f),
      )
    : [];

  const address = cleanText(input.address, 260);
  const phone = cleanText(input.phone, 60);
  const website = cleanText(sanitizeSafeUrl(input.website), 500);
  const email = cleanText(input.email, 160);

  const verificationStatus =
    input.verificationStatus === 'verified' ||
    input.verificationStatus === 'partial' ||
    input.verificationStatus === 'unverified'
      ? input.verificationStatus
      : computeVerificationStatus({ source, verifiedFields, address, phone, website, email });

  const payload: Record<string, unknown> = {
    ownerId: uid,
    name: cleanText(input.name, 160) || 'Unnamed Venue',
    category: normalizeCategory(input.category),
    address,
    city: cleanText(input.city, 120),
    country: cleanText(input.country, 120),
    website,
    phone,
    email,
    contactName: cleanText(input.contactName, 120),
    contactRole: cleanText(input.contactRole, 120),
    source,
    sourceRef:
      cleanText(input.sourceRef, 200) ||
      (source === 'Manual Entry' ? 'Direct entry' : source),
    verificationStatus,
    verifiedFields: verifiedFields.slice(0, 6),
    stage: normalizeStage(input.stage),
    notes: cleanText(input.notes, 4000),
    followUpStatus: normalizeFollowUpStatus(input.followUpStatus),
    nextFollowUpAt: cleanText(input.nextFollowUpAt, 64),
    followUpNote: cleanText(input.followUpNote, 500),
    lastEmailedAt: '',
    lastEmailSubject: '',
    lastGmailThreadId: '',
    emailsSentCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const mapsUri = cleanText(sanitizeSafeUrl(input.googleMapsUri), 500);
  if (mapsUri) payload.googleMapsUri = mapsUri;
  if (typeof input.rating === 'number' && input.rating >= 0 && input.rating <= 5) {
    payload.rating = input.rating;
  }
  if (
    typeof input.userRatingCount === 'number' &&
    Number.isInteger(input.userRatingCount) &&
    input.userRatingCount >= 0
  ) {
    payload.userRatingCount = Math.min(input.userRatingCount, 1000000);
  }

  return payload;
}

export async function upsertUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    const email = cleanText(user.email, 160);
    const displayName = cleanText(user.displayName || email.split('@')[0] || 'User', 120);
    const photoURL = cleanText(user.photoURL, 500);

    if (!snap.exists()) {
      const data: Record<string, unknown> = {
        uid: user.uid,
        email,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoURL) data.photoURL = photoURL;
      await setDoc(userRef, data);
    } else {
      const updateData: Record<string, unknown> = {
        email,
        displayName,
        updatedAt: serverTimestamp(),
      };
      if (photoURL) updateData.photoURL = photoURL;
      await updateDoc(userRef, updateData);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeUserLeads(
  uid: string,
  onData: (leads: Lead[]) => void,
  onError: (err: Error) => void,
) {
  const path = 'leads';
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(200),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        docToLead(d.id, d.data() as Record<string, unknown>),
      );
      list.sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createLeadInFirestore(
  uid: string,
  input: LeadInput,
): Promise<Lead> {
  const id = generateDocId();
  const path = `leads/${id}`;
  try {
    const payload = buildFirestoreLeadCreatePayload(uid, input);
    await setDoc(doc(db, 'leads', id), payload);
    const now = new Date().toISOString();
    return docToLead(id, { ...payload, createdAt: now, updatedAt: now });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateLeadInFirestore(
  id: string,
  currentLead: Lead,
  patch: Partial<Lead>,
): Promise<Lead> {
  const path = `leads/${id}`;
  try {
    const updateData: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };

    const nextName =
      patch.name !== undefined ? cleanText(patch.name, 160) || currentLead.name : currentLead.name;
    const nextCategory =
      patch.category !== undefined ? normalizeCategory(patch.category) : currentLead.category;
    const nextAddress =
      patch.address !== undefined ? cleanText(patch.address, 260) : currentLead.address;
    const nextCity =
      patch.city !== undefined ? cleanText(patch.city, 120) : currentLead.city;
    const nextCountry =
      patch.country !== undefined ? cleanText(patch.country, 120) : currentLead.country;
    const nextWebsite =
      patch.website !== undefined
        ? cleanText(sanitizeSafeUrl(patch.website), 500)
        : currentLead.website;
    const nextPhone =
      patch.phone !== undefined ? cleanText(patch.phone, 60) : currentLead.phone;
    const nextEmail =
      patch.email !== undefined ? cleanText(patch.email, 160) : currentLead.email;
    const nextContactName =
      patch.contactName !== undefined
        ? cleanText(patch.contactName, 120)
        : currentLead.contactName;
    const nextContactRole =
      patch.contactRole !== undefined
        ? cleanText(patch.contactRole, 120)
        : currentLead.contactRole;
    const nextVerifiedFields = Array.isArray(patch.verifiedFields)
      ? patch.verifiedFields
          .filter((f): f is VerifiableField => VALID_VERIFIABLE_FIELDS.has(f))
          .slice(0, 6)
      : currentLead.verifiedFields;
    const nextStage =
      patch.stage !== undefined ? normalizeStage(patch.stage) : currentLead.stage;
    const nextNotes =
      patch.notes !== undefined ? cleanText(patch.notes, 4000) : currentLead.notes;

    // Detect if this is a focused action for cleaner rule matching
    const patchKeys = Object.keys(patch);
    if (patchKeys.length === 1 && patch.stage !== undefined) {
      updateData.stage = nextStage;
    } else if (patchKeys.length === 1 && patch.aiOutreach !== undefined) {
      updateData.aiOutreach = sanitizeAiOutreachForStore(patch.aiOutreach);
    } else if (
      patchKeys.every((k) =>
        k === 'followUpStatus' || k === 'nextFollowUpAt' || k === 'followUpNote',
      )
    ) {
      if (patch.followUpStatus !== undefined) {
        updateData.followUpStatus = normalizeFollowUpStatus(patch.followUpStatus);
      }
      if (patch.nextFollowUpAt !== undefined) {
        updateData.nextFollowUpAt = cleanText(patch.nextFollowUpAt, 64);
      }
      if (patch.followUpNote !== undefined) {
        updateData.followUpNote = cleanText(patch.followUpNote, 500);
      }
    } else {
      const nextVerificationStatus =
        patch.verificationStatus ??
        computeVerificationStatus({
          source: currentLead.source,
          verifiedFields: nextVerifiedFields,
          address: nextAddress,
          phone: nextPhone,
          website: nextWebsite,
          email: nextEmail,
        });

      updateData.name = nextName;
      updateData.category = nextCategory;
      updateData.address = nextAddress;
      updateData.city = nextCity;
      updateData.country = nextCountry;
      updateData.website = nextWebsite;
      updateData.phone = nextPhone;
      updateData.email = nextEmail;
      updateData.contactName = nextContactName;
      updateData.contactRole = nextContactRole;
      updateData.verifiedFields = nextVerifiedFields;
      updateData.verificationStatus = nextVerificationStatus;
      updateData.stage = nextStage;
      updateData.notes = nextNotes;

      if (patch.followUpStatus !== undefined) {
        updateData.followUpStatus = normalizeFollowUpStatus(patch.followUpStatus);
      }
      if (patch.nextFollowUpAt !== undefined) {
        updateData.nextFollowUpAt = cleanText(patch.nextFollowUpAt, 64);
      }
      if (patch.followUpNote !== undefined) {
        updateData.followUpNote = cleanText(patch.followUpNote, 500);
      }
      if (patch.aiOutreach !== undefined) {
        updateData.aiOutreach = sanitizeAiOutreachForStore(patch.aiOutreach);
      }
    }

    await updateDoc(doc(db, 'leads', id), updateData);
    return {
      ...currentLead,
      ...patch,
      name: nextName,
      category: nextCategory,
      address: nextAddress,
      city: nextCity,
      country: nextCountry,
      website: nextWebsite,
      phone: nextPhone,
      email: nextEmail,
      contactName: nextContactName,
      contactRole: nextContactRole,
      verifiedFields: nextVerifiedFields,
      stage: nextStage,
      notes: nextNotes,
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteLeadInFirestore(id: string): Promise<void> {
  const path = `leads/${id}`;
  try {
    await deleteDoc(doc(db, 'leads', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function bulkImportLeadsInFirestore(
  uid: string,
  existingLeads: Lead[],
  inputs: LeadInput[],
  strategy: 'skip' | 'update' | 'import_all',
): Promise<{ created: number; updated: number; skipped: number }> {
  const working = [...existingLeads];
  let created = 0;
  let updated = 0;
  let skipped = 0;

  let batch = writeBatch(db);
  let opsInBatch = 0;

  const commitIfNeeded = async (force = false) => {
    if (opsInBatch >= 400 || (force && opsInBatch > 0)) {
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'leads');
      }
      batch = writeBatch(db);
      opsInBatch = 0;
    }
  };

  for (const input of inputs) {
    if (!input.name?.trim()) {
      skipped++;
      continue;
    }

    const match =
      strategy === 'import_all'
        ? null
        : working
            .map((lead) => compareLeadCandidate(input, lead))
            .find((m) => m !== null) ?? null;

    if (match) {
      if (strategy === 'skip') {
        skipped++;
        continue;
      }
      if (strategy === 'update') {
        const target = match.existingLead;
        const notes =
          input.notes && !target.notes.includes(input.notes.trim())
            ? [target.notes, cleanText(input.notes, 1000)].filter(Boolean).join('\n\n').slice(0, 4000)
            : target.notes;
        const nextAddress = target.address || cleanText(input.address, 260);
        const nextPhone = target.phone || cleanText(input.phone, 60);
        const nextWebsite = target.website || cleanText(sanitizeSafeUrl(input.website), 500);
        const nextEmail = target.email || cleanText(input.email, 160);

        batch.update(doc(db, 'leads', target.id), {
          address: nextAddress,
          city: target.city || cleanText(input.city, 120),
          country: target.country || cleanText(input.country, 120),
          website: nextWebsite,
          phone: nextPhone,
          email: nextEmail,
          contactName: target.contactName || cleanText(input.contactName, 120),
          contactRole: target.contactRole || cleanText(input.contactRole, 120),
          notes,
          verificationStatus: computeVerificationStatus({
            source: target.source,
            verifiedFields: target.verifiedFields,
            address: nextAddress,
            phone: nextPhone,
            website: nextWebsite,
            email: nextEmail,
          }),
          updatedAt: serverTimestamp(),
        });
        opsInBatch++;
        updated++;
        await commitIfNeeded();
        continue;
      }
    }

    const id = generateDocId();
    const payload = buildFirestoreLeadCreatePayload(uid, input);
    batch.set(doc(db, 'leads', id), payload);
    const now = new Date().toISOString();
    working.unshift(docToLead(id, { ...payload, createdAt: now, updatedAt: now }));
    opsInBatch++;
    created++;
    await commitIfNeeded();
  }

  await commitIfNeeded(true);
  return { created, updated, skipped };
}

export async function mergeLeadsInFirestore(
  primaryId: string,
  duplicateIds: string[],
  existingLeads: Lead[],
): Promise<Lead | null> {
  const primary = existingLeads.find((l) => l.id === primaryId);
  if (!primary) return null;

  const toMerge = existingLeads.filter(
    (l) => duplicateIds.includes(l.id) && l.id !== primaryId,
  );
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
    merged.aiOutreach ||= dup.aiOutreach;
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

  merged.verifiedFields = Array.from(mergedVerified).slice(0, 6);
  merged.notes = notesParts.join('\n\n---\n\n').slice(0, 4000);
  merged.verificationStatus = computeVerificationStatus(merged);

  const path = `leads/${primaryId}`;
  try {
    const batch = writeBatch(db);
    const updatePayload: Record<string, unknown> = {
      address: merged.address,
      city: merged.city,
      country: merged.country,
      website: merged.website,
      phone: merged.phone,
      email: merged.email,
      contactName: merged.contactName,
      contactRole: merged.contactRole,
      source: merged.source,
      sourceRef: merged.sourceRef,
      verifiedFields: merged.verifiedFields,
      verificationStatus: merged.verificationStatus,
      notes: merged.notes,
      updatedAt: serverTimestamp(),
    };
    if (merged.googleMapsUri) updatePayload.googleMapsUri = merged.googleMapsUri;
    if (typeof merged.rating === 'number') updatePayload.rating = merged.rating;
    if (typeof merged.userRatingCount === 'number') {
      updatePayload.userRatingCount = merged.userRatingCount;
    }
    if (merged.aiOutreach) {
      updatePayload.aiOutreach = sanitizeAiOutreachForStore(merged.aiOutreach);
    }

    batch.update(doc(db, 'leads', primaryId), updatePayload);
    for (const dup of toMerge) {
      batch.delete(doc(db, 'leads', dup.id));
    }
    await batch.commit();
    return { ...merged, updatedAt: new Date().toISOString() };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchEmailLogsForLead(leadId: string): Promise<EmailLog[]> {
  const path = `leads/${leadId}/emailLogs`;
  try {
    const q = query(collection(db, 'leads', leadId, 'emailLogs'), limit(50));
    const snap = await getDocs(q);
    const logs = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
        leadId: typeof data.leadId === 'string' ? data.leadId : leadId,
        to: typeof data.to === 'string' ? data.to : '',
        subject: typeof data.subject === 'string' ? data.subject : '',
        body: typeof data.body === 'string' ? data.body : '',
        kind:
          data.kind === 'follow_up' || data.kind === 'custom'
            ? data.kind
            : 'initial',
        gmailMessageId:
          typeof data.gmailMessageId === 'string' ? data.gmailMessageId : '',
        gmailThreadId:
          typeof data.gmailThreadId === 'string' ? data.gmailThreadId : '',
        sentByEmail:
          typeof data.sentByEmail === 'string' ? data.sentByEmail : '',
        followUpScheduledFor:
          typeof data.followUpScheduledFor === 'string'
            ? data.followUpScheduledFor
            : '',
        sentAt: toIsoString(data.sentAt),
      } satisfies EmailLog;
    });
    logs.sort(
      (a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime(),
    );
    return logs;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function recordEmailSentInFirestore(params: {
  uid: string;
  sentByEmail: string;
  lead: Lead;
  to: string;
  subject: string;
  body: string;
  kind: EmailLogKind;
  gmailMessageId: string;
  gmailThreadId: string;
  nextFollowUpAt: string;
  followUpNote: string;
  advanceStageToContacted: boolean;
}): Promise<EmailLog> {
  const logId = generateDocId();
  const path = `leads/${params.lead.id}/emailLogs/${logId}`;
  const nowIso = new Date().toISOString();
  const nextFollowUpClean = cleanText(params.nextFollowUpAt, 64);
  const nextFollowUpStatus: FollowUpStatus = nextFollowUpClean ? 'scheduled' : 'sent';
  const nextStage: PipelineStage =
    params.advanceStageToContacted &&
    (params.lead.stage === 'New' || params.lead.stage === 'Qualified')
      ? 'Contacted'
      : params.lead.stage;

  try {
    const batch = writeBatch(db);

    const logPayload = {
      ownerId: params.uid,
      leadId: params.lead.id,
      to: cleanText(params.to, 160),
      subject: cleanText(params.subject, 300),
      body: cleanText(params.body, 6000),
      kind: params.kind,
      gmailMessageId: cleanText(params.gmailMessageId, 128),
      gmailThreadId: cleanText(params.gmailThreadId, 128),
      sentByEmail: cleanText(params.sentByEmail, 160),
      followUpScheduledFor: nextFollowUpClean,
      sentAt: serverTimestamp(),
    };

    batch.set(doc(db, 'leads', params.lead.id, 'emailLogs', logId), logPayload);

    batch.update(doc(db, 'leads', params.lead.id), {
      stage: nextStage,
      followUpStatus: nextFollowUpStatus,
      nextFollowUpAt: nextFollowUpClean,
      followUpNote: cleanText(params.followUpNote, 500),
      lastEmailedAt: nowIso,
      lastEmailSubject: cleanText(params.subject, 300),
      lastGmailThreadId: cleanText(params.gmailThreadId || params.lead.lastGmailThreadId || '', 128),
      emailsSentCount: Math.min((params.lead.emailsSentCount ?? 0) + 1, 10000),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    return {
      id: logId,
      ...logPayload,
      sentAt: nowIso,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
