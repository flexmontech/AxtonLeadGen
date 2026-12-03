import {
  BUSINESS_CATEGORIES,
  PIPELINE_STAGES,
  type BusinessCategory,
  type Lead,
  type LeadInput,
  type PipelineStage,
} from '../types/lead';

export const CSV_HEADERS = [
  'name',
  'category',
  'address',
  'city',
  'country',
  'website',
  'phone',
  'email',
  'contactName',
  'contactRole',
  'stage',
  'source',
  'sourceRef',
  'verificationStatus',
  'notes',
] as const;

function escapeCsvCell(value: string): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportLeadsToCsv(leads: Lead[]): string {
  const headerLine = CSV_HEADERS.join(',');
  const rows = leads.map((lead) =>
    [
      lead.name,
      lead.category,
      lead.address,
      lead.city,
      lead.country,
      lead.website,
      lead.phone,
      lead.email,
      lead.contactName,
      lead.contactRole,
      lead.stage,
      lead.source,
      lead.sourceRef,
      lead.verificationStatus,
      lead.notes,
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  return [headerLine, ...rows].join('\r\n');
}

export function getCsvTemplateContent(): string {
  return `${CSV_HEADERS.join(',')}\r\n`;
}

export function parseCsvMatrix(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (ch === '\r' && next === '\n') {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    rows.push(currentRow);
  }

  return rows.filter((row) => row.some((cell) => cell.length > 0));
}

function normalizeHeaderKey(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function mapCategory(raw: string): BusinessCategory {
  const lower = raw.toLowerCase();
  const exact = BUSINESS_CATEGORIES.find((cat) => cat.toLowerCase() === lower);
  if (exact) return exact;
  if (lower.includes('lounge') || lower.includes('cocktail')) return 'Lounge & Cocktail Bar';
  if (lower.includes('nightclub') || lower.includes('club') || lower.includes('bar')) {
    return 'Nightclub & Bar';
  }
  if (lower.includes('restaurant') || lower.includes('dining') || lower.includes('bistro')) {
    return 'Restaurant & Hospitality';
  }
  if (lower.includes('event') || lower.includes('promoter') || lower.includes('venue')) {
    return 'Event Venue & Promoter';
  }
  if (lower.includes('music') || lower.includes('concert') || lower.includes('live')) {
    return 'Live Music & Entertainment';
  }
  if (lower.includes('hotel') || lower.includes('resort')) return 'Hotel & Nightlife';
  return 'Nightclub & Bar';
}

function mapStage(raw: string): PipelineStage {
  const lower = raw.toLowerCase().trim();
  const exact = PIPELINE_STAGES.find((stage) => stage.toLowerCase() === lower);
  return exact ?? 'New';
}

const HEADER_ALIASES: Record<string, keyof LeadInput> = {
  name: 'name',
  businessname: 'name',
  venuename: 'name',
  venue: 'name',
  company: 'name',
  category: 'category',
  type: 'category',
  businesstype: 'category',
  address: 'address',
  streetaddress: 'address',
  location: 'address',
  city: 'city',
  town: 'city',
  country: 'country',
  website: 'website',
  url: 'website',
  web: 'website',
  phone: 'phone',
  telephone: 'phone',
  phonenumber: 'phone',
  tel: 'phone',
  email: 'email',
  contactemail: 'email',
  contactname: 'contactName',
  contact: 'contactName',
  owner: 'contactName',
  contactrole: 'contactRole',
  role: 'contactRole',
  title: 'contactRole',
  stage: 'stage',
  status: 'stage',
  pipelinestage: 'stage',
  notes: 'notes',
  note: 'notes',
  comments: 'notes',
  sourceref: 'sourceRef',
};

export interface CsvParseResult {
  leads: LeadInput[];
  skippedRows: number;
  detectedHeaders: string[];
}

export function parseCsvToLeads(csvText: string, fileName: string): CsvParseResult {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) {
    return { leads: [], skippedRows: 0, detectedHeaders: matrix[0] ?? [] };
  }

  const rawHeaders = matrix[0];
  const mappedFields = rawHeaders.map((h) => HEADER_ALIASES[normalizeHeaderKey(h)] ?? null);
  const leads: LeadInput[] = [];
  let skippedRows = 0;

  for (let i = 1; i < matrix.length; i++) {
    const row = matrix[i];
    const record: Record<string, string> = {};
    for (let c = 0; c < mappedFields.length; c++) {
      const field = mappedFields[c];
      if (field && row[c]) {
        record[field] = row[c];
      }
    }

    if (!record.name || !record.name.trim()) {
      skippedRows++;
      continue;
    }

    leads.push({
      name: record.name.trim(),
      category: mapCategory(record.category ?? ''),
      address: record.address ?? '',
      city: record.city ?? '',
      country: record.country ?? '',
      website: record.website ?? '',
      phone: record.phone ?? '',
      email: record.email ?? '',
      contactName: record.contactName ?? '',
      contactRole: record.contactRole ?? '',
      stage: mapStage(record.stage ?? 'New'),
      source: 'CSV Import',
      sourceRef: record.sourceRef || fileName,
      verificationStatus: 'unverified',
      verifiedFields: [],
      notes: record.notes ?? '',
    });
  }

  return {
    leads,
    skippedRows,
    detectedHeaders: rawHeaders,
  };
}
