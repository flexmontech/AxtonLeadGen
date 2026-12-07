export const BUSINESS_CATEGORIES = [
  'Nightclub & Bar',
  'Lounge & Cocktail Bar',
  'Restaurant & Hospitality',
  'Event Venue & Promoter',
  'Live Music & Entertainment',
  'Hotel & Nightlife',
] as const;

export type BusinessCategory = (typeof BUSINESS_CATEGORIES)[number];

export const PIPELINE_STAGES = [
  'New',
  'Qualified',
  'Contacted',
  'Interested',
  'Converted',
  'Not Interested',
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];

export const LEAD_SOURCES = [
  'Manual Entry',
  'CSV Import',
  'Google Places API',
] as const;

export type LeadSource = (typeof LEAD_SOURCES)[number];

export type VerificationStatus = 'verified' | 'partial' | 'unverified';

export type VerifiableField =
  | 'name'
  | 'address'
  | 'phone'
  | 'website'
  | 'email'
  | 'contactName';

export type FollowUpStatus = 'none' | 'scheduled' | 'sent' | 'completed';

export type EmailLogKind = 'initial' | 'follow_up' | 'custom';

export interface AiOutreachDraft {
  suitabilityReasons: string[];
  subject: string;
  emailBody: string;
  shortMessage: string;
  tone: 'Professional' | 'Consultative' | 'Direct';
  generatedAt: string;
}

export interface EmailLog {
  id: string;
  ownerId: string;
  leadId: string;
  to: string;
  subject: string;
  body: string;
  kind: EmailLogKind;
  gmailMessageId: string;
  gmailThreadId: string;
  sentByEmail: string;
  followUpScheduledFor: string;
  sentAt: string;
}

export interface Lead {
  id: string;
  ownerId?: string;
  name: string;
  category: BusinessCategory;
  address: string;
  city: string;
  country: string;
  website: string;
  phone: string;
  email: string;
  contactName: string;
  contactRole: string;
  source: LeadSource;
  sourceRef: string;
  verificationStatus: VerificationStatus;
  verifiedFields: VerifiableField[];
  stage: PipelineStage;
  notes: string;
  googleMapsUri?: string;
  rating?: number | null;
  userRatingCount?: number | null;
  aiOutreach?: AiOutreachDraft;
  followUpStatus?: FollowUpStatus;
  nextFollowUpAt?: string;
  followUpNote?: string;
  lastEmailedAt?: string;
  lastEmailSubject?: string;
  lastGmailThreadId?: string;
  emailsSentCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface LeadInput {
  name: string;
  category: BusinessCategory;
  address?: string;
  city?: string;
  country?: string;
  website?: string;
  phone?: string;
  email?: string;
  contactName?: string;
  contactRole?: string;
  source?: LeadSource;
  sourceRef?: string;
  verificationStatus?: VerificationStatus;
  verifiedFields?: VerifiableField[];
  stage?: PipelineStage;
  notes?: string;
  googleMapsUri?: string;
  rating?: number | null;
  userRatingCount?: number | null;
  followUpStatus?: FollowUpStatus;
  nextFollowUpAt?: string;
  followUpNote?: string;
}

export interface DiscoveredPlace {
  placeId: string;
  name: string;
  category: BusinessCategory;
  primaryTypeLabel: string;
  address: string;
  city: string;
  country: string;
  website: string;
  phone: string;
  googleMapsUri: string;
  businessStatus: string;
  rating: number | null;
  userRatingCount: number | null;
  source: 'Google Places API';
  sourceRef: string;
  verifiedFields: VerifiableField[];
  missingFields: string[];
}

export interface PlacesStatusResponse {
  configured: boolean;
  mode: 'places_api' | 'manual_only';
  envSource?: string | null;
  looksLikeGoogleKey?: boolean;
  message: string;
}

export interface PlacesSearchResponse {
  places: DiscoveredPlace[];
  nextPageToken: string | null;
  query: string;
}
