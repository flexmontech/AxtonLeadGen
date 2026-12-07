import { GoogleGenAI, Type } from '@google/genai';
import type { AiOutreachDraft, Lead } from '../src/types/lead';

export class AiServiceError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function generateLeadOutreach(params: {
  lead: Lead;
  outreachGoal: string;
  senderName: string;
  tone: 'Professional' | 'Consultative' | 'Direct';
  followUpMode?: 'initial' | 'follow_up';
}): Promise<AiOutreachDraft> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AiServiceError(
      503,
      'GEMINI_NOT_CONFIGURED',
      'GEMINI_API_KEY is not configured in Settings > Secrets. Add your Gemini API key to use the AI Lead Assistant.',
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const { lead, outreachGoal, senderName, tone, followUpMode = 'initial' } = params;

  const knownFacts = [
    `Business Name: ${lead.name}`,
    `Category: ${lead.category}`,
    lead.city ? `City: ${lead.city}` : null,
    lead.address ? `Address: ${lead.address}` : null,
    lead.website ? `Website: ${lead.website}` : 'Website: Not provided',
    lead.phone ? `Telephone: ${lead.phone}` : 'Telephone: Not provided',
    lead.contactName
      ? `Contact Person: ${lead.contactName}${lead.contactRole ? ` (${lead.contactRole})` : ''}`
      : 'Contact Person: Not provided',
    typeof lead.rating === 'number'
      ? `Public Rating: ${lead.rating.toFixed(1)} stars${typeof lead.userRatingCount === 'number' ? ` (${lead.userRatingCount} reviews)` : ''}`
      : null,
    `Data Source: ${lead.source}`,
    `Verification Status: ${lead.verificationStatus}`,
    typeof lead.emailsSentCount === 'number' && lead.emailsSentCount > 0
      ? `Previous Outreach Emails Sent: ${lead.emailsSentCount}${lead.lastEmailSubject ? ` (Last Subject: "${lead.lastEmailSubject}")` : ''}`
      : null,
    lead.notes ? `User Notes: ${lead.notes}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const stageInstruction =
    followUpMode === 'follow_up'
      ? `Write a warm, concise FOLLOW-UP email (${lead.lastEmailSubject ? `referencing our previous note "${lead.lastEmailSubject}"` : 'checking back in on our earlier outreach'}) that offers a quick 10-minute walkthrough of iDrink (www.idrinkapp.com) and skips repetitive filler. Keep subject prefixed with "Re: " if appropriate.`
      : `Write an introductory B2B outreach email introducing iDrink by Zipoura.`;

  const prompt = `Generate personalized B2B outreach for this hospitality/nightlife business prospect.

Prospect Record:
${knownFacts}

Outreach Context:
- Message Type: ${followUpMode === 'follow_up' ? 'Follow-Up Email' : 'Initial Introduction'}
- Sender / Organization: ${senderName.trim() || 'Axton Lead Gen · iDrink Partner Team'}
- Offer / Goal: ${outreachGoal.trim() || 'Introduce iDrink by Zipoura (www.idrinkapp.com) venue partnership for mobile order-ahead drink service, skip-the-line pickup alerts, and bar queue/inventory analytics.'}
- Requested Tone: ${tone}

Task:
${stageInstruction}

Strict Accuracy Rules:
1. Only reference business details explicitly present in the Prospect Record above. Never invent events, capacity, revenue, social handles, menu items, or facts not listed.
2. When pitching the Offer / Goal (such as iDrink mobile order-ahead, skip-the-bar-wait pickup, eliminating open tabs behind the bar, or VIP queue & inventory analytics), tie it concretely to the prospect's Business Category, City, and any recorded Notes or Rating.
3. If contactName is not provided, address the greeting naturally (e.g. "Hello ${lead.name} team,").
4. Provide 3 concise, business-specific reasons why this prospect is suitable based on its category, location, and known details.
5. Keep the email concise (under 150 words) with a clear, low-friction call to action, and keep the shortMessage under 60 words for DM/SMS-style follow-up.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a concise B2B hospitality and nightlife outreach assistant. Return valid JSON matching the requested schema. Never fabricate unverified venue details.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suitabilityReasons: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Three concise reasons why this business is a suitable prospect based strictly on provided details.',
            },
            subject: {
              type: Type.STRING,
              description: 'Personalized introductory email subject line.',
            },
            emailBody: {
              type: Type.STRING,
              description: 'Personalized introductory email body ready for manual review and sending.',
            },
            shortMessage: {
              type: Type.STRING,
              description: 'Short outreach message suitable for direct message or brief intro.',
            },
          },
          required: ['suitabilityReasons', 'subject', 'emailBody', 'shortMessage'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      throw new AiServiceError(502, 'EMPTY_AI_RESPONSE', 'Gemini returned an empty response.');
    }

    const parsed = JSON.parse(rawText) as {
      suitabilityReasons?: string[];
      subject?: string;
      emailBody?: string;
      shortMessage?: string;
    };

    return {
      suitabilityReasons: Array.isArray(parsed.suitabilityReasons)
        ? parsed.suitabilityReasons.slice(0, 4)
        : [],
      subject: parsed.subject ?? `Introduction for ${lead.name}`,
      emailBody: parsed.emailBody ?? '',
      shortMessage: parsed.shortMessage ?? '',
      tone,
      generatedAt: new Date().toISOString(),
    };
  } catch (err) {
    if (err instanceof AiServiceError) throw err;
    const msg = err instanceof Error ? err.message : 'Failed to generate AI outreach.';
    if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
      throw new AiServiceError(429, 'GEMINI_QUOTA', 'Gemini API rate limit reached. Please try again shortly.');
    }
    if (msg.includes('403') || msg.includes('400') || msg.includes('API_KEY_INVALID')) {
      throw new AiServiceError(403, 'GEMINI_KEY_ERROR', 'Check GEMINI_API_KEY in Settings > Secrets.');
    }
    throw new AiServiceError(500, 'GEMINI_ERROR', msg);
  }
}

export async function chatWithAssistant(params: {
  message: string;
  history?: { role: 'user' | 'model'; text: string }[];
  leadsContext?: { total: number; categories: string[]; highFitCount: number };
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return "I am your Axton LeadGen & iDrink Partner Assistant. To enable live AI responses, configure your GEMINI_API_KEY in server environment variables. I can help you search nightlife venues, qualify leads, and plan outreach!";
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const { message, history = [], leadsContext } = params;

  const systemInstruction = `You are the Axton LeadGen Sales & Partner Assistant for iDrink by Zipoura (www.idrinkapp.com). You help sales reps discover, qualify, and clinch nightlife venues (bars, nightclubs, lounges, hotels, live music venues). Be concise, professional, encouraging, and helpful. Mention iDrink mobile order-ahead, skip-the-wait pickup alerts, and eliminating open bar tabs when relevant.`;

  const contents = [
    ...history.map((h) => ({
      role: h.role === 'model' ? ('model' as const) : ('user' as const),
      parts: [{ text: h.text }],
    })),
    {
      role: 'user' as const,
      parts: [
        {
          text: `Workspace Context: Total Leads=${leadsContext?.total ?? 0}, High Fit Leads=${leadsContext?.highFitCount ?? 0}.\nUser Question: ${message}`,
        },
      ],
    },
  ];

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
      },
    });
    return response.text?.trim() || "I'm here to help with your venue outreach!";
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'iDrink assistant error';
    return `iDrink Assistant notice: ${msg}`;
  }
}

