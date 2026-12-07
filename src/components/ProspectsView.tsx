import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Download,
  ExternalLink,
  GitMerge,
  Mail,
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
import { formatFollowUpDateLabel, getFollowUpTiming } from '../utils/followUps';
import {
  getLeadQualification,
  type QualificationGrade,
} from '../utils/qualification';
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
  const [qualificationFilter, setQualificationFilter] = useState<QualificationGrade | 'All'>('All');
  const [followUpFilter, setFollowUpFilter] = useState<
    'All' | 'due' | 'scheduled' | 'emailed'
  >('All');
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
      if (qualificationFilter !== 'All') {
        const q = getLeadQualification(lead);
        if (q.grade !== qualificationFilter) return false;
      }
      if (followUpFilter === 'due') {
        const timing = getFollowUpTiming(lead);
        if (timing !== 'overdue' && timing !== 'today') return false;
      } else if (followUpFilter === 'scheduled') {
        if (lead.followUpStatus !== 'scheduled' && !lead.nextFollowUpAt) return false;
      } else if (followUpFilter === 'emailed') {
        if ((lead.emailsSentCount ?? 0) === 0) return false;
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
        lead.followUpNote ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [
    leads,
    searchQuery,
    categoryFilter,
    stageFilter,
    sourceFilter,
    verificationFilter,
    qualificationFilter,
    followUpFilter,
  ]);

  const handleExportCsv = () => {
    const target = filteredLeads.length > 0 ? filteredLeads : leads;
    const csv = exportLeadsToCsv(target);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `idrink-leads-${new Date().toISOString().slice(0, 10)}.csv`;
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

  const [bannerError, setBannerError] = useState(false);

  const selectClass =
    'px-3 py-2 text-xs font-medium text-[#180408] bg-white border border-[#B9828D] rounded-lg focus:outline-none focus:border-[#9E1424]';

  return (
    <div className="space-y-6">
      <div className="relative rounded-xl border border-[#8A2331] overflow-hidden bg-[#5C0E1A] shadow-md">
        {!bannerError && (
          <img
            src="/src/assets/images/idrink_bar_banner.png"
            alt="Warmly lit luxury hospitality bar with champagne bottle and fluted glasses"
            referrerPolicy="no-referrer"
            onError={() => setBannerError(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#4B0A14]/92 via-[#681220]/84 to-[#8C5B18]/68"
        />
        <div className="relative z-10 p-5 sm:p-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#FFE7A3]">
              iDrink Venue Directory &amp; Outreach
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-white mt-0.5">
              Prospects
            </h1>
            <p className="text-sm text-[#FFEFF2] mt-1">
              Search, filter, verify, schedule follow-ups, and send Gmail partner outreach.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {duplicateGroups.length > 0 && (
              <button
                type="button"
                onClick={() => setShowDuplicatesPanel((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  showDuplicatesPanel
                    ? 'bg-[#F6D36B] text-[#24060B] border-[#F6D36B]'
                    : 'bg-[#3C070F]/85 text-[#FFE7A3] border-[#F6D36B]/60 hover:bg-[#3C070F]'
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-white/15 border border-white/35 rounded-lg hover:bg-white/25 transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5 text-[#FFE7A3]" />
              <span>Import CSV</span>
            </button>
            <button
              type="button"
              disabled={leads.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-white/15 border border-white/35 rounded-lg hover:bg-white/25 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-[#FFE7A3]" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={onGoToFind}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#24060B] bg-[#F6D36B] rounded-lg hover:bg-[#FCE08B] transition-colors whitespace-nowrap shrink-0 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Lead</span>
            </button>
          </div>
        </div>
      </div>

      {/* Duplicate Detection Review Panel */}
      {showDuplicatesPanel && duplicateGroups.length > 0 && (
        <div className="bg-[#FBF0D6] border border-[#D9B14C] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#4F3000]">
                Duplicate Businesses Detected
              </h2>
              <p className="text-xs text-[#381018] mt-0.5">
                Merge duplicates to combine notes, contact fields, and verification state into a single prospect.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowDuplicatesPanel(false)}
              className="text-xs font-semibold text-[#9E1424] underline"
            >
              Hide
            </button>
          </div>

          <div className="space-y-3">
            {duplicateGroups.map((group) => (
              <div
                key={group.key}
                className="bg-white border border-[#D9B14C] rounded-lg p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-[#7C4D00]">
                    Match criteria: {group.reasons.join(' · ')}
                  </div>
                  <div className="space-y-1">
                    {group.leads.map((item) => (
                      <div key={item.id} className="text-xs text-[#381018]">
                        <strong className="text-[#180408]">{item.name}</strong> ·{' '}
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
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#9E1424] rounded-lg hover:bg-[#820F1C] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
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
      <div className="bg-[#FFFDFB] border border-[#C8949E] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-8 gap-2.5 shadow-sm">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-[#6E3B46] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, city, contact, email, notes..."
            className="w-full pl-9 pr-3 py-2 text-xs text-[#180408] placeholder:text-[#6E3B46] bg-white border border-[#B9828D] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D4AA46]/30 focus:border-[#9E1424]"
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
          value={qualificationFilter}
          onChange={(e) => setQualificationFilter(e.target.value as QualificationGrade | 'All')}
          aria-label="Filter by qualification grade"
          className={selectClass}
        >
          <option value="All">All Fit Grades</option>
          <option value="high">High Fit Partners (75-100)</option>
          <option value="moderate">Moderate Fit (50-74)</option>
          <option value="risky">High Risk / Incomplete (&lt;50)</option>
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
          value={followUpFilter}
          onChange={(e) =>
            setFollowUpFilter(e.target.value as 'All' | 'due' | 'scheduled' | 'emailed')
          }
          aria-label="Filter by follow-up status"
          className={selectClass}
        >
          <option value="All">All Follow-Ups</option>
          <option value="due">Due / Overdue</option>
          <option value="scheduled">Scheduled</option>
          <option value="emailed">Emailed</option>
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
      <div className="bg-[#FFFDFB] border border-[#C8949E] rounded-xl overflow-hidden shadow-sm">
        <div className="flex items-center justify-between px-6 py-3 border-b border-[#C8949E] bg-[#F6E4E7]">
          <span className="text-xs font-medium text-[#381018]">
            Showing <strong className="font-mono tabular-nums text-[#180408]">{filteredLeads.length}</strong> of{' '}
            <strong className="font-mono tabular-nums text-[#180408]">{leads.length}</strong> prospects
          </span>
        </div>

        {filteredLeads.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-[#180408]">
              {leads.length === 0 ? 'No saved prospects yet' : 'No prospects match the active filters'}
            </p>
            <p className="text-xs text-[#381018] mt-1">
              {leads.length === 0
                ? 'Use Find Leads to add venues manually, import a CSV, or search via Google Places.'
                : 'Clear search or filter selections to view all saved prospects.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F6E4E7] text-xs text-[#381018] border-b border-[#C8949E]">
                <tr>
                  <th className="py-2.5 px-6 font-semibold">Business &amp; Category</th>
                  <th className="py-2.5 px-4 font-semibold">Location</th>
                  <th className="py-2.5 px-4 font-semibold">Contact Details</th>
                  <th className="py-2.5 px-4 font-semibold">Outreach &amp; Follow-Up</th>
                  <th className="py-2.5 px-4 font-semibold">Stage</th>
                  <th className="py-2.5 px-6 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFC0C6]">
                {filteredLeads.map((lead) => {
                  const missing = getMissingContactSummary(lead);
                  const isDup = duplicateLeadIds.has(lead.id);
                  const timing = getFollowUpTiming(lead);
                  const qual = getLeadQualification(lead);

                  return (
                    <tr
                      key={lead.id}
                      onClick={() => onSelectLead(lead, 'details')}
                      className="hover:bg-[#F9EBEE] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-6 align-top">
                        <div className="font-semibold text-[#180408]">
                          {lead.name}
                          {isDup && (
                            <span className="ml-2 text-xs font-semibold text-[#7C4D00]">
                              · Possible duplicate
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#56202C] mt-0.5">{lead.category}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${qual.badgeClass}`}
                          >
                            {qual.label} · {qual.score}/100
                          </span>
                          {lead.rating !== null && lead.rating !== undefined && (
                            <span className="text-[11px] font-mono text-[#7C4D00] font-semibold">
                              ★ {lead.rating.toFixed(1)} ({lead.userRatingCount ?? 0})
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[11px] text-[#56202C]">
                          <span>{lead.source}</span>
                          <span>·</span>
                          <VerificationLabel status={lead.verificationStatus} compact />
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top text-xs text-[#381018] max-w-xs">
                        <div className="font-medium">{lead.city || 'City missing'}</div>
                        <div className="text-[#56202C] truncate max-w-[200px]">
                          {lead.address || 'Address missing'}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top text-xs">
                        <div className="space-y-0.5">
                          <div className="font-mono tabular-nums text-[#180408] font-medium">
                            {lead.phone || (
                              <span className="text-[#56202C] font-sans font-normal">
                                No telephone
                              </span>
                            )}
                          </div>
                          {lead.email && (
                            <div className="text-[#8E101F] font-medium truncate max-w-[180px]">
                              {lead.email}
                            </div>
                          )}
                          <div>
                            {lead.website ? (
                              <a
                                href={lead.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="text-[#9E1424] font-medium hover:underline inline-flex items-center gap-1"
                              >
                                <span className="truncate max-w-[160px]">
                                  {lead.website.replace(/^https?:\/\/(www\.)?/, '')}
                                </span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                            ) : (
                              <span className="text-[#56202C]">No website</span>
                            )}
                          </div>
                          {missing.length > 0 && (
                            <div className="text-[11px] text-[#56202C]">
                              Missing: {missing.slice(0, 2).join(', ')}
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top text-xs space-y-1">
                        {(lead.emailsSentCount ?? 0) > 0 ? (
                          <div className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                            <Mail className="w-3 h-3" />
                            <span>
                              {lead.emailsSentCount} email{lead.emailsSentCount === 1 ? '' : 's'} sent
                            </span>
                          </div>
                        ) : (
                          <div className="text-[#56202C]">Not emailed yet</div>
                        )}

                        {timing === 'overdue' && (
                          <div className="inline-flex items-center gap-1 text-rose-800 font-semibold">
                            <CalendarClock className="w-3 h-3" />
                            <span>Overdue ({formatFollowUpDateLabel(lead.nextFollowUpAt)})</span>
                          </div>
                        )}
                        {timing === 'today' && (
                          <div className="inline-flex items-center gap-1 text-[#7C4D00] font-semibold">
                            <CalendarClock className="w-3 h-3" />
                            <span>Due today</span>
                          </div>
                        )}
                        {timing === 'upcoming' && (
                          <div className="inline-flex items-center gap-1 text-[#381018] font-medium">
                            <CalendarClock className="w-3 h-3 text-[#7C4D00]" />
                            <span>Follow-up {formatFollowUpDateLabel(lead.nextFollowUpAt)}</span>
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
                          className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-[#B9828D] rounded-md text-[#180408] focus:outline-none focus:border-[#9E1424]"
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
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-md transition-colors whitespace-nowrap shrink-0 ${
                            lead.aiOutreach || (lead.emailsSentCount ?? 0) > 0
                              ? 'text-emerald-900 bg-emerald-50 border-emerald-300 hover:bg-emerald-100'
                              : 'text-[#8E101F] bg-[#F9EBEE] border-[#C8949E] hover:bg-[#F2D6DC]'
                          }`}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {(lead.emailsSentCount ?? 0) > 0
                              ? 'Follow-Up'
                              : lead.aiOutreach
                                ? 'Send Draft'
                                : 'Outreach'}
                          </span>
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
