import { useState } from 'react';
import { ArrowRight, Building2, Plus, Upload } from 'lucide-react';
import {
  BUSINESS_CATEGORIES,
  PIPELINE_STAGES,
  type Lead,
} from '../types/lead';
import { VerificationLabel } from './VerificationLabel';

interface DashboardViewProps {
  leads: Lead[];
  onNavigate: (tab: 'dashboard' | 'find' | 'prospects' | 'pipeline') => void;
  onOpenCsvImport: () => void;
  onSelectLead: (lead: Lead) => void;
}

const HERO_IMAGE_PATH = '/src/assets/images/nightlife_hero_lounge_1796250019834.jpg';

export function DashboardView({
  leads,
  onNavigate,
  onOpenCsvImport,
  onSelectLead,
}: DashboardViewProps) {
  const [heroImgError, setHeroImgError] = useState(false);

  const totalLeads = leads.length;
  const newProspects = leads.filter((l) => l.stage === 'New').length;
  const qualifiedLeads = leads.filter((l) => l.stage === 'Qualified').length;
  const activePipeline = leads.filter(
    (l) =>
      l.stage === 'Qualified' ||
      l.stage === 'Contacted' ||
      l.stage === 'Interested',
  ).length;
  const convertedLeads = leads.filter((l) => l.stage === 'Converted').length;
  const verifiedCount = leads.filter((l) => l.verificationStatus === 'verified').length;

  const categoryCounts = BUSINESS_CATEGORIES.map((category) => ({
    category,
    count: leads.filter((l) => l.category === category).length,
  }));

  const stageCounts = PIPELINE_STAGES.map((stage) => ({
    stage,
    count: leads.filter((l) => l.stage === stage).length,
  }));

  const maxCategoryCount = Math.max(1, ...categoryCounts.map((c) => c.count));
  const maxStageCount = Math.max(1, ...stageCounts.map((s) => s.count));

  const recentLeads = leads.slice(0, 6);

  return (
    <div className="space-y-8">
      {/* Editorial Nightlife & Hospitality Hero Banner */}
      <section className="relative rounded-xl border border-[#1E2638] overflow-hidden bg-[#121722] min-h-[250px] flex items-end">
        {!heroImgError ? (
          <img
            src={HERO_IMAGE_PATH}
            alt="Warmly lit cocktail lounge, bar, and live music hospitality venue"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgError(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-[#171C2B] via-[#121722] to-[#1F1710] flex items-center justify-end pr-12"
          >
            <Building2 className="w-28 h-28 text-amber-500/15" />
          </div>
        )}

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0A0D14]/95 via-[#0A0D14]/82 to-[#0A0D14]/40"
        />

        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-amber-400">
              Hospitality · Nightlife · Live Entertainment
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-50 text-balance">
              Venue Lead Discovery &amp; Outreach Workspace
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
              Discover and qualify nightclubs, cocktail lounges, restaurants, event venues, live music spaces, and hotel nightlife programs in one focused pipeline.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenCsvImport}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-100 bg-[#121722]/90 border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import CSV</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('find')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-950 bg-amber-500 rounded-lg hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Find or Add Leads</span>
            </button>
          </div>
        </div>
      </section>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#121722] border border-[#1E2638] rounded-xl p-5">
          <p className="text-xs font-medium text-slate-400">Total Leads Discovered</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-slate-50 mt-2">
            {totalLeads}
          </p>
          <p className="text-xs text-slate-400 mt-2">
            {verifiedCount} verified · {totalLeads - verifiedCount} partial or unverified
          </p>
        </div>

        <div className="bg-[#121722] border border-[#1E2638] rounded-xl p-5">
          <p className="text-xs font-medium text-slate-400">New Prospects</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-slate-50 mt-2">
            {newProspects}
          </p>
          <p className="text-xs text-slate-400 mt-2">Awaiting initial qualification</p>
        </div>

        <div className="bg-[#121722] border border-[#1E2638] rounded-xl p-5">
          <p className="text-xs font-medium text-slate-400">Qualified Leads</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-amber-400 mt-2">
            {qualifiedLeads}
          </p>
          <p className="text-xs text-slate-400 mt-2">
            {activePipeline} total active in outreach
          </p>
        </div>

        <div className="bg-[#121722] border border-[#1E2638] rounded-xl p-5">
          <p className="text-xs font-medium text-slate-400">Converted</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-emerald-400 mt-2">
            {convertedLeads}
          </p>
          <p className="text-xs text-slate-400 mt-2">
            {totalLeads > 0
              ? `${Math.round((convertedLeads / totalLeads) * 100)}% of total leads`
              : 'No prospects tracked yet'}
          </p>
        </div>
      </div>

      {totalLeads === 0 ? (
        <div className="bg-[#121722] border border-[#1E2638] rounded-xl p-10 text-center max-w-2xl mx-auto">
          <h2 className="text-lg font-semibold text-slate-100">
            No prospects saved yet
          </h2>
          <p className="text-sm text-slate-400 mt-2 max-w-md mx-auto">
            Start by entering a venue manually, importing an existing CSV list, or searching with the Google Places API when configured.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
            <button
              type="button"
              onClick={() => onNavigate('find')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-500 rounded-lg hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add First Prospect</span>
            </button>
            <button
              type="button"
              onClick={onOpenCsvImport}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-200 bg-[#0E131D] border border-[#1E2638] rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import CSV File</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Breakdown Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#121722] border border-[#1E2638] rounded-xl p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-base font-semibold text-slate-100">
                  Leads by Category
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('prospects')}
                  className="text-xs font-medium text-amber-400 hover:text-amber-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>View all</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="space-y-3.5">
                {categoryCounts.map(({ category, count }) => {
                  const pct = Math.round((count / maxCategoryCount) * 100);
                  return (
                    <div key={category} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-300">{category}</span>
                        <span className="font-mono tabular-nums text-slate-400">
                          {count}
                        </span>
                      </div>
                      <div className="h-2 bg-[#0A0D14] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-500 rounded-full transition-all"
                          style={{ width: `${count > 0 ? Math.max(pct, 4) : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-[#121722] border border-[#1E2638] rounded-xl p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-base font-semibold text-slate-100">
                  Leads by Pipeline Status
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('pipeline')}
                  className="text-xs font-medium text-amber-400 hover:text-amber-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>Open pipeline</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="space-y-3.5">
                {stageCounts.map(({ stage, count }) => {
                  const pct = Math.round((count / maxStageCount) * 100);
                  const barColor =
                    stage === 'Converted'
                      ? 'bg-emerald-500'
                      : stage === 'Not Interested'
                        ? 'bg-slate-600'
                        : stage === 'Interested' || stage === 'Qualified'
                          ? 'bg-amber-500'
                          : 'bg-slate-400';
                  return (
                    <div key={stage} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-300">{stage}</span>
                        <span className="font-mono tabular-nums text-slate-400">
                          {count}
                        </span>
                      </div>
                      <div className="h-2 bg-[#0A0D14] rounded-full overflow-hidden">
                        <div
                          className={`h-full ${barColor} rounded-full transition-all`}
                          style={{ width: `${count > 0 ? Math.max(pct, 4) : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Recent Prospects */}
          <div className="bg-[#121722] border border-[#1E2638] rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#1E2638]">
              <h2 className="text-base font-semibold text-slate-100">
                Recent Prospects
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('prospects')}
                className="text-xs font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap shrink-0"
              >
                Manage all prospects
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#0E131D] text-xs text-slate-400 border-b border-[#1E2638]">
                  <tr>
                    <th className="py-2.5 px-6 font-medium">Business</th>
                    <th className="py-2.5 px-4 font-medium">Location</th>
                    <th className="py-2.5 px-4 font-medium">Source</th>
                    <th className="py-2.5 px-4 font-medium">Verification</th>
                    <th className="py-2.5 px-6 font-medium text-right">Stage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2638]/70">
                  {recentLeads.map((lead) => (
                    <tr
                      key={lead.id}
                      onClick={() => onSelectLead(lead)}
                      className="hover:bg-[#171E2C] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-6">
                        <div className="font-medium text-slate-100">{lead.name}</div>
                        <div className="text-xs text-slate-400">{lead.category}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-300">
                        {lead.city || lead.address || 'Missing location'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-300">
                        {lead.source}
                      </td>
                      <td className="py-3 px-4">
                        <VerificationLabel status={lead.verificationStatus} compact />
                      </td>
                      <td className="py-3 px-6 text-right text-xs font-medium text-slate-200">
                        {lead.stage}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
