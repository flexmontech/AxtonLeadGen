import type {
  BusinessCategory,
  DiscoveredPlace,
  PlacesSearchResponse,
  PlacesStatusResponse,
  VerifiableField,
} from '../src/types/lead';
import { sanitizeSafeUrl } from '../src/utils/dedupe';

function cleanEnvKey(raw: string | undefined): string {
  if (!raw) return '';
  let cleaned = raw.trim().replace(/^["']|["']$/g, '').trim();
  if (/^[A-Z0-9_]+=AIza/.test(cleaned)) {
    cleaned = cleaned.slice(cleaned.indexOf('=') + 1).trim();
  }
  return cleaned;
}

function getPlacesKeyInfo(): { apiKey: string; envName: string | null } {
  const candidates: Array<[string, string | undefined]> = [
    ['GOOGLE_PLACES_API_KEY', process.env.GOOGLE_PLACES_API_KEY],
    ['GOOGLE_MAPS_API_KEY', process.env.GOOGLE_MAPS_API_KEY],
    ['VITE_GOOGLE_MAPS_API_KEY', process.env.VITE_GOOGLE_MAPS_API_KEY],
    ['PLACES_API_KEY', process.env.PLACES_API_KEY],
    ['MAPS_API_KEY', process.env.MAPS_API_KEY],
  ];

  let fallback: { apiKey: string; envName: string } | null = null;

  for (const [name, raw] of candidates) {
    const cleaned = cleanEnvKey(raw);
    if (!cleaned) continue;
    if (cleaned.startsWith('AIza')) {
      return { apiKey: cleaned, envName: name };
    }
    if (!fallback) {
      fallback = { apiKey: cleaned, envName: name };
    }
  }

  return fallback ?? { apiKey: '', envName: null };
}

function getPlacesApiKey(): string {
  return getPlacesKeyInfo().apiKey;
}

export function getPlacesStatus(): PlacesStatusResponse {
  const { apiKey, envName } = getPlacesKeyInfo();
  const configured = Boolean(apiKey);
  const looksLikeGoogleKey = configured && apiKey.startsWith('AIza');

  let message =
    'Google Places API credentials are not configured. Mode 1 (Manual Entry & CSV Import) is active.';
  if (configured && looksLikeGoogleKey) {
    message = 'Google Places API (New) is configured for live business discovery.';
  } else if (configured && apiKey.startsWith('AQ.')) {
    message = `The configured ${envName} uses an AQ. key (Vertex/Gemini format), which Google Places API (New) does not accept. Replace it with a Google Maps Platform API key starting with AIza.`;
  } else if (configured) {
    message = `A key is set in ${envName}, but Google Maps Platform API keys normally start with AIza.`;
  }

  return {
    configured,
    mode: configured ? 'places_api' : 'manual_only',
    envSource: envName,
    looksLikeGoogleKey,
    message,
  };
}

const CATEGORY_QUERY_MAP: Record<BusinessCategory, { queryTerm: string; includedType?: string }> = {
  'Nightclub & Bar': { queryTerm: 'nightclub bar', includedType: 'night_club' },
  'Lounge & Cocktail Bar': { queryTerm: 'cocktail bar lounge', includedType: 'bar' },
  'Restaurant & Hospitality': { queryTerm: 'restaurant dining hospitality', includedType: 'restaurant' },
  'Event Venue & Promoter': { queryTerm: 'event venue banquet hall', includedType: 'event_venue' },
  'Live Music & Entertainment': { queryTerm: 'live music venue jazz club concert hall', includedType: 'live_music_venue' },
  'Hotel & Nightlife': { queryTerm: 'hotel rooftop bar lounge', includedType: 'hotel' },
};

interface GooglePlaceAddressComponent {
  longText?: string;
  shortText?: string;
  types?: string[];
}

interface GooglePlaceResult {
  id?: string;
  displayName?: { text?: string; languageCode?: string };
  formattedAddress?: string;
  shortFormattedAddress?: string;
  addressComponents?: GooglePlaceAddressComponent[];
  primaryType?: string;
  primaryTypeDisplayName?: { text?: string };
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  googleMapsUri?: string;
  businessStatus?: string;
  rating?: number;
  userRatingCount?: number;
}

function extractAddressPart(
  components: GooglePlaceAddressComponent[] | undefined,
  types: string[],
): string {
  if (!components) return '';
  const match = components.find((c) => c.types?.some((t) => types.includes(t)));
  return match?.longText ?? '';
}

export class PlacesApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function searchPlaces(params: {
  city: string;
  location?: string;
  category: BusinessCategory;
  keyword?: string;
  pageToken?: string;
}): Promise<PlacesSearchResponse> {
  const { apiKey, envName } = getPlacesKeyInfo();
  if (!apiKey) {
    throw new PlacesApiError(
      503,
      'PLACES_NOT_CONFIGURED',
      'Google Places API key is not configured on the server. Use Manual Entry or CSV Import, or configure GOOGLE_PLACES_API_KEY to enable live discovery.',
    );
  }

  const city = params.city.trim();
  const location = (params.location ?? '').trim();
  const keyword = (params.keyword ?? '').trim();
  const categoryConfig = CATEGORY_QUERY_MAP[params.category] ?? CATEGORY_QUERY_MAP['Nightclub & Bar'];

  const areaString = [location, city].filter(Boolean).join(', ');
  if (!areaString && !keyword) {
    throw new PlacesApiError(
      400,
      'INVALID_QUERY',
      'Please enter a city or neighborhood to search.',
    );
  }

  const textQuery = [keyword || categoryConfig.queryTerm, areaString ? `in ${areaString}` : '']
    .filter(Boolean)
    .join(' ');

  const body: Record<string, unknown> = {
    textQuery,
    pageSize: 15,
    languageCode: 'en',
  };

  if (categoryConfig.includedType && !keyword) {
    body.includedType = categoryConfig.includedType;
  }
  if (params.pageToken) {
    body.pageToken = params.pageToken;
  }

  const fieldMask = [
    'places.id',
    'places.displayName',
    'places.formattedAddress',
    'places.shortFormattedAddress',
    'places.addressComponents',
    'places.primaryType',
    'places.primaryTypeDisplayName',
    'places.nationalPhoneNumber',
    'places.internationalPhoneNumber',
    'places.websiteUri',
    'places.googleMapsUri',
    'places.businessStatus',
    'places.rating',
    'places.userRatingCount',
    'nextPageToken',
  ].join(',');

  const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': fieldMask,
      'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    let errorStatus = '';
    let errorReason = '';
    let errorMessage = `Google Places API request failed (${response.status}).`;
    try {
      const errJson = (await response.json()) as {
        error?: {
          status?: string;
          message?: string;
          details?: Array<{ reason?: string }>;
        };
      };
      errorStatus = errJson.error?.status ?? '';
      errorReason = errJson.error?.details?.[0]?.reason ?? '';
      if (errJson.error?.message) {
        errorMessage = errJson.error.message;
      }
    } catch {
      // Ignore parse errors on non-JSON upstream failures
    }

    if (response.status === 429 || errorStatus === 'RESOURCE_EXHAUSTED') {
      throw new PlacesApiError(
        429,
        'QUOTA_EXCEEDED',
        'Google Places API quota limit reached. Please wait and retry or continue adding prospects manually or via CSV.',
      );
    }

    if (errorReason === 'CREDENTIALS_MISSING' || apiKey.startsWith('AQ.')) {
      throw new PlacesApiError(
        401,
        'CREDENTIALS_INCOMPATIBLE',
        `The key in ${envName ?? 'GOOGLE_PLACES_API_KEY'} uses an AQ. credential format that Google Places API (New) does not accept. Create a Google Maps Platform API key (starting with AIza) with "Places API (New)" enabled in Google Cloud Console.`,
      );
    }

    if (response.status === 401 || response.status === 403 || errorStatus === 'PERMISSION_DENIED') {
      throw new PlacesApiError(
        403,
        errorReason || 'API_KEY_INVALID',
        `Google Places API error: ${errorMessage}`,
      );
    }

    throw new PlacesApiError(response.status, errorReason || errorStatus || 'PLACES_API_ERROR', errorMessage);
  }

  const data = (await response.json()) as {
    places?: GooglePlaceResult[];
    nextPageToken?: string;
  };

  const mapped: DiscoveredPlace[] = (data.places ?? []).map((place) => {
    const name = place.displayName?.text?.trim() || 'Unnamed Venue';
    const address = place.formattedAddress?.trim() || place.shortFormattedAddress?.trim() || '';
    const extractedCity =
      extractAddressPart(place.addressComponents, ['locality', 'postal_town', 'administrative_area_level_2']) ||
      city;
    const country = extractAddressPart(place.addressComponents, ['country']);
    const phone = place.internationalPhoneNumber?.trim() || place.nationalPhoneNumber?.trim() || '';
    const website = sanitizeSafeUrl(place.websiteUri);
    const googleMapsUri = sanitizeSafeUrl(place.googleMapsUri);

    const verifiedFields: VerifiableField[] = [];
    const missingFields: string[] = [];

    if (name) verifiedFields.push('name');
    if (address) verifiedFields.push('address');
    else missingFields.push('Address');

    if (phone) verifiedFields.push('phone');
    else missingFields.push('Telephone');

    if (website) verifiedFields.push('website');
    else missingFields.push('Website');

    // Places API does not return direct email or named decision-maker contacts
    missingFields.push('Email', 'Contact person');

    return {
      placeId: place.id ?? '',
      name,
      category: params.category,
      primaryTypeLabel: place.primaryTypeDisplayName?.text ?? place.primaryType ?? params.category,
      address,
      city: extractedCity,
      country,
      website,
      phone,
      googleMapsUri,
      businessStatus: place.businessStatus ?? 'UNKNOWN',
      rating: typeof place.rating === 'number' ? place.rating : null,
      userRatingCount: typeof place.userRatingCount === 'number' ? place.userRatingCount : null,
      source: 'Google Places API',
      sourceRef: place.id || 'Google Places API',
      verifiedFields,
      missingFields,
    };
  });

  return {
    places: mapped,
    nextPageToken: data.nextPageToken ?? null,
    query: textQuery,
  };
}
