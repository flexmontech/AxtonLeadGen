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

  const { lead, outreachGoal, senderName, tone } = params;

  const knownFacts = [
    `Business Name: ${lead.name}`,
    `Category: ${lead.category}`,
    lead.city ? `City: ${lead.city}` : null,
    lead.address ? `Address: ${lead.address}` : null,
    lead.website ? `Website: ${lead.website}` : 'Website: Not provided',
    lead.phone ? `Telephone: ${lead.phone}` : 'Telephone: Not provided',
    lead.contactName ? `Contact Person: ${lead.contactName}${lead.contactRole ? ` (${lead.contactRole})` : ''}` : 'Contact Person: Not provided',
    `Data Source: ${lead.source}`,
    `Verification Status: ${lead.verificationStatus}`,
    lead.notes ? `User Notes: ${lead.notes}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const prompt = `Generate personalized B2B outreach for this hospitality/nightlife business prospect.

Prospect Record:
${knownFacts}

Outreach Context:
- Sender / Organization: ${senderName.trim() || 'Our Team'}
- Offer / Goal: ${outreachGoal.trim() || 'Introduce partnership and hospitality/nightlife services'}
- Requested Tone: ${tone}

Strict Accuracy Rules:
1. Only reference business details explicitly present in the Prospect Record above. Never invent events, capacity, revenue, social handles, or facts not listed.
2. If contactName is not provided, address the greeting naturally (e.g. "Hello ${lead.name} team,").
3. Provide 3 concise, business-specific reasons why this prospect is suitable based on its category, location, and known details.
4. Keep the email concise (under 150 words) and the shortMessage under 60 words.`;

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
