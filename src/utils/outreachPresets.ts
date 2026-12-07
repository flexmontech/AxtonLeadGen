import type { BusinessCategory } from '../types/lead';

export type OutreachTone = 'Professional' | 'Consultative' | 'Direct';

export interface OutreachPreset {
  id: string;
  label: string;
  recommendedFor?: BusinessCategory[];
  outreachGoal: string;
}

export interface AgentOutreachProfile {
  senderName: string;
  presetId: string;
  outreachGoal: string;
  tone: OutreachTone;
}

const STORAGE_KEY = 'nightlife_leads_agent_outreach_profile_v1';

export const DEFAULT_SENDER_NAME = 'Axton Lead Gen · iDrink Partner Team';

export const OUTREACH_PRESETS: OutreachPreset[] = [
  {
    id: 'idrink-partner-general',
    label: 'iDrink Partner (General)',
    recommendedFor: ['Restaurant & Hospitality'],
    outreachGoal:
      'Introduce iDrink by Zipoura (www.idrinkapp.com) partner onboarding: let guests discover the venue, order and pay for drinks ahead from their phone when nearby or inside, skip bar lines with real-time pickup alerts, eliminate open credit card tabs behind the bar, and give staff real-time order queue, inventory tracking, and analytics.',
  },
  {
    id: 'idrink-club-bar',
    label: 'Club & High-Volume Bar',
    recommendedFor: ['Nightclub & Bar'],
    outreachGoal:
      'Pitch iDrink by Zipoura (www.idrinkapp.com) to eliminate peak-hour bar bottlenecks and speed up drink turnover: guests order and pay ahead on mobile without waiting at crowded bars or leaving cards behind the bar, while staff manage VIP queues, track inventory in real time, and maximize weekend drink sales.',
  },
  {
    id: 'idrink-lounge-hotel',
    label: 'Lounge & Hotel Nightlife',
    recommendedFor: ['Lounge & Cocktail Bar', 'Hotel & Nightlife'],
    outreachGoal:
      'Introduce iDrink by Zipoura (www.idrinkapp.com) for upscale cocktail lounges and hotel nightlife programs: deliver frictionless mobile drink ordering without holding guest cards behind the bar, notify guests the moment handcrafted drinks are ready, and attract iDrink VIP members looking for curated hospitality venues.',
  },
  {
    id: 'idrink-events-live',
    label: 'Live Music & Events',
    recommendedFor: ['Event Venue & Promoter', 'Live Music & Entertainment'],
    outreachGoal:
      'Pitch iDrink by Zipoura (www.idrinkapp.com) for live music venues, concerts, and promoters: capture surge drink orders before shows and during intermissions from guests phones so attendees stay at the stage instead of abandoning long bar lines, backed by real-time queue management and order analytics.',
  },
  {
    id: 'custom',
    label: 'Custom Offer',
    outreachGoal:
      'Introduce our hospitality & nightlife partnership offer and request a brief introductory call.',
  },
];

export function getPresetById(id: string): OutreachPreset {
  return (
    OUTREACH_PRESETS.find((preset) => preset.id === id) ?? OUTREACH_PRESETS[0]
  );
}

export function getRecommendedPresetForCategory(
  category: BusinessCategory,
): OutreachPreset {
  return (
    OUTREACH_PRESETS.find((preset) =>
      preset.recommendedFor?.includes(category),
    ) ?? OUTREACH_PRESETS[0]
  );
}

export function loadAgentOutreachProfile(): AgentOutreachProfile {
  const fallbackPreset = OUTREACH_PRESETS[0];
  const fallback: AgentOutreachProfile = {
    senderName: DEFAULT_SENDER_NAME,
    presetId: fallbackPreset.id,
    outreachGoal: fallbackPreset.outreachGoal,
    tone: 'Consultative',
  };

  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AgentOutreachProfile>;
    const tone: OutreachTone =
      parsed.tone === 'Professional' ||
      parsed.tone === 'Consultative' ||
      parsed.tone === 'Direct'
        ? parsed.tone
        : fallback.tone;

    return {
      senderName:
        typeof parsed.senderName === 'string' && parsed.senderName.trim()
          ? parsed.senderName
          : fallback.senderName,
      presetId:
        typeof parsed.presetId === 'string' &&
        OUTREACH_PRESETS.some((p) => p.id === parsed.presetId)
          ? parsed.presetId
          : fallback.presetId,
      outreachGoal:
        typeof parsed.outreachGoal === 'string' && parsed.outreachGoal.trim()
          ? parsed.outreachGoal
          : fallback.outreachGoal,
      tone,
    };
  } catch {
    return fallback;
  }
}

export function saveAgentOutreachProfile(profile: AgentOutreachProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}
