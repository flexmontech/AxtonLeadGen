import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  GitMerge,
  Plus,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  BUSINESS_CATEGORIES,
  LEAD_SOURCES,
  PIPELINE_STAGES,
  type BusinessCategory,
  type Lead,
  type LeadSource,
  type PipelineStage,
  type VerificationStatus,
} from '../types/lead';
import { exportLeadsToCsv } from '../utils/csv';
import { detectDuplicateGroups } from '../utils/dedupe';
import { getMissingContactSummary, VerificationLabel } from './VerificationLabel';

interface ProspectsViewProps {
  leads: Lead[];
  onSelectLead: (lead: Lead, initialTab?: 'details' | 'ai') => void;
  onUpdateStage: (id: string, stage: PipelineStage) => Promise<void>;
  onMergeGroup: (primaryId: string, duplicateIds: string[]) => Promise<void>;
  onOpenCsvImport: () => void;
  onGoToFind: () => void;
}

export function ProspectsView({
  leads,
  onSelectLead,
  onUpdateStage,
  onMergeGroup,
  onOpenCsvImport,
  onGoToFind,
}: ProspectsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<BusinessCategory | 'All'>('All');
  const [stageFilter, setStageFilter] = useState<PipelineStage | 'All'>('All');
  const [sourceFilter, setSourceFilter] = useState<LeadSource | 'All'>('All');
  const [verificationFilter, setVerificationFilter] = useState<VerificationStatus | 'All'>('All');
  const [showDuplicatesPanel, setShowDuplicatesPanel] = useState(false);
  const [mergingKey, setMergingKey] = useState<string | null>(null);

  const duplicateGroups = useMemo(() => detectDuplicateGroups(leads), [leads]);
  const duplicateLeadIds = useMemo(() => {
    const ids = new Set<string>();
    for (const g of duplicateGroups) {
      for (const l of g.leads) ids.add(l.id);
    }
    return ids;
  }, [duplicateGroups]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      if (categoryFilter !== 'All' && lead.category !== categoryFilter) return false;
      if (stageFilter !== 'All' && lead.stage !== stageFilter) return false;
      if (sourceFilter !== 'All' && lead.source !== sourceFilter) return false;
      if (verificationFilter !== 'All' && lead.verificationStatus !== verificationFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        lead.name,
        lead.city,
        lead.address,
        lead.contactName,
        lead.email,
        lead.phone,
        lead.notes,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [leads, searchQuery, categoryFilter, stageFilter, sourceFilter, verificationFilter]);

  const handleExportCsv = () => {
    const target = filteredLeads.length > 0 ? filteredLeads : leads;
    const csv = exportLeadsToCsv(target);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nightlife-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleMerge = async (groupKey: string, groupLeads: Lead[]) => {
    const sorted = [...groupLeads].sort((a, b) => {
      if (a.verificationStatus === 'verified' && b.verificationStatus !== 'verified') return -1;
      if (b.verificationStatus === 'verified' && a.verificationStatus !== 'verified') return 1;
      return b.verifiedFields.length - a.verifiedFields.length;
    });
    const primary = sorted[0];
    const duplicateIds = sorted.slice(1).map((l) => l.id);
    setMergingKey(groupKey);
    try {
      await onMergeGroup(primary.id, duplicateIds);
    } finally {
      setMergingKey(null);
    }
  };

  const selectClass =
    'px-3 py-2 text-xs text-slate-200 bg-[#0A0D14] border border-[#1E2638] rounded-lg focus:outline-none focus:border-amber-500';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Prospects
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Search, filter, verify, deduplicate, and enrich saved venue prospects.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {duplicateGroups.length > 0 && (
            <button
              type="button"
              onClick={() => setShowDuplicatesPanel((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                showDuplicatesPanel
                  ? 'bg-amber-950/70 text-amber-200 border-amber-600'
                  : 'bg-amber-950/40 text-amber-300 border-amber-700/60 hover:bg-amber-950/60'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>
                {duplicateGroups.length} Duplicate Group{duplicateGroups.length === 1 ? '' : 's'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenCsvImport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#121722] border border-[#1E2638] rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import CSV</span>
          </button>
          <button
            type="button"
            disabled={leads.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#121722] border border-[#1E2638] rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={onGoToFind}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-500 rounded-lg hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Lead</span>
          </button>
        </div>
      </div>

      {/* Duplicate Detection Review Panel */}
      {showDuplicatesPanel && duplicateGroups.length > 0 && (
        <div className="bg-amber-950/30 border border-amber-700/50 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-amber-200">
                Duplicate Businesses Detected
              </h2>
              <p className="text-xs text-amber-200/80 mt-0.5">
                Merge duplicates to combine notes, contact fields, and verification state into a single prospect.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowDuplicatesPanel(false)}
              className="text-xs font-medium text-amber-300 underline"
            >
              Hide
            </button>
          </div>

          <div className="space-y-3">
            {duplicateGroups.map((group) => (
              <div
                key={group.key}
                className="bg-[#121722] border border-amber-700/40 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="text-xs font-medium text-amber-300">
                    Match criteria: {group.reasons.join(' · ')}
                  </div>
                  <div className="space-y-1">
                    {group.leads.map((item) => (
                      <div key={item.id} className="text-xs text-slate-300">
                        <strong className="text-slate-100">{item.name}</strong> ·{' '}
                        {item.city || item.address || 'No location'} · {item.source} ·{' '}
                        {item.phone || item.website || 'No phone/web'}
                      </div>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={mergingKey === group.key}
                  onClick={() => handleMerge(group.key, group.leads)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-amber-500 rounded-lg hover:bg-amber-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <GitMerge className="w-3.5 h-3.5" />
                  <span>{mergingKey === group.key ? 'Merging...' : 'Merge Group'}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="bg-[#121722] border border-[#1E2638] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, city, contact, phone, notes..."
            className="w-full pl-9 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 bg-[#0A0D14] border border-[#1E2638] rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as BusinessCategory | 'All')}
          aria-label="Filter by category"
          className={selectClass}
        >
          <option value="All">All Categories</option>
          {BUSINESS_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value as PipelineStage | 'All')}
          aria-label="Filter by stage"
          className={selectClass}
        >
          <option value="All">All Stages</option>
          {PIPELINE_STAGES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value as LeadSource | 'All')}
          aria-label="Filter by source"
          className={selectClass}
        >
          <option value="All">All Sources</option>
          {LEAD_SOURCES.map((src) => (
            <option key={src} value={src}>
              {src}
            </option>
          ))}
        </select>

        <select
          value={verificationFilter}
          onChange={(e) => setVerificationFilter(e.target.value as VerificationStatus | 'All')}
          aria-label="Filter by verification status"
          className={selectClass}
        >
          <option value="All">All Verification</option>
          <option value="verified">Verified</option>
          <option value="partial">Partial</option>
          <option value="unverified">Unverified</option>
        </select>
      </div>

      {/* Data Grid */}
      <div className="bg-[#121722] border border-[#1E2638] rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-3 border-b border-[#1E2638] bg-[#0E131D]">
          <span className="text-xs text-slate-400">
            Showing <strong className="font-mono tabular-nums text-slate-200">{filteredLeads.length}</strong> of{' '}
            <strong className="font-mono tabular-nums text-slate-200">{leads.length}</strong> prospects
          </span>
        </div>

        {filteredLeads.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-100">
              {leads.length === 0 ? 'No saved prospects yet' : 'No prospects match the active filters'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {leads.length === 0
                ? 'Use Find Leads to add venues manually, import a CSV, or search via Google Places.'
                : 'Clear search or filter selections to view all saved prospects.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#0E131D] text-xs text-slate-400 border-b border-[#1E2638]">
                <tr>
                  <th className="py-2.5 px-6 font-medium">Business &amp; Category</th>
                  <th className="py-2.5 px-4 font-medium">Location</th>
                  <th className="py-2.5 px-4 font-medium">Contact Details</th>
                  <th className="py-2.5 px-4 font-medium">Source &amp; Verification</th>
                  <th className="py-2.5 px-4 font-medium">Stage</th>
                  <th className="py-2.5 px-6 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2638]/70">
                {filteredLeads.map((lead) => {
                  const missing = getMissingContactSummary(lead);
                  const isDup = duplicateLeadIds.has(lead.id);

                  return (
                    <tr
                      key={lead.id}
                      onClick={() => onSelectLead(lead, 'details')}
                      className="hover:bg-[#171E2C] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-6 align-top">
                        <div className="font-medium text-slate-100">
                          {lead.name}
                          {isDup && (
                            <span className="ml-2 text-xs font-medium text-amber-400">
                              · Possible duplicate
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">{lead.category}</div>
                      </td>

                      <td className="py-3 px-4 align-top text-xs text-slate-300 max-w-xs">
                        <div>{lead.city || 'City missing'}</div>
                        <div className="text-slate-500 truncate max-w-[220px]">
                          {lead.address || 'Address missing'}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top text-xs">
                        <div className="space-y-0.5">
                          <div className="font-mono tabular-nums text-slate-200">
                            {lead.phone || <span className="text-slate-500 font-sans">No telephone</span>}
                          </div>
                          <div>
                            {lead.website ? (
                              <a
                                href={lead.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="text-amber-400 hover:underline inline-flex items-center gap-1"
                              >
                                <span className="truncate max-w-[160px]">
                                  {lead.website.replace(/^https?:\/\/(www\.)?/, '')}
                                </span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                            ) : (
                              <span className="text-slate-500">No website</span>
                            )}
                          </div>
                          {lead.contactName && (
                            <div className="text-slate-300">
                              {lead.contactName}
                              {lead.contactRole ? ` · ${lead.contactRole}` : ''}
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top">
                        <div className="text-xs text-slate-300">{lead.source}</div>
                        <div className="mt-0.5">
                          <VerificationLabel status={lead.verificationStatus} compact />
                        </div>
                        {missing.length > 0 && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Missing: {missing.slice(0, 2).join(', ')}
                            {missing.length > 2 ? ` +${missing.length - 2}` : ''}
                          </div>
                        )}
                      </td>

                      <td
                        className="py-3 px-4 align-top"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          value={lead.stage}
                          onChange={(e) =>
                            onUpdateStage(lead.id, e.target.value as PipelineStage)
                          }
                          aria-label={`Change pipeline stage for ${lead.name}`}
                          className="px-2.5 py-1.5 text-xs font-medium bg-[#0A0D14] border border-[#1E2638] rounded-md text-slate-200 focus:outline-none focus:border-amber-500"
                        >
                          {PIPELINE_STAGES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td
                        className="py-3 px-6 align-top text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectLead(lead, 'ai')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-300 bg-amber-950/50 border border-amber-700/60 rounded-md hover:bg-amber-950 transition-colors whitespace-nowrap shrink-0"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>AI Outreach</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
