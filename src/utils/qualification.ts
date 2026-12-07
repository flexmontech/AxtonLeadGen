import type { BusinessCategory, Lead, VerifiableField } from '../types/lead';

export type QualificationGrade = 'high' | 'moderate' | 'risky';

export interface QualificationAnalysis {
  grade: QualificationGrade;
  label: string;
  score: number; // 0 to 100
  badgeClass: string;
  reasons: string[];
  clinchingAdvice: string;
  bestContactTime: string;
  pitchAngle: string;
}

interface VenueCandidateForGrading {
  name: string;
  category?: BusinessCategory | string;
  address?: string;
  city?: string;
  phone?: string;
  website?: string;
  email?: string;
  contactName?: string;
  rating?: number | null;
  userRatingCount?: number | null;
  businessStatus?: string;
  verifiedFields?: VerifiableField[] | string[];
}

export function computeVenueQualification(
  venue: VenueCandidateForGrading,
): QualificationAnalysis {
  let score = 50;
  const reasons: string[] = [];

  const rating = typeof venue.rating === 'number' ? venue.rating : null;
  const reviews = typeof venue.userRatingCount === 'number' ? venue.userRatingCount : null;
  const hasPhone = Boolean(venue.phone && venue.phone.trim().length >= 7);
  const hasWebsite = Boolean(venue.website && venue.website.trim().startsWith('http'));
  const hasEmail = Boolean(venue.email && venue.email.includes('@'));
  const hasContact = Boolean(venue.contactName && venue.contactName.trim().length >= 2);
  const isOperational =
    !venue.businessStatus ||
    venue.businessStatus === 'OPERATIONAL' ||
    venue.businessStatus === 'UNKNOWN';

  // 1. Operational status
  if (!isOperational) {
    return {
      grade: 'risky',
      label: 'High Risk (Inactive)',
      score: 15,
      badgeClass: 'bg-rose-100 text-rose-900 border-rose-300',
      reasons: ['Google Maps reports this venue is temporarily or permanently closed.'],
      clinchingAdvice: 'Verify business operational hours on Instagram or in person before reaching out.',
      bestContactTime: 'Afternoon walk-in only',
      pitchAngle: 'Confirm reopening or rebrand status before partner outreach.',
    };
  }

  // 2. Google review volume & customer sentiment
  if (rating !== null) {
    if (rating >= 4.4) {
      score += 18;
      reasons.push(`Top-rated customer experience (${rating.toFixed(1)} ★) indicates high guest expectations.`);
    } else if (rating >= 4.0) {
      score += 12;
      reasons.push(`Strong public reputation (${rating.toFixed(1)} ★) with regular patron traffic.`);
    } else if (rating < 3.7) {
      score -= 15;
      reasons.push(`Lower guest rating (${rating.toFixed(1)} ★); check reviews for service speed complaints.`);
    }
  }

  if (reviews !== null) {
    if (reviews >= 250) {
      score += 16;
      reasons.push(`Heavy foot traffic (${reviews.toLocaleString()} reviews); high probability of weekend bar queue bottlenecks.`);
    } else if (reviews >= 60) {
      score += 10;
      reasons.push(`Established local following (${reviews} reviews) with consistent weekend crowds.`);
    } else if (reviews < 15) {
      score -= 10;
      reasons.push(`Low review count (${reviews}); may be newly opened or lower volume.`);
    }
  }

  // 3. Contact completeness
  if (hasPhone && hasWebsite) {
    score += 12;
    reasons.push('Verified online presence and direct telephone line for management outreach.');
  } else if (!hasPhone && !hasWebsite) {
    score -= 22;
    reasons.push('Missing both phone number and official website; requires on-site scouting.');
  } else if (!hasWebsite) {
    score -= 6;
    reasons.push('No website listed; rely on phone outreach or social channels.');
  }

  if (hasEmail) {
    score += 8;
    reasons.push('Direct email address available for introductory pitch deck.');
  }

  if (hasContact) {
    score += 8;
    reasons.push(`Named contact recorded (${venue.contactName}); enables high-conversion personalized outreach.`);
  }

  // 4. Category suitability for iDrink order-ahead
  const cat = venue.category ?? '';
  if (cat === 'Nightclub & Bar' || cat === 'Lounge & Cocktail Bar') {
    score += 10;
    reasons.push('Primary iDrink partner profile: peak bar rushes and VIP table/drink fulfillment.');
  } else if (cat === 'Live Music & Entertainment' || cat === 'Hotel & Nightlife') {
    score += 8;
    reasons.push('Intermission and rooftop order surges benefit directly from skip-the-wait pickup alerts.');
  }

  score = Math.max(10, Math.min(99, score));

  if (score >= 75) {
    return {
      grade: 'high',
      label: 'High Fit Partner',
      score,
      badgeClass: 'bg-emerald-100 text-emerald-950 border-emerald-400 font-semibold',
      reasons,
      clinchingAdvice:
        'Ideal candidate for iDrink mobile order-ahead. Focus your pitch on eliminating forgotten credit card tabs behind the bar and speeding up Friday/Saturday night drink throughput by 30%.',
      bestContactTime: 'Tuesday–Thursday, 2:00 PM – 4:30 PM (before the evening rush)',
      pitchAngle:
        'Offer a 14-day zero-risk trial with pre-printed iDrink QR table/bar tent cards and Apple App Store showcase feature.',
    };
  }

  if (score >= 50) {
    return {
      grade: 'moderate',
      label: 'Moderate Fit',
      score,
      badgeClass: 'bg-amber-100 text-amber-950 border-amber-300 font-semibold',
      reasons,
      clinchingAdvice:
        'Solid potential partner. Confirm their weekend beverage volume and identify whether the General Manager or Beverage Director makes tech decisions.',
      bestContactTime: 'Wednesday or Thursday afternoon, 2:30 PM – 4:00 PM',
      pitchAngle:
        'Position iDrink as an effortless add-on to speed up patio or VIP bar pickups without replacing their POS.',
    };
  }

  return {
    grade: 'risky',
    label: 'High Risk / Incomplete',
    score,
    badgeClass: 'bg-rose-100 text-rose-950 border-rose-300 font-semibold',
    reasons,
    clinchingAdvice:
      'High friction prospect due to missing contact details or lower volume. Prioritize High Fit leads first, or have a scout verify management details on-site before outreach.',
    bestContactTime: 'In-person walk-in between 3:00 PM and 4:30 PM',
    pitchAngle:
      'If visiting in person, ask for the Bar Manager directly and demo the customer skip-the-line experience on the iPhone App Store.',
  };
}

export function getLeadQualification(lead: Lead): QualificationAnalysis {
  return computeVenueQualification({
    name: lead.name,
    category: lead.category,
    address: lead.address,
    city: lead.city,
    phone: lead.phone,
    website: lead.website,
    email: lead.email,
    contactName: lead.contactName,
    rating: lead.rating,
    userRatingCount: lead.userRatingCount,
    verifiedFields: lead.verifiedFields,
  });
}
