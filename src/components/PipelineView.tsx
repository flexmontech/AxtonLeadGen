import { useMemo, useState } from 'react';
import { CalendarClock, Globe, Mail, Phone, Plus, Search, Sparkles } from 'lucide-react';
import {
  BUSINESS_CATEGORIES,
  PIPELINE_STAGES,
  type BusinessCategory,
  type Lead,
  type PipelineStage,
} from '../types/lead';
import { formatFollowUpDateLabel, getFollowUpTiming } from '../utils/followUps';
import { getLeadQualification } from '../utils/qualification';
import { VerificationLabel } from './VerificationLabel';

interface PipelineViewProps {
  leads: Lead[];
  onUpdateStage: (id: string, stage: PipelineStage) => Promise<void>;
  onSelectLead: (lead: Lead, initialTab?: 'details' | 'ai') => void;
  onGoToFind: () => void;
}

export function PipelineView({
  leads,
  onUpdateStage,
  onSelectLead,
  onGoToFind,
}: PipelineViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<BusinessCategory | 'All'>('All');
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<PipelineStage | null>(null);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      if (categoryFilter !== 'All' && lead.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        lead.name.toLowerCase().includes(q) ||
        lead.city.toLowerCase().includes(q) ||
        lead.contactName.toLowerCase().includes(q)
      );
    });
  }, [leads, searchQuery, categoryFilter]);

  const handleDrop = async (targetStage: PipelineStage) => {
    setDragOverStage(null);
    if (!draggedLeadId) return;
    const lead = leads.find((l) => l.id === draggedLeadId);
    setDraggedLeadId(null);
    if (!lead || lead.stage === targetStage) return;
    await onUpdateStage(lead.id, targetStage);
  };

  const [bannerError, setBannerError] = useState(false);

  return (
    <div className="space-y-6">
      <div className="relative rounded-xl border border-[#8A2331] overflow-hidden bg-[#5C0E1A] shadow-md">
        {!bannerError && (
          <img
            src="/src/assets/images/idrink_light_ruby_coupes_1796595204025.jpg"
            alt="Hands clinking crystal champagne coupes filled with golden and light ruby champagne"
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
              iDrink Partner Onboarding Flow
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-white mt-0.5">
              Pipeline
            </h1>
            <p className="text-sm text-[#FFEFF2] mt-1">
              Move prospects across outreach stages and track Gmail follow-up reminders.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6E3B46] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter pipeline..."
                className="pl-8 pr-3 py-2 text-xs text-[#180408] placeholder:text-[#6E3B46] bg-white border border-[#B9828D] rounded-lg focus:outline-none focus:border-[#F6D36B]"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as BusinessCategory | 'All')}
              aria-label="Filter pipeline by category"
              className="px-3 py-2 text-xs font-medium text-[#180408] bg-white border border-[#B9828D] rounded-lg focus:outline-none focus:border-[#F6D36B]"
            >
              <option value="All">All Categories</option>
              {BUSINESS_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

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

      {/* 6-Stage Horizontal Kanban Board */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-4 items-start">
        {PIPELINE_STAGES.map((stage) => {
          const columnLeads = filteredLeads.filter((l) => l.stage === stage);
          const isOver = dragOverStage === stage;

          return (
            <div
              key={stage}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverStage !== stage) setDragOverStage(stage);
              }}
              onDragLeave={() => {
                if (dragOverStage === stage) setDragOverStage(null);
              }}
              onDrop={() => handleDrop(stage)}
              className={`rounded-xl border p-3 min-h-[380px] transition-colors ${
                isOver
                  ? 'bg-[#FBF0D6] border-[#C68B12]'
                  : 'bg-[#F8ECEE] border-[#C8949E]'
              }`}
            >
              <div className="flex items-center justify-between px-1 pb-3 mb-3 border-b border-[#C8949E]">
                <h2 className="text-xs font-semibold text-[#8E101F]">{stage}</h2>
                <span className="text-xs font-mono tabular-nums font-semibold text-[#381018]">
                  {columnLeads.length}
                </span>
              </div>

              <div className="space-y-3">
                {columnLeads.length === 0 ? (
                  <p className="text-xs font-medium text-[#56202C] text-center py-8 px-2">
                    No prospects in {stage}
                  </p>
                ) : (
                  columnLeads.map((lead) => {
                    const timing = getFollowUpTiming(lead);
                    const qual = getLeadQualification(lead);
                    return (
                      <div
                        key={lead.id}
                        draggable
                        onDragStart={() => setDraggedLeadId(lead.id)}
                        onDragEnd={() => {
                          setDraggedLeadId(null);
                          setDragOverStage(null);
                        }}
                        className="bg-[#FFFDFB] border border-[#C8949E] rounded-lg p-3.5 space-y-2.5 cursor-grab active:cursor-grabbing hover:border-[#9E1424] shadow-sm transition-colors"
                      >
                        <div
                          onClick={() => onSelectLead(lead, 'details')}
                          className="cursor-pointer space-y-1"
                        >
                          <h3 className="text-sm font-semibold text-[#180408] leading-snug">
                            {lead.name}
                          </h3>
                          <p className="text-xs text-[#56202C]">
                            {lead.category}
                            {lead.city ? ` · ${lead.city}` : ''}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <span
                              className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border ${qual.badgeClass}`}
                            >
                              {qual.label} · {qual.score}
                            </span>
                            {lead.rating !== null && lead.rating !== undefined && (
                              <span className="text-[10px] font-mono text-[#7C4D00] font-semibold">
                                ★ {lead.rating.toFixed(1)}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="space-y-1 text-[11px] text-[#381018]">
                          {lead.email ? (
                            <div className="flex items-center gap-1.5 text-[#8E101F] font-medium">
                              <Mail className="w-3 h-3 shrink-0" />
                              <span className="truncate">{lead.email}</span>
                            </div>
                          ) : null}
                          {lead.phone ? (
                            <div className="flex items-center gap-1.5 font-mono tabular-nums">
                              <Phone className="w-3 h-3 text-[#6E3B46] shrink-0" />
                              <span className="truncate">{lead.phone}</span>
                            </div>
                          ) : null}
                          {lead.website ? (
                            <div className="flex items-center gap-1.5">
                              <Globe className="w-3 h-3 text-[#6E3B46] shrink-0" />
                              <span className="truncate">
                                {lead.website.replace(/^https?:\/\/(www\.)?/, '')}
                              </span>
                            </div>
                          ) : null}
                          {!lead.phone && !lead.website && !lead.email && (
                            <div className="text-[#56202C]">No contact details yet</div>
                          )}
                        </div>

                        {(timing === 'overdue' || timing === 'today' || timing === 'upcoming' || (lead.emailsSentCount ?? 0) > 0) && (
                          <div className="text-[11px] font-semibold flex flex-wrap items-center gap-1.5">
                            {timing === 'overdue' && (
                              <span className="inline-flex items-center gap-1 text-rose-800 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">
                                <CalendarClock className="w-3 h-3" />
                                <span>Overdue</span>
                              </span>
                            )}
                            {timing === 'today' && (
                              <span className="inline-flex items-center gap-1 text-[#7C4D00] bg-[#FBF0D6] border border-[#D9B14C] px-1.5 py-0.5 rounded">
                                <CalendarClock className="w-3 h-3" />
                                <span>Due today</span>
                              </span>
                            )}
                            {timing === 'upcoming' && (
                              <span className="inline-flex items-center gap-1 text-[#381018] bg-[#F6E4E7] px-1.5 py-0.5 rounded">
                                <CalendarClock className="w-3 h-3 text-[#7C4D00]" />
                                <span>{formatFollowUpDateLabel(lead.nextFollowUpAt)}</span>
                              </span>
                            )}
                            {(lead.emailsSentCount ?? 0) > 0 && (
                              <span className="text-emerald-800">
                                {lead.emailsSentCount} sent
                              </span>
                            )}
                          </div>
                        )}

                        <div className="pt-1 border-t border-[#DFC0C6] flex items-center justify-between gap-2">
                          <VerificationLabel status={lead.verificationStatus} compact />
                          <button
                            type="button"
                            onClick={() => onSelectLead(lead, 'ai')}
                            title="Open Outreach & Follow-Ups"
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap ${
                              lead.aiOutreach || (lead.emailsSentCount ?? 0) > 0
                                ? 'text-emerald-800 hover:text-emerald-950'
                                : 'text-[#9E1424] hover:text-[#6B0C17]'
                            }`}
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>
                              {(lead.emailsSentCount ?? 0) > 0
                                ? 'Follow-Up'
                                : lead.aiOutreach
                                  ? 'Send Draft'
                                  : 'Outreach'}
                            </span>
                          </button>
                        </div>

                        <div>
                          <select
                            value={lead.stage}
                            onChange={(e) =>
                              onUpdateStage(lead.id, e.target.value as PipelineStage)
                            }
                            aria-label={`Move ${lead.name} to stage`}
                            className="w-full px-2 py-1 text-[11px] font-semibold bg-white border border-[#B9828D] rounded text-[#180408] focus:outline-none focus:border-[#9E1424]"
                          >
                            {PIPELINE_STAGES.map((st) => (
                              <option key={st} value={st}>
                                Stage: {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
