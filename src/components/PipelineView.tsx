import { useMemo, useState } from 'react';
import { Globe, Phone, Plus, Search, Sparkles } from 'lucide-react';
import {
  BUSINESS_CATEGORIES,
  PIPELINE_STAGES,
  type BusinessCategory,
  type Lead,
  type PipelineStage,
} from '../types/lead';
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Pipeline
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Move prospects across outreach stages by dragging cards or selecting a stage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter pipeline..."
              className="pl-8 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 bg-[#121722] border border-[#1E2638] rounded-lg focus:outline-none focus:border-amber-500"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as BusinessCategory | 'All')}
            aria-label="Filter pipeline by category"
            className="px-3 py-2 text-xs text-slate-200 bg-[#121722] border border-[#1E2638] rounded-lg focus:outline-none focus:border-amber-500"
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
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-500 rounded-lg hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Lead</span>
          </button>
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
                  ? 'bg-amber-950/30 border-amber-500/60'
                  : 'bg-[#0E131D] border-[#1E2638]'
              }`}
            >
              <div className="flex items-center justify-between px-1 pb-3 mb-3 border-b border-[#1E2638]">
                <h2 className="text-xs font-semibold text-slate-100">{stage}</h2>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {columnLeads.length}
                </span>
              </div>

              <div className="space-y-3">
                {columnLeads.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8 px-2">
                    No prospects in {stage}
                  </p>
                ) : (
                  columnLeads.map((lead) => (
                    <div
                      key={lead.id}
                      draggable
                      onDragStart={() => setDraggedLeadId(lead.id)}
                      onDragEnd={() => {
                        setDraggedLeadId(null);
                        setDragOverStage(null);
                      }}
                      className="bg-[#121722] border border-[#1E2638] rounded-lg p-3.5 space-y-2.5 cursor-grab active:cursor-grabbing hover:border-slate-600 transition-colors"
                    >
                      <div
                        onClick={() => onSelectLead(lead, 'details')}
                        className="cursor-pointer"
                      >
                        <h3 className="text-sm font-semibold text-slate-100 leading-snug">
                          {lead.name}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {lead.category}
                          {lead.city ? ` · ${lead.city}` : ''}
                        </p>
                      </div>

                      <div className="space-y-1 text-[11px] text-slate-300">
                        {lead.phone ? (
                          <div className="flex items-center gap-1.5 font-mono tabular-nums">
                            <Phone className="w-3 h-3 text-slate-500 shrink-0" />
                            <span className="truncate">{lead.phone}</span>
                          </div>
                        ) : null}
                        {lead.website ? (
                          <div className="flex items-center gap-1.5">
                            <Globe className="w-3 h-3 text-slate-500 shrink-0" />
                            <span className="truncate">
                              {lead.website.replace(/^https?:\/\/(www\.)?/, '')}
                            </span>
                          </div>
                        ) : null}
                        {!lead.phone && !lead.website && !lead.email && (
                          <div className="text-slate-500">No contact details yet</div>
                        )}
                      </div>

                      <div className="pt-1 border-t border-[#1E2638] flex items-center justify-between gap-2">
                        <VerificationLabel status={lead.verificationStatus} compact />
                        <button
                          type="button"
                          onClick={() => onSelectLead(lead, 'ai')}
                          title="Open AI Lead Assistant"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Draft</span>
                        </button>
                      </div>

                      <div>
                        <select
                          value={lead.stage}
                          onChange={(e) =>
                            onUpdateStage(lead.id, e.target.value as PipelineStage)
                          }
                          aria-label={`Move ${lead.name} to stage`}
                          className="w-full px-2 py-1 text-[11px] font-medium bg-[#0A0D14] border border-[#1E2638] rounded text-slate-200 focus:outline-none focus:border-amber-500"
                        >
                          {PIPELINE_STAGES.map((st) => (
                            <option key={st} value={st}>
                              Stage: {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
