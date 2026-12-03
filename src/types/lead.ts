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

export interface AiOutreachDraft {
  suitabilityReasons: string[];
  subject: string;
  emailBody: string;
  shortMessage: string;
  tone: 'Professional' | 'Consultative' | 'Direct';
  generatedAt: string;
}

export interface Lead {
  id: string;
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
