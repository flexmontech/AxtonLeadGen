import { useCallback, useEffect, useState } from 'react';
import {
  Kanban,
  LayoutDashboard,
  Menu,
  Search,
  Users,
  X,
} from 'lucide-react';
import {
  bulkImportLeads,
  createLead,
  deleteLead,
  fetchLeads,
  fetchPlacesStatus,
  mergeLeads,
  updateLead,
} from './api/client';
import { CsvImportModal } from './components/CsvImportModal';
import { DashboardView } from './components/DashboardView';
import { FindLeadsView } from './components/FindLeadsView';
import { PipelineView } from './components/PipelineView';
import { ProspectDrawer } from './components/ProspectDrawer';
import { ProspectsView } from './components/ProspectsView';
import type {
  Lead,
  LeadInput,
  PipelineStage,
  PlacesStatusResponse,
} from './types/lead';

type NavTab = 'dashboard' | 'find' | 'prospects' | 'pipeline';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [leads, setLeads] = useState<Lead[]>([]);
  const [placesStatus, setPlacesStatus] = useState<PlacesStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [drawerTab, setDrawerTab] = useState<'details' | 'ai'>('details');
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  }, []);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [loadedLeads, status] = await Promise.all([
        fetchLeads(),
        fetchPlacesStatus(),
      ]);
      setLeads(loadedLeads);
      setPlacesStatus(status);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load application data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const handleSaveLead = async (input: LeadInput): Promise<Lead> => {
    const created = await createLead(input);
    setLeads((prev) => [created, ...prev]);
    showToast(`Saved "${created.name}"`);
    return created;
  };

  const handleUpdateLead = async (id: string, patch: Partial<Lead>): Promise<Lead> => {
    const updated = await updateLead(id, patch);
    setLeads((prev) => prev.map((l) => (l.id === id ? updated : l)));
    if (selectedLead?.id === id) {
      setSelectedLead(updated);
    }
    return updated;
  };

  const handleUpdateStage = async (id: string, stage: PipelineStage) => {
    const updated = await handleUpdateLead(id, { stage });
    showToast(`Moved "${updated.name}" to ${stage}`);
  };

  const handleDeleteLead = async (id: string) => {
    await deleteLead(id);
    setLeads((prev) => prev.filter((l) => l.id !== id));
    showToast('Prospect deleted');
  };

  const handleCsvImport = async (
    imported: LeadInput[],
    strategy: 'skip' | 'update' | 'import_all',
  ) => {
    const res = await bulkImportLeads(imported, strategy);
    setLeads(res.leads);
    showToast(
      `Imported ${res.created} new, updated ${res.updated}, skipped ${res.skipped}`,
    );
    return { created: res.created, updated: res.updated, skipped: res.skipped };
  };

  const handleMergeGroup = async (primaryId: string, duplicateIds: string[]) => {
    const res = await mergeLeads(primaryId, duplicateIds);
    setLeads(res.leads);
    if (selectedLead && duplicateIds.includes(selectedLead.id)) {
      setSelectedLead(res.lead);
    }
    showToast(`Merged duplicate records into "${res.lead.name}"`);
  };

  const handleSelectLead = (lead: Lead, tab: 'details' | 'ai' = 'details') => {
    setSelectedLead(lead);
    setDrawerTab(tab);
  };

  const navItems: { id: NavTab; label: string; icon: typeof LayoutDashboard; count?: number }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'find', label: 'Find Leads', icon: Search },
    { id: 'prospects', label: 'Prospects', icon: Users, count: leads.length },
    { id: 'pipeline', label: 'Pipeline', icon: Kanban },
  ];

  return (
    <div className="min-h-screen flex bg-[#0A0D14] text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-[#0E131D] border-r border-[#1E2638] shrink-0">
        <div className="h-16 px-6 flex items-center border-b border-[#1E2638]">
          <span className="font-display text-base font-bold tracking-tight text-slate-50 whitespace-nowrap">
            Nightlife Leads
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-1" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                  active
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-slate-50 hover:bg-[#161D2C]'
                }`}
              >
                <span className="flex items-center gap-3 whitespace-nowrap">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      active ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#1E2638] text-xs text-slate-400 space-y-1">
          <div className="font-medium text-slate-200">Discovery Mode</div>
          <div>
            {placesStatus?.configured
              ? 'Manual, CSV & Places API'
              : 'Manual Entry & CSV Import'}
          </div>
        </div>
      </aside>

      {/* Mobile Header + Main Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden h-14 px-4 bg-[#0E131D] border-b border-[#1E2638] flex items-center justify-between sticky top-0 z-30">
          <span className="font-display text-base font-bold tracking-tight text-slate-50 whitespace-nowrap">
            Nightlife Leads
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="p-2 text-slate-300 hover:bg-[#161D2C] rounded-lg"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </header>

        {mobileMenuOpen && (
          <nav
            className="lg:hidden bg-[#0E131D] border-b border-[#1E2638] px-4 py-3 space-y-1"
            aria-label="Mobile navigation"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-sm font-medium rounded-lg ${
                    active
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-[#161D2C]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span className="text-xs font-mono tabular-nums">{item.count}</span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        <main className="flex-1 p-5 sm:p-8 max-w-[1440px] w-full mx-auto">
          {loading ? (
            <div className="space-y-4">
              <div className="h-56 w-full bg-[#121722] border border-[#1E2638] rounded-xl animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-28 bg-[#121722] border border-[#1E2638] rounded-xl animate-pulse"
                  />
                ))}
              </div>
            </div>
          ) : loadError ? (
            <div className="bg-rose-950/40 border border-rose-800/60 rounded-xl p-6 text-sm text-rose-200 flex items-center justify-between gap-4">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={loadInitialData}
                className="px-4 py-2 text-xs font-medium bg-[#121722] border border-rose-700/60 rounded-lg hover:bg-rose-950/60"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  leads={leads}
                  onNavigate={setActiveTab}
                  onOpenCsvImport={() => setCsvModalOpen(true)}
                  onSelectLead={(lead) => handleSelectLead(lead, 'details')}
                />
              )}
              {activeTab === 'find' && (
                <FindLeadsView
                  existingLeads={leads}
                  placesStatus={placesStatus}
                  onSaveLead={handleSaveLead}
                  onOpenCsvImport={() => setCsvModalOpen(true)}
                  onSelectLead={(lead) => handleSelectLead(lead, 'details')}
                />
              )}
              {activeTab === 'prospects' && (
                <ProspectsView
                  leads={leads}
                  onSelectLead={handleSelectLead}
                  onUpdateStage={handleUpdateStage}
                  onMergeGroup={handleMergeGroup}
                  onOpenCsvImport={() => setCsvModalOpen(true)}
                  onGoToFind={() => setActiveTab('find')}
                />
              )}
              {activeTab === 'pipeline' && (
                <PipelineView
                  leads={leads}
                  onUpdateStage={handleUpdateStage}
                  onSelectLead={handleSelectLead}
                  onGoToFind={() => setActiveTab('find')}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals & Drawers */}
      <CsvImportModal
        isOpen={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        existingLeads={leads}
        onConfirmImport={handleCsvImport}
      />

      <ProspectDrawer
        lead={selectedLead}
        initialTab={drawerTab}
        onClose={() => setSelectedLead(null)}
        onUpdateLead={handleUpdateLead}
        onDeleteLead={handleDeleteLead}
        onLeadReplaced={(updated) => {
          setLeads((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
          setSelectedLead(updated);
        }}
      />

      {/* Action Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-amber-500 text-slate-950 text-xs font-semibold rounded-lg shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
