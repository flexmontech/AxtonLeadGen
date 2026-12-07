import type {
  AiOutreachDraft,
  BusinessCategory,
  Lead,
  LeadInput,
  PlacesSearchResponse,
  PlacesStatusResponse,
} from '../types/lead';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errorMessage =
      typeof data?.error === 'string' && data.error
        ? data.error
        : `Request failed with status ${response.status}`;
    const err = new Error(errorMessage) as Error & { code?: string; status?: number };
    err.code = data?.code;
    err.status = response.status;
    throw err;
  }
  return data as T;
}

export async function fetchLeads(): Promise<Lead[]> {
  const data = await requestJson<{ leads: Lead[] }>('/api/leads');
  return data.leads;
}

export async function restoreLeadsApi(leads: Lead[]): Promise<Lead[]> {
  const data = await requestJson<{ leads: Lead[] }>('/api/leads/restore', {
    method: 'POST',
    body: JSON.stringify({ leads }),
  });
  return data.leads;
}

export async function createLead(input: LeadInput): Promise<Lead> {
  const data = await requestJson<{ lead: Lead }>('/api/leads', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.lead;
}

export async function bulkImportLeads(
  leads: LeadInput[],
  strategy: 'skip' | 'update' | 'import_all',
): Promise<{
  created: number;
  updated: number;
  skipped: number;
  leads: Lead[];
}> {
  return requestJson('/api/leads/bulk', {
    method: 'POST',
    body: JSON.stringify({ leads, strategy }),
  });
}

export async function updateLead(id: string, patch: Partial<Lead>): Promise<Lead> {
  const data = await requestJson<{ lead: Lead }>(`/api/leads/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
  return data.lead;
}

export async function deleteLead(id: string): Promise<void> {
  await requestJson<{ ok: boolean }>(`/api/leads/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function mergeLeads(
  primaryId: string,
  duplicateIds: string[],
): Promise<{ lead: Lead; leads: Lead[] }> {
  return requestJson('/api/leads/merge', {
    method: 'POST',
    body: JSON.stringify({ primaryId, duplicateIds }),
  });
}

export async function fetchPlacesStatus(): Promise<PlacesStatusResponse> {
  return requestJson('/api/places/status');
}

export async function searchPlacesApi(params: {
  city: string;
  location?: string;
  category: BusinessCategory;
  keyword?: string;
  pageToken?: string;
}): Promise<PlacesSearchResponse> {
  return requestJson('/api/places/search', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function generateOutreachApi(params: {
  lead: Lead;
  outreachGoal: string;
  senderName: string;
  tone: 'Professional' | 'Consultative' | 'Direct';
  followUpMode?: 'initial' | 'follow_up';
}): Promise<{ draft: AiOutreachDraft; lead?: Lead }> {
  return requestJson('/api/ai/outreach', {
    method: 'POST',
    body: JSON.stringify({
      leadId: params.lead.id,
      lead: params.lead,
      outreachGoal: params.outreachGoal,
      senderName: params.senderName,
      tone: params.tone,
      followUpMode: params.followUpMode ?? 'initial',
    }),
  });
}

export async function chatWithAssistantApi(params: {
  message: string;
  history?: { role: 'user' | 'model'; text: string }[];
  leadsContext?: { total: number; categories: string[]; highFitCount: number };
}): Promise<{ reply: string }> {
  return requestJson('/api/ai/chat', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

