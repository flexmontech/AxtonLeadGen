import { AlertCircle, CheckCircle2, HelpCircle } from 'lucide-react';
import type { Lead, VerificationStatus } from '../types/lead';

interface VerificationLabelProps {
  status: VerificationStatus;
  compact?: boolean;
}

export function VerificationLabel({ status, compact = false }: VerificationLabelProps) {
  if (status === 'verified') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{compact ? 'Verified' : 'Verified details'}</span>
      </span>
    );
  }
  if (status === 'partial') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7C4D00] whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{compact ? 'Partial' : 'Partial · missing fields'}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#56202C] whitespace-nowrap">
      <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{compact ? 'Unverified' : 'Unverified entry'}</span>
    </span>
  );
}

export function getMissingContactSummary(
  lead: Pick<Lead, 'address' | 'phone' | 'website' | 'email' | 'contactName'>,
): string[] {
  const missing: string[] = [];
  if (!lead.address.trim()) missing.push('Address');
  if (!lead.phone.trim()) missing.push('Telephone');
  if (!lead.website.trim()) missing.push('Website');
  if (!lead.email.trim()) missing.push('Email');
  if (!lead.contactName.trim()) missing.push('Contact name');
  return missing;
}
