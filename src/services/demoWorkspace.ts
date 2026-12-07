import type {
  EmailLog,
  EmailLogKind,
  FollowUpStatus,
  Lead,
  LeadInput,
  PipelineStage,
  VerifiableField,
} from '../types/lead';
import { compareLeadCandidate, sanitizeSafeUrl } from '../utils/dedupe';
import { getDateInputDaysFromNow } from '../utils/followUps';
import { computeVerificationStatus } from './firestoreLeads';

const DEMO_LEADS_KEY = 'idrink_demo_leads_v1';
const DEMO_LOGS_KEY = 'idrink_demo_logs_v1';

function buildInitialDemoLeads(): Lead[] {
  const now = new Date();
  const daysAgo = (n: number) =>
    new Date(now.getTime() - n * 86_400_000).toISOString();

  return [
    {
      id: 'venue-velvet-skybar',
      name: 'Velvet Skybar & Lounge',
      category: 'Lounge & Cocktail Bar',
      address: '412 Brickell Bay Dr',
      city: 'Miami',
      country: 'United States',
      website: 'https://velvetskybarmiami.com',
      phone: '+1 (305) 555-0148',
      email: 'gm@velvetskybarmiami.com',
      contactName: 'Elena Vance',
      contactRole: 'General Manager',
      source: 'Google Places API',
      sourceRef: 'Google Places Discovery',
      verificationStatus: 'verified',
      verifiedFields: ['name', 'address', 'phone', 'website', 'email', 'contactName'],
      stage: 'Contacted',
      notes: 'High-volume Friday rooftop service; interested in cutting bar line wait times.',
      rating: 4.7,
      userRatingCount: 642,
      followUpStatus: 'scheduled',
      nextFollowUpAt: getDateInputDaysFromNow(0),
      followUpNote: 'Due today: send 10-min iDrink App Store walkthrough invite',
      lastEmailedAt: daysAgo(3),
      lastEmailSubject: 'Skip-the-line mobile drink service for Velvet Skybar',
      emailsSentCount: 1,
      aiOutreach: {
        suitabilityReasons: [
          'High-volume Lounge & Cocktail Bar in Miami where weekend bar queues slow drink throughput.',
          '4.7-star guest rating with 642 reviews indicates strong repeat hospitality traffic.',
          'Direct GM contact (Elena Vance) enables rapid mobile order-ahead pilot onboarding.',
        ],
        subject: 'Re: Cutting peak-hour bar wait times at Velvet Skybar',
        emailBody:
          'Hi Elena,\n\nQuick follow-up on my note earlier this week — with Velvet Skybar’s weekend rooftop rush in Miami, guests spend valuable time waiting at the bar instead of enjoying the lounge.\n\niDrink lets guests browse your menu, order ahead, and pick up drinks when alerted without leaving cards behind the bar.\n\nOpen to a quick 10-minute walkthrough on Wednesday?\n\nBest,\nAxton Lead Gen · iDrink Partner Team',
        shortMessage:
          'Hi Elena — following up on iDrink mobile order-ahead for Velvet Skybar. Happy to share a 5-min demo of our partner pickup flow this week!',
        tone: 'Consultative',
        generatedAt: daysAgo(1),
      },
      createdAt: daysAgo(5),
      updatedAt: daysAgo(1),
    },
    {
      id: 'venue-neon-garden',
      name: 'Neon Garden Nightclub',
      category: 'Nightclub & Bar',
      address: '88 NW 24th St',
      city: 'Miami',
      country: 'United States',
      website: 'https://neongardenmia.com',
      phone: '+1 (305) 555-0192',
      email: 'operations@neongardenmia.com',
      contactName: 'Marcus Reid',
      contactRole: 'Director of Operations',
      source: 'Manual Entry',
      sourceRef: 'Direct Partner Outreach',
      verificationStatus: 'verified',
      verifiedFields: ['name', 'address', 'phone', 'email', 'contactName'],
      stage: 'Interested',
      notes: 'Requested iDrink VIP bottle & drink pickup pricing deck.',
      rating: 4.6,
      userRatingCount: 890,
      followUpStatus: 'scheduled',
      nextFollowUpAt: getDateInputDaysFromNow(-1),
      followUpNote: 'Follow up with partner onboarding timeline & QR bar kit',
      lastEmailedAt: daysAgo(4),
      lastEmailSubject: 'iDrink VIP Pickup & Bar Analytics for Neon Garden',
      emailsSentCount: 2,
      createdAt: daysAgo(8),
      updatedAt: daysAgo(2),
    },
    {
      id: 'venue-copper-still',
      name: 'Copper Still Craft House',
      category: 'Restaurant & Hospitality',
      address: '614 W 6th St',
      city: 'Austin',
      country: 'United States',
      website: 'https://copperstillaustin.com',
      phone: '+1 (512) 555-0174',
      email: 'events@copperstillaustin.com',
      contactName: 'Hannah Brooks',
      contactRole: 'Events Director',
      source: 'CSV Import',
      sourceRef: 'Hospitality Industry List',
      verificationStatus: 'verified',
      verifiedFields: ['name', 'address', 'phone', 'email'],
      stage: 'Qualified',
      notes: 'Patio & live music nights Thursdays–Sundays.',
      rating: 4.4,
      userRatingCount: 380,
      followUpStatus: 'scheduled',
      nextFollowUpAt: getDateInputDaysFromNow(2),
      followUpNote: 'Introduce iDrink patio table & bar order-ahead flow',
      emailsSentCount: 0,
      createdAt: daysAgo(4),
      updatedAt: daysAgo(3),
    },
    {
      id: 'venue-harbor-house',
      name: 'Harbor House Rooftop',
      category: 'Hotel & Nightlife',
      address: '210 Waterfront Ave',
      city: 'Austin',
      country: 'United States',
      website: 'https://harborhouserooftop.com',
      phone: '+1 (512) 555-0131',
      email: '',
      contactName: '',
      contactRole: '',
      source: 'Google Places API',
      sourceRef: 'Google Places Discovery',
      verificationStatus: 'partial',
      verifiedFields: ['name', 'address', 'phone'],
      stage: 'New',
      notes: 'Strong hotel rooftop foot traffic; phone verified, need beverage director email.',
      rating: 4.5,
      userRatingCount: 318,
      followUpStatus: 'none',
      nextFollowUpAt: '',
      followUpNote: '',
      emailsSentCount: 0,
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
    },
    {
      id: 'venue-echo-hall',
      name: 'Echo Sound Hall',
      category: 'Live Music & Entertainment',
      address: '149 Red River St',
      city: 'Austin',
      country: 'United States',
      website: 'https://echosoundhall.com',
      phone: '+1 (512) 555-0166',
      email: 'partners@echosoundhall.com',
      contactName: 'Devon Shaw',
      contactRole: 'Venue Owner',
      source: 'Manual Entry',
      sourceRef: 'Direct Partner Outreach',
      verificationStatus: 'verified',
      verifiedFields: ['name', 'address', 'phone', 'website', 'email', 'contactName'],
      stage: 'Converted',
      notes: 'Signed up for iDrink intermission drink pre-orders.',
      rating: 4.8,
      userRatingCount: 512,
      followUpStatus: 'completed',
      nextFollowUpAt: '',
      followUpNote: 'Onboarded on iDrink iOS App',
      lastEmailedAt: daysAgo(6),
      lastEmailSubject: 'Welcome to iDrink Partner Network — Echo Sound Hall',
      emailsSentCount: 3,
      createdAt: daysAgo(12),
      updatedAt: daysAgo(1),
    },
  ];
}

function buildInitialDemoLogs(): Record<string, EmailLog[]> {
  const now = new Date();
  const daysAgo = (n: number) =>
    new Date(now.getTime() - n * 86_400_000).toISOString();

  return {
    'venue-velvet-skybar': [
      {
        id: 'log-velvet-1',
        ownerId: 'active_session',
        leadId: 'venue-velvet-skybar',
        to: 'gm@velvetskybarmiami.com',
        subject: 'Skip-the-line mobile drink service for Velvet Skybar',
        body: 'Hi Elena, introducing iDrink by Zipoura (www.idrinkapp.com) to help Velvet Skybar reduce weekend bar queues and eliminate forgotten tabs.',
        kind: 'initial',
        gmailMessageId: 'sent-preview-record',
        gmailThreadId: '',
        sentByEmail: 'partners@idrinkapp.com',
        followUpScheduledFor: getDateInputDaysFromNow(0),
        sentAt: daysAgo(3),
      },
    ],
    'venue-neon-garden': [
      {
        id: 'log-neon-2',
        ownerId: 'active_session',
        leadId: 'venue-neon-garden',
        to: 'operations@neongardenmia.com',
        subject: 'iDrink VIP Pickup & Bar Analytics for Neon Garden',
        body: 'Hi Marcus, sharing how Neon Garden can let VIP guests order ahead right from the iDrink iOS app with real-time pickup alerts.',
        kind: 'follow_up',
        gmailMessageId: 'sent-preview-record',
        gmailThreadId: '',
        sentByEmail: 'partners@idrinkapp.com',
        followUpScheduledFor: getDateInputDaysFromNow(-1),
        sentAt: daysAgo(4),
      },
    ],
  };
}

export function loadDemoLeads(): Lead[] {
  try {
    const raw = window.localStorage.getItem(DEMO_LEADS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed as Lead[];
    }
  } catch {
    // Fallback to initial seeded sample
  }
  const initial = buildInitialDemoLeads();
  saveDemoLeads(initial);
  saveDemoLogs(buildInitialDemoLogs());
  return initial;
}

export function saveDemoLeads(leads: Lead[]): void {
  try {
    window.localStorage.setItem(DEMO_LEADS_KEY, JSON.stringify(leads));
  } catch {
    // Ignore quota errors
  }
}

function loadDemoLogsMap(): Record<string, EmailLog[]> {
  try {
    const raw = window.localStorage.getItem(DEMO_LOGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, EmailLog[]>;
      }
    }
  } catch {
    // Ignore
  }
  const initial = buildInitialDemoLogs();
  saveDemoLogs(initial);
  return initial;
}

function saveDemoLogs(logs: Record<string, EmailLog[]>): void {
  try {
    window.localStorage.setItem(DEMO_LOGS_KEY, JSON.stringify(logs));
  } catch {
    // Ignore
  }
}

export function resetDemoWorkspace(): Lead[] {
  const leads = buildInitialDemoLeads();
  saveDemoLeads(leads);
  saveDemoLogs(buildInitialDemoLogs());
  return leads;
}

export function getDemoEmailLogs(leadId: string): EmailLog[] {
  const map = loadDemoLogsMap();
  return map[leadId] ?? [];
}

export function createDemoLead(input: LeadInput): Lead {
  const now = new Date().toISOString();
  const verifiedFields: VerifiableField[] = Array.isArray(input.verifiedFields)
    ? input.verifiedFields
    : [];
  const address = (input.address ?? '').trim();
  const phone = (input.phone ?? '').trim();
  const website = sanitizeSafeUrl(input.website);
  const email = (input.email ?? '').trim();
  const source = input.source ?? 'Manual Entry';

  const lead: Lead = {
    id: `venue-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: input.name.trim(),
    category: input.category,
    address,
    city: (input.city ?? '').trim(),
    country: (input.country ?? '').trim(),
    website,
    phone,
    email,
    contactName: (input.contactName ?? '').trim(),
    contactRole: (input.contactRole ?? '').trim(),
    source,
    sourceRef: (input.sourceRef ?? '').trim() || 'Direct partner entry',
    verificationStatus:
      input.verificationStatus ??
      computeVerificationStatus({
        source,
        verifiedFields,
        address,
        phone,
        website,
        email,
      }),
    verifiedFields,
    stage: input.stage ?? 'New',
    notes: (input.notes ?? '').trim(),
    googleMapsUri: sanitizeSafeUrl(input.googleMapsUri) || undefined,
    rating: input.rating ?? null,
    userRatingCount: input.userRatingCount ?? null,
    followUpStatus: input.followUpStatus ?? 'none',
    nextFollowUpAt: input.nextFollowUpAt ?? '',
    followUpNote: input.followUpNote ?? '',
    emailsSentCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  const next = [lead, ...loadDemoLeads()];
  saveDemoLeads(next);
  return lead;
}

export function updateDemoLead(
  currentLeads: Lead[],
  id: string,
  patch: Partial<Lead>,
): { updated: Lead; leads: Lead[] } {
  const existing = currentLeads.find((l) => l.id === id);
  if (!existing) throw new Error('Prospect record not found.');

  const verifiedFields = patch.verifiedFields ?? existing.verifiedFields;
  const address = patch.address ?? existing.address;
  const phone = patch.phone ?? existing.phone;
  const website =
    patch.website !== undefined ? sanitizeSafeUrl(patch.website) : existing.website;
  const email = patch.email ?? existing.email;

  const updated: Lead = {
    ...existing,
    ...patch,
    website,
    verificationStatus:
      patch.verificationStatus ??
      computeVerificationStatus({
        source: existing.source,
        verifiedFields,
        address,
        phone,
        website,
        email,
      }),
    updatedAt: new Date().toISOString(),
  };

  const leads = currentLeads.map((l) => (l.id === id ? updated : l));
  saveDemoLeads(leads);
  return { updated, leads };
}

export function deleteDemoLead(currentLeads: Lead[], id: string): Lead[] {
  const next = currentLeads.filter((l) => l.id !== id);
  saveDemoLeads(next);
  return next;
}

export function bulkImportDemoLeads(
  currentLeads: Lead[],
  inputs: LeadInput[],
  strategy: 'skip' | 'update' | 'import_all',
): { created: number; updated: number; skipped: number; leads: Lead[] } {
  let working = [...currentLeads];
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
        : working
            .map((lead) => compareLeadCandidate(input, lead))
            .find((m) => m !== null) ?? null;

    if (match) {
      if (strategy === 'skip') {
        skipped++;
        continue;
      }
      if (strategy === 'update') {
        const res = updateDemoLead(working, match.existingLead.id, {
          address: match.existingLead.address || input.address || '',
          city: match.existingLead.city || input.city || '',
          country: match.existingLead.country || input.country || '',
          website: match.existingLead.website || input.website || '',
          phone: match.existingLead.phone || input.phone || '',
          email: match.existingLead.email || input.email || '',
          contactName: match.existingLead.contactName || input.contactName || '',
          contactRole: match.existingLead.contactRole || input.contactRole || '',
        });
        working = res.leads;
        updated++;
        continue;
      }
    }

    const newLead = createDemoLead(input);
    working = [newLead, ...working.filter((l) => l.id !== newLead.id)];
    created++;
  }

  saveDemoLeads(working);
  return { created, updated, skipped, leads: working };
}

export function mergeDemoLeads(
  currentLeads: Lead[],
  primaryId: string,
  duplicateIds: string[],
): { merged: Lead; leads: Lead[] } | null {
  const primary = currentLeads.find((l) => l.id === primaryId);
  if (!primary) return null;

  const toMerge = currentLeads.filter(
    (l) => duplicateIds.includes(l.id) && l.id !== primaryId,
  );
  if (toMerge.length === 0) return { merged: primary, leads: currentLeads };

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
    if (dup.notes && !notesParts.includes(dup.notes)) notesParts.push(dup.notes);
  }

  merged.verifiedFields = Array.from(mergedVerified);
  merged.notes = notesParts.join('\n\n---\n\n').slice(0, 4000);
  merged.verificationStatus = computeVerificationStatus(merged);
  merged.updatedAt = new Date().toISOString();

  const removeSet = new Set(duplicateIds.filter((id) => id !== primaryId));
  const leads = currentLeads
    .filter((l) => !removeSet.has(l.id))
    .map((l) => (l.id === primaryId ? merged : l));
  saveDemoLeads(leads);
  return { merged, leads };
}

export function recordDemoEmailLog(params: {
  currentLeads: Lead[];
  lead: Lead;
  to: string;
  subject: string;
  body: string;
  kind: EmailLogKind;
  nextFollowUpAt: string;
  followUpNote: string;
  advanceStageToContacted: boolean;
}): { log: EmailLog; leads: Lead[] } {
  const nowIso = new Date().toISOString();
  const nextFollowUpClean = params.nextFollowUpAt.trim();
  const nextFollowUpStatus: FollowUpStatus = nextFollowUpClean ? 'scheduled' : 'sent';
  const nextStage: PipelineStage =
    params.advanceStageToContacted &&
    (params.lead.stage === 'New' || params.lead.stage === 'Qualified')
      ? 'Contacted'
      : params.lead.stage;

  const log: EmailLog = {
    id: `log-${Date.now()}`,
    ownerId: 'active_session',
    leadId: params.lead.id,
    to: params.to,
    subject: params.subject,
    body: params.body,
    kind: params.kind,
    gmailMessageId: 'sent-preview-record',
    gmailThreadId: '',
    sentByEmail: 'partners@idrinkapp.com',
    followUpScheduledFor: nextFollowUpClean,
    sentAt: nowIso,
  };

  const logsMap = loadDemoLogsMap();
  logsMap[params.lead.id] = [log, ...(logsMap[params.lead.id] ?? [])];
  saveDemoLogs(logsMap);

  const res = updateDemoLead(params.currentLeads, params.lead.id, {
    email: params.to,
    stage: nextStage,
    followUpStatus: nextFollowUpStatus,
    nextFollowUpAt: nextFollowUpClean,
    followUpNote: params.followUpNote,
    lastEmailedAt: nowIso,
    lastEmailSubject: params.subject,
    emailsSentCount: (params.lead.emailsSentCount ?? 0) + 1,
  });

  return { log, leads: res.leads };
}
