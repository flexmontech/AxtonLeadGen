import { useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  ExternalLink,
  Mail,
  Plus,
  Smartphone,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  BUSINESS_CATEGORIES,
  PIPELINE_STAGES,
  type Lead,
} from '../types/lead';
import {
  formatFollowUpDateLabel,
  getFollowUpTiming,
  isFollowUpDue,
} from '../utils/followUps';
import { VerificationLabel } from './VerificationLabel';

interface DashboardViewProps {
  leads: Lead[];
  localBackupCount: number;
  restoringBackup: boolean;
  onRestoreLocalBackup: () => void;
  onNavigate: (tab: 'dashboard' | 'find' | 'prospects' | 'pipeline') => void;
  onOpenCsvImport: () => void;
  onSelectLead: (lead: Lead, initialTab?: 'details' | 'ai') => void;
}

const HERO_CHAMPAGNE_IMAGE = '/src/assets/images/idrink_light_ruby_coupes_1796595204025.jpg';
const APP_STORE_URL = 'https://apps.apple.com/us/app/idrinkapp-skip-the-wait/id6761209855';

const SHOWCASE_CARDS = [
  {
    id: 'partner-bar',
    image: '/src/assets/images/idrink_partners.png',
    alt: 'Bartender pouring cocktail with iDrink mobile order confirmation on the bar',
    eyebrow: 'idrinkapp.com · Venue Operations',
    title: 'Bar & Partner Fulfillment',
    caption: 'Staff receive mobile drink orders in real time to clear peak-hour queues.',
    objectPos: 'object-center',
  },
  {
    id: 'app-toast',
    image: '/src/assets/images/idrink_app_toast.jpg',
    alt: 'iDrink mobile app screen showing hands raising cocktails in golden candlelight',
    eyebrow: 'Apple App Store · iDrink by Zipoura',
    title: 'The Ultimate Nightlife Experience',
    caption: 'Guests order ahead from their phone and skip leaving cards behind the bar.',
    objectPos: 'object-top',
  },
  {
    id: 'vip-pickup',
    image: '/src/assets/images/idrink_vip.png',
    alt: 'Nightlife guest holding a drink and iDrink ready-for-pickup alert on mobile',
    eyebrow: 'idrinkapp.com · VIP Pickup Flow',
    title: 'Ready-for-Pickup Alerts',
    caption: 'In-app status updates notify VIP guests the moment drinks are crafted.',
    objectPos: 'object-top',
  },
];

export function DashboardView({
  leads,
  localBackupCount,
  restoringBackup,
  onRestoreLocalBackup,
  onNavigate,
  onOpenCsvImport,
  onSelectLead,
}: DashboardViewProps) {
  const [heroImgError, setHeroImgError] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const markImageBroken = (key: string) => {
    setBrokenImages((prev) => ({ ...prev, [key]: true }));
  };

  const totalLeads = leads.length;
  const activePipeline = leads.filter(
    (l) =>
      l.stage === 'Qualified' ||
      l.stage === 'Contacted' ||
      l.stage === 'Interested',
  ).length;
  const convertedLeads = leads.filter((l) => l.stage === 'Converted').length;
  const verifiedCount = leads.filter((l) => l.verificationStatus === 'verified').length;
  const draftsReadyCount = leads.filter((l) => Boolean(l.aiOutreach)).length;
  const totalEmailsSent = leads.reduce(
    (sum, lead) => sum + (lead.emailsSentCount ?? 0),
    0,
  );
  const dueFollowUps = leads.filter((l) => isFollowUpDue(l));
  const scheduledFollowUps = leads
    .filter((l) => {
      const timing = getFollowUpTiming(l);
      return timing === 'overdue' || timing === 'today' || timing === 'upcoming';
    })
    .sort((a, b) =>
      (a.nextFollowUpAt || '').localeCompare(b.nextFollowUpAt || ''),
    );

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
      {/* High-Contrast Ruby & Champagne Gold Hero Banner + App Store Showcase */}
      <section className="relative rounded-xl border border-[#8A2331] overflow-hidden bg-[#5C0E1A] min-h-[290px] flex items-center shadow-md">
        {!heroImgError ? (
          <img
            src={HERO_CHAMPAGNE_IMAGE}
            alt="Hands clinking crystal champagne coupes filled with golden and light ruby champagne"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgError(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-[#6E1220] via-[#8E1C2D] to-[#9E6A18] flex items-center justify-end pr-12"
          >
            <Sparkles className="w-28 h-28 text-[#F7D774]/35" />
          </div>
        )}

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#4B0A14]/92 via-[#681220]/82 to-[#8C5B18]/65"
        />

        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col xl:flex-row xl:items-center justify-between gap-8">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold text-[#FFE7A3]">
              iDrink by Zipoura · Hospitality &amp; Nightlife Partner Outreach
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white text-balance">
              Partner Venue Discovery &amp; Sales Workspace
            </h1>
            <p className="text-sm text-[#FFEFF2] leading-relaxed max-w-xl">
              Find bars, cocktail lounges, nightclubs, live music spaces, and hotel nightlife venues ready to join the{' '}
              <span className="text-[#FFE7A3] font-semibold">iDrink</span> order-ahead mobile network on the Apple App Store.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('find')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#24060B] bg-[#F6D36B] rounded-lg hover:bg-[#FCE08B] transition-colors shadow-sm whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Find or Add Leads</span>
              </button>
              <button
                type="button"
                onClick={onOpenCsvImport}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-white/15 border border-white/35 rounded-lg hover:bg-white/25 transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5 text-[#FFE7A3]" />
                <span>Import CSV</span>
              </button>
              <a
                href={APP_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#FFE7A3] bg-[#3C070F]/80 border border-[#F6D36B]/55 rounded-lg hover:bg-[#3C070F] transition-colors whitespace-nowrap shrink-0"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>iDrink on App Store</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* Strategic Apple App Store Mobile Previews */}
          <div className="hidden lg:flex items-center gap-3 shrink-0">
            <a
              href={APP_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              title="View iDrinkapp: Skip the Wait on the Apple App Store"
              className="group block w-[124px] aspect-[9/19.5] rounded-2xl overflow-hidden border-2 border-[#F6D36B] bg-[#24060B] shadow-xl transition-transform duration-200 hover:-translate-y-1"
            >
              {!brokenImages['hero-roles'] ? (
                <img
                  src="/src/assets/images/idrink_app_roles.jpg"
                  alt="iDrink iOS app screen showing VIP and Partner venue onboarding options"
                  referrerPolicy="no-referrer"
                  onError={() => markImageBroken('hero-roles')}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-2 text-center text-[11px] text-[#FFE7A3]">
                  iDrink Partner App
                </div>
              )}
            </a>
            <a
              href={APP_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              title="View iDrinkapp: Skip the Wait on the Apple App Store"
              className="group block w-[124px] aspect-[9/19.5] rounded-2xl overflow-hidden border-2 border-white/75 bg-[#24060B] shadow-xl translate-y-2 transition-transform duration-200 hover:translate-y-1"
            >
              {!brokenImages['hero-home'] ? (
                <img
                  src="/src/assets/images/idrink_app_home.jpg"
                  alt="iDrink iOS app screen showing participating nightlife venues in light pink cards"
                  referrerPolicy="no-referrer"
                  onError={() => markImageBroken('hero-home')}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-2 text-center text-[11px] text-[#FFE7A3]">
                  iDrink Venue Feed
                </div>
              )}
            </a>
          </div>
        </div>
      </section>

      {localBackupCount > 0 && totalLeads === 0 && (
        <div className="bg-[#FBF0D6] border border-[#D9B14C] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium text-[#4F3000]">
            Found <strong>{localBackupCount}</strong> prospect{localBackupCount === 1 ? '' : 's'} saved earlier in this browser. Sync them to your cloud database so they persist everywhere.
          </p>
          <button
            type="button"
            disabled={restoringBackup}
            onClick={onRestoreLocalBackup}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#9E1424] rounded-lg hover:bg-[#820F1C] disabled:opacity-50"
          >
            {restoringBackup ? 'Syncing...' : 'Sync Local Backup to Cloud'}
          </button>
        </div>
      )}

      {/* KPI Strip — Solid High-Contrast Pearl Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#FFFDFB] border border-[#C8949E] rounded-xl p-5 shadow-sm">
          <p className="text-xs font-semibold text-[#56202C]">Total Leads Saved</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-[#180408] mt-2">
            {totalLeads}
          </p>
          <p className="text-xs text-[#381018] mt-2">
            {verifiedCount} verified · {activePipeline} active pipeline
          </p>
        </div>

        <div className="bg-[#FFFDFB] border border-[#C8949E] rounded-xl p-5 shadow-sm">
          <p className="text-xs font-semibold text-[#56202C]">Emails Sent via Gmail</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-[#9E1424] mt-2">
            {totalEmailsSent}
          </p>
          <p className="text-xs text-[#381018] mt-2">
            {draftsReadyCount} AI pitch draft{draftsReadyCount === 1 ? '' : 's'} saved
          </p>
        </div>

        <div className="bg-[#FFFDFB] border border-[#D4AA46] rounded-xl p-5 shadow-sm">
          <p className="text-xs font-semibold text-[#56202C]">Follow-Ups Due</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-[#7C4D00] mt-2">
            {dueFollowUps.length}
          </p>
          <p className="text-xs text-[#381018] mt-2">
            {scheduledFollowUps.length} total scheduled follow-ups
          </p>
        </div>

        <div className="bg-[#FFFDFB] border border-[#C8949E] rounded-xl p-5 shadow-sm">
          <p className="text-xs font-semibold text-[#56202C]">Converted Venues</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-emerald-800 mt-2">
            {convertedLeads}
          </p>
          <p className="text-xs text-[#381018] mt-2">
            {totalLeads > 0
              ? `${Math.round((convertedLeads / totalLeads) * 100)}% conversion rate`
              : 'No prospects tracked yet'}
          </p>
        </div>
      </div>

      {/* Follow-Ups Due & Outreach Queue */}
      {scheduledFollowUps.length > 0 && (
        <section className="bg-[#FFFDFB] border border-[#D4AA46] rounded-xl overflow-hidden shadow-sm">
          <div className="px-6 py-4 bg-[#FBF0D6] border-b border-[#D9B14C] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#7C4D00]" />
              <h2 className="text-sm font-semibold text-[#4F3000]">
                Outreach &amp; Email Follow-Up Queue
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('prospects')}
              className="text-xs font-semibold text-[#8E101F] hover:underline"
            >
              Open Prospects Directory →
            </button>
          </div>
          <div className="divide-y divide-[#DFC0C6]">
            {scheduledFollowUps.slice(0, 6).map((lead) => {
              const timing = getFollowUpTiming(lead);
              return (
                <div
                  key={lead.id}
                  className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F9EBEE]"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#180408]">
                        {lead.name}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                          timing === 'overdue'
                            ? 'bg-rose-100 text-rose-900'
                            : timing === 'today'
                              ? 'bg-[#F6D36B] text-[#24060B]'
                              : 'bg-[#F6E4E7] text-[#381018]'
                        }`}
                      >
                        {timing === 'overdue'
                          ? `Overdue (${formatFollowUpDateLabel(lead.nextFollowUpAt)})`
                          : timing === 'today'
                            ? 'Due today'
                            : `Scheduled ${formatFollowUpDateLabel(lead.nextFollowUpAt)}`}
                      </span>
                    </div>
                    <p className="text-xs text-[#56202C] truncate">
                      {lead.followUpNote || 'Follow up on iDrink partnership outreach'}
                      {lead.email ? ` · ${lead.email}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectLead(lead, 'ai')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#9E1424] rounded-lg hover:bg-[#820F1C] transition-colors shrink-0"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Open Outreach</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Strategic idrinkapp.com & App Store Visual Showcase */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#180408]">
              iDrink Web &amp; Mobile Ecosystem
            </h2>
            <p className="text-xs font-medium text-[#381018] mt-0.5">
              Reference visuals from idrinkapp.com and the iOS app for live partner conversations
            </p>
          </div>
          <a
            href="https://www.idrinkapp.com"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-[#8E101F] hover:text-[#5E0A14] underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>Visit idrinkapp.com</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {SHOWCASE_CARDS.map((card) => (
            <div
              key={card.id}
              className="bg-[#FFFDFB] border border-[#C8949E] rounded-xl overflow-hidden flex flex-col shadow-sm"
            >
              <div className="aspect-[4/5] w-full bg-[#F6E4E7] overflow-hidden">
                {!brokenImages[card.id] ? (
                  <img
                    src={card.image}
                    alt={card.alt}
                    referrerPolicy="no-referrer"
                    onError={() => markImageBroken(card.id)}
                    className={`w-full h-full object-cover ${card.objectPos}`}
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#FBF0D6] to-[#F4D3DA] flex items-center justify-center p-6 text-center text-xs font-semibold text-[#7D101D]">
                    {card.title}
                  </div>
                )}
              </div>
              <div className="p-4 space-y-1 border-t border-[#C8949E]">
                <p className="text-[11px] font-semibold text-[#7C4D00]">{card.eyebrow}</p>
                <h3 className="text-sm font-semibold text-[#180408]">{card.title}</h3>
                <p className="text-xs text-[#381018] leading-relaxed">{card.caption}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {totalLeads === 0 ? (
        <div className="bg-[#FFFDFB] border border-[#C8949E] rounded-xl p-10 text-center max-w-2xl mx-auto shadow-sm">
          <h2 className="text-lg font-semibold text-[#180408]">
            No prospects saved yet
          </h2>
          <p className="text-sm text-[#381018] mt-2 max-w-md mx-auto">
            Start by searching live venues via Google Places API, entering a venue manually, or importing an existing CSV list.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
            <button
              type="button"
              onClick={() => onNavigate('find')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#9E1424] rounded-lg hover:bg-[#820F1C] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add First Prospect</span>
            </button>
            <button
              type="button"
              onClick={onOpenCsvImport}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#180408] bg-[#F6E4E7] border border-[#B9828D] rounded-lg hover:bg-[#EFD3D8] transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5 text-[#9E1424]" />
              <span>Import CSV File</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Breakdown Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#FFFDFB] border border-[#C8949E] rounded-xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-base font-semibold text-[#180408]">
                  Leads by Category
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('prospects')}
                  className="text-xs font-semibold text-[#9E1424] hover:text-[#6B0C17] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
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
                        <span className="font-semibold text-[#180408]">{category}</span>
                        <span className="font-mono tabular-nums font-semibold text-[#56202C]">
                          {count}
                        </span>
                      </div>
                      <div className="h-2.5 bg-[#EFE0E3] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#C68B12] via-[#D46D36] to-[#9E1424] rounded-full transition-all"
                          style={{ width: `${count > 0 ? Math.max(pct, 4) : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-[#FFFDFB] border border-[#C8949E] rounded-xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-base font-semibold text-[#180408]">
                  Leads by Pipeline Status
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('pipeline')}
                  className="text-xs font-semibold text-[#9E1424] hover:text-[#6B0C17] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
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
                      ? 'bg-emerald-700'
                      : stage === 'Not Interested'
                        ? 'bg-[#9E7881]'
                        : stage === 'Interested' || stage === 'Qualified'
                          ? 'bg-[#C68B12]'
                          : 'bg-[#B91C2C]';
                  return (
                    <div key={stage} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#180408]">{stage}</span>
                        <span className="font-mono tabular-nums font-semibold text-[#56202C]">
                          {count}
                        </span>
                      </div>
                      <div className="h-2.5 bg-[#EFE0E3] rounded-full overflow-hidden">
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
          <div className="bg-[#FFFDFB] border border-[#C8949E] rounded-xl overflow-hidden shadow-sm">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#C8949E]">
              <h2 className="text-base font-semibold text-[#180408]">
                Recent Prospects
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('prospects')}
                className="text-xs font-semibold text-[#9E1424] hover:text-[#6B0C17] whitespace-nowrap shrink-0"
              >
                Manage all prospects
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F6E4E7] text-xs text-[#381018] border-b border-[#C8949E]">
                  <tr>
                    <th className="py-2.5 px-6 font-semibold">Business</th>
                    <th className="py-2.5 px-4 font-semibold">Location</th>
                    <th className="py-2.5 px-4 font-semibold">Source</th>
                    <th className="py-2.5 px-4 font-semibold">Verification</th>
                    <th className="py-2.5 px-6 font-semibold text-right">Stage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DFC0C6]">
                  {recentLeads.map((lead) => (
                    <tr
                      key={lead.id}
                      onClick={() => onSelectLead(lead, 'details')}
                      className="hover:bg-[#F9EBEE] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-6">
                        <div className="font-semibold text-[#180408]">{lead.name}</div>
                        <div className="text-xs text-[#56202C]">{lead.category}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#381018]">
                        {lead.city || lead.address || 'Missing location'}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#381018]">
                        {lead.source}
                      </td>
                      <td className="py-3 px-4">
                        <VerificationLabel status={lead.verificationStatus} compact />
                      </td>
                      <td className="py-3 px-6 text-right text-xs font-semibold text-[#9E1424]">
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
