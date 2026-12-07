import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Kanban,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Play,
  RotateCcw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { fetchPlacesStatus } from './api/client';
import { ChatbotWidget } from './components/ChatbotWidget';
import { CsvImportModal } from './components/CsvImportModal';
import { DashboardView } from './components/DashboardView';
import { FindLeadsView } from './components/FindLeadsView';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { PipelineView } from './components/PipelineView';
import { ProspectDrawer } from './components/ProspectDrawer';
import { ProspectsView } from './components/ProspectsView';
import {
  connectGmailSession,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './firebase';
import {
  bulkImportDemoLeads,
  createDemoLead,
  deleteDemoLead,
  loadDemoLeads,
  mergeDemoLeads,
  recordDemoEmailLog,
  resetDemoWorkspace,
  updateDemoLead,
} from './services/demoWorkspace';
import {
  bulkImportLeadsInFirestore,
  createLeadInFirestore,
  deleteLeadInFirestore,
  mergeLeadsInFirestore,
  subscribeUserLeads,
  updateLeadInFirestore,
  upsertUserProfile,
} from './services/firestoreLeads';
import type {
  EmailLog,
  EmailLogKind,
  Lead,
  LeadInput,
  PipelineStage,
  PlacesStatusResponse,
} from './types/lead';
import { isFollowUpDue } from './utils/followUps';

type NavTab = 'dashboard' | 'find' | 'prospects' | 'pipeline';

const LEADS_BACKUP_KEY = 'idrink_leads_backup_v1';
const DEMO_MODE_SESSION_KEY = 'idrink_demo_mode_active';

function readLocalLeadsBackup(): Lead[] {
  try {
    const raw = window.localStorage.getItem(LEADS_BACKUP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Lead[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [demoMode, setDemoMode] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(DEMO_MODE_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [hasGmailToken, setHasGmailToken] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [leads, setLeads] = useState<Lead[]>([]);
  const [placesStatus, setPlacesStatus] = useState<PlacesStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<'details' | 'ai'>('details');
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);
  const [restoringBackup, setRestoringBackup] = useState(false);

  const localBackupLeads = useMemo(() => readLocalLeadsBackup(), []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth((nextUser, tokenPresent) => {
      setUser(nextUser);
      setHasGmailToken(tokenPresent || Boolean(getAccessToken()));
      setAuthReady(true);
      if (nextUser) {
        setDemoMode(false);
        try {
          window.sessionStorage.removeItem(DEMO_MODE_SESSION_KEY);
        } catch {
          // Ignore
        }
        void upsertUserProfile(nextUser).catch(() => undefined);
      } else if (!demoMode) {
        setLeads([]);
        setSelectedLeadId(null);
      }
    });
    return unsubscribe;
  }, [demoMode]);

  useEffect(() => {
    fetchPlacesStatus()
      .then(setPlacesStatus)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!authReady) return;

    if (user?.uid) {
      setLoading(true);
      setLoadError('');
      const unsubscribe = subscribeUserLeads(
        user.uid,
        (cloudLeads) => {
          setLeads(cloudLeads);
          setLoading(false);
        },
        (err) => {
          setLoadError(err.message);
          setLoading(false);
        },
      );
      return unsubscribe;
    }

    if (demoMode) {
      setLeads(loadDemoLeads());
      setLoadError('');
      setLoading(false);
      return;
    }

    setLoading(false);
  }, [authReady, user?.uid, demoMode]);

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) ?? null,
    [leads, selectedLeadId],
  );

  const dueFollowUpsCount = useMemo(
    () => leads.filter((l) => isFollowUpDue(l)).length,
    [leads],
  );

  const handleEnterDemoMode = () => {
    try {
      window.sessionStorage.setItem(DEMO_MODE_SESSION_KEY, '1');
    } catch {
      // Ignore
    }
    setDemoMode(true);
    setLeads(loadDemoLeads());
    setActiveTab('dashboard');
    showToast('Entered Guest Session with premier venues');
  };

  const handleResetDemoData = () => {
    const reset = resetDemoWorkspace();
    setLeads(reset);
    setSelectedLeadId(null);
    showToast('Premier venues restored');
  };

  const handleExitDemoMode = () => {
    try {
      window.sessionStorage.removeItem(DEMO_MODE_SESSION_KEY);
    } catch {
      // Ignore
    }
    setDemoMode(false);
    setLeads([]);
    setSelectedLeadId(null);
  };

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      const result = await googleSignIn();
      setDemoMode(false);
      try {
        window.sessionStorage.removeItem(DEMO_MODE_SESSION_KEY);
      } catch {
        // Ignore
      }
      setUser(result.user);
      setHasGmailToken(Boolean(result.accessToken));
      await upsertUserProfile(result.user);
      showToast(`Signed in as ${result.user.email ?? 'Google User'}`);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In failed. Please try again.',
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleConnectGmail = async () => {
    try {
      await connectGmailSession();
      setHasGmailToken(true);
      showToast('Gmail sending connected');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to connect Gmail.');
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setHasGmailToken(false);
    setDemoMode(false);
    try {
      window.sessionStorage.removeItem(DEMO_MODE_SESSION_KEY);
    } catch {
      // Ignore
    }
    setLeads([]);
    setSelectedLeadId(null);
  };

  const handleRestoreLocalBackup = async () => {
    if (!user?.uid || localBackupLeads.length === 0) return;
    setRestoringBackup(true);
    try {
      const inputs: LeadInput[] = localBackupLeads.map((l) => ({
        name: l.name,
        category: l.category,
        address: l.address,
        city: l.city,
        country: l.country,
        website: l.website,
        phone: l.phone,
        email: l.email,
        contactName: l.contactName,
        contactRole: l.contactRole,
        source: l.source,
        sourceRef: l.sourceRef,
        verificationStatus: l.verificationStatus,
        verifiedFields: l.verifiedFields,
        stage: l.stage,
        notes: l.notes,
        googleMapsUri: l.googleMapsUri,
        rating: l.rating,
        userRatingCount: l.userRatingCount,
      }));
      const res = await bulkImportLeadsInFirestore(user.uid, leads, inputs, 'skip');
      window.localStorage.removeItem(LEADS_BACKUP_KEY);
      showToast(`Synced ${res.created} saved prospect${res.created === 1 ? '' : 's'} to cloud`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setRestoringBackup(false);
    }
  };

  const isDemoSession = Boolean(demoMode && !user);

  const handleSaveLead = async (input: LeadInput): Promise<Lead> => {
    if (isDemoSession) {
      const created = createDemoLead(input);
      setLeads((prev) => [created, ...prev]);
      showToast(`Saved "${created.name}" to workspace`);
      return created;
    }
    if (!user?.uid) throw new Error('Sign in required.');
    const created = await createLeadInFirestore(user.uid, input);
    showToast(`Saved "${created.name}"`);
    return created;
  };

  const handleUpdateLead = async (id: string, patch: Partial<Lead>): Promise<Lead> => {
    if (isDemoSession) {
      const res = updateDemoLead(leads, id, patch);
      setLeads(res.leads);
      return res.updated;
    }
    const current = leads.find((l) => l.id === id);
    if (!current) throw new Error('Prospect record not found.');
    return updateLeadInFirestore(id, current, patch);
  };

  const handleUpdateStage = async (id: string, stage: PipelineStage) => {
    const updated = await handleUpdateLead(id, { stage });
    showToast(`Moved "${updated.name}" to ${stage}`);
  };

  const handleDeleteLead = async (id: string) => {
    if (isDemoSession) {
      setLeads((prev) => deleteDemoLead(prev, id));
      if (selectedLeadId === id) setSelectedLeadId(null);
      showToast('Prospect deleted from workspace');
      return;
    }
    await deleteLeadInFirestore(id);
    if (selectedLeadId === id) {
      setSelectedLeadId(null);
    }
    showToast('Prospect deleted');
  };

  const handleCsvImport = async (
    imported: LeadInput[],
    strategy: 'skip' | 'update' | 'import_all',
  ) => {
    if (isDemoSession) {
      const res = bulkImportDemoLeads(leads, imported, strategy);
      setLeads(res.leads);
      showToast(
        `Imported ${res.created} new, updated ${res.updated}, skipped ${res.skipped}`,
      );
      return { created: res.created, updated: res.updated, skipped: res.skipped };
    }
    if (!user?.uid) throw new Error('Sign in required.');
    const res = await bulkImportLeadsInFirestore(user.uid, leads, imported, strategy);
    showToast(
      `Imported ${res.created} new, updated ${res.updated}, skipped ${res.skipped}`,
    );
    return res;
  };

  const handleMergeGroup = async (primaryId: string, duplicateIds: string[]) => {
    if (isDemoSession) {
      const res = mergeDemoLeads(leads, primaryId, duplicateIds);
      if (res) {
        setLeads(res.leads);
        if (selectedLeadId && duplicateIds.includes(selectedLeadId)) {
          setSelectedLeadId(res.merged.id);
        }
        showToast(`Merged duplicate records into "${res.merged.name}"`);
      }
      return;
    }
    const merged = await mergeLeadsInFirestore(primaryId, duplicateIds, leads);
    if (merged) {
      if (selectedLeadId && duplicateIds.includes(selectedLeadId)) {
        setSelectedLeadId(merged.id);
      }
      showToast(`Merged duplicate records into "${merged.name}"`);
    }
  };

  const handleRecordDemoEmail = (params: {
    lead: Lead;
    to: string;
    subject: string;
    body: string;
    kind: EmailLogKind;
    nextFollowUpAt: string;
    followUpNote: string;
    advanceStageToContacted: boolean;
  }): EmailLog => {
    const res = recordDemoEmailLog({
      currentLeads: leads,
      ...params,
    });
    setLeads(res.leads);
    return res.log;
  };

  const handleSelectLead = (lead: Lead, tab: 'details' | 'ai' = 'details') => {
    setSelectedLeadId(lead.id);
    setDrawerTab(tab);
  };

  const navItems: {
    id: NavTab;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      count: dueFollowUpsCount || undefined,
    },
    { id: 'find', label: 'Find Leads', icon: Search },
    { id: 'prospects', label: 'Prospects', icon: Users, count: leads.length },
    { id: 'pipeline', label: 'Pipeline', icon: Kanban },
  ];

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="bg-[#FFFDFB] border border-[#C8949E] rounded-2xl px-8 py-6 shadow-lg text-sm font-semibold text-[#381018]">
          Loading workspace...
        </div>
      </div>
    );
  }

  if (!user && !demoMode) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#FFFDFB] border border-[#C8949E] rounded-2xl overflow-hidden shadow-2xl">
          <div className="px-8 py-7 bg-gradient-to-br from-[#6E1220] via-[#590D18] to-[#470912] text-white text-center space-y-3 border-b border-[#8A2331]">
            <div className="flex justify-center">
              {!logoError ? (
                <img
                  src="/src/assets/images/idrink_logo.png"
                  alt="iDrink"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="h-14 w-auto object-contain select-none"
                />
              ) : (
                <span className="font-display text-2xl font-bold text-[#F7D774]">
                  iDrink
                </span>
              )}
            </div>
            <h1 className="text-xl font-semibold text-white">
              Partner Lead Gen &amp; Outreach
            </h1>
            <p className="text-xs text-[#FFE7A3] leading-relaxed">
              Client demo mode with venues, or sign in with Google for live outreach.
            </p>
          </div>

          <div className="p-8 space-y-4 text-center">
            <div className="flex justify-center">
              <GoogleSignInButton
                onClick={handleGoogleSignIn}
                disabled={signingIn}
                label={signingIn ? 'Signing in...' : 'Sign in with Google'}
              />
            </div>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[#DFC0C6]" />
              <span className="mx-3 text-[11px] font-semibold uppercase tracking-wider text-[#6E3B46]">
                Or
              </span>
              <div className="flex-grow border-t border-[#DFC0C6]" />
            </div>

            <button
              type="button"
              onClick={handleEnterDemoMode}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#24060B] bg-[#F6D36B] border border-[#C68B12] rounded-lg hover:bg-[#FCE08B] transition-colors shadow-sm"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Instant Guest Access</span>
            </button>

            {authError && (
              <div className="bg-rose-50 border border-rose-300 text-rose-950 text-xs rounded-lg p-3 text-left">
                {authError}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex text-[#180408]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-gradient-to-b from-[#6E1220] via-[#590D18] to-[#470912] border-r border-[#8A2331] text-white shrink-0 shadow-md">
        <div className="h-[76px] px-6 flex items-center border-b border-white/15 bg-[#4D0A14]/60">
          {!logoError ? (
            <img
              src="/src/assets/images/idrink_logo.png"
              alt="iDrink"
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="h-11 w-auto object-contain select-none"
            />
          ) : (
            <span className="font-display text-lg font-bold tracking-tight text-[#F7D774] whitespace-nowrap">
              iDrink
            </span>
          )}
        </div>

        <nav className="flex-1 p-4 space-y-1.5" aria-label="Primary navigation">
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
                    ? 'bg-[#F6D36B] text-[#24060B] font-semibold shadow-sm'
                    : 'text-[#FFEBEF] hover:text-white hover:bg-white/12'
                }`}
              >
                <span className="flex items-center gap-3 whitespace-nowrap">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`text-xs font-mono tabular-nums font-semibold ${
                      active ? 'text-[#24060B]' : 'text-[#FFE7A3]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/15 text-xs text-[#FADADF] space-y-2.5">
          {isDemoSession ? (
            <>
              <div className="space-y-0.5">
                <div className="font-semibold text-[#F7D774]">
                  Guest Session
                </div>
                <div className="text-[11px] text-[#FFEBEF]/90">
                  Workspace saved locally
                </div>
              </div>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#24060B] bg-[#F6D36B] rounded-lg hover:bg-[#FCE08B] transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Sign in with Google</span>
              </button>
              <button
                type="button"
                onClick={handleResetDemoData}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#FFEBEF] bg-white/10 border border-white/20 rounded-lg hover:bg-white/20 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore Premier Venues</span>
              </button>
              <button
                type="button"
                onClick={handleExitDemoMode}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#FFEBEF]/80 hover:text-white transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <>
              <div className="space-y-0.5">
                <div className="font-semibold text-[#F7D774] truncate">
                  {user?.displayName || 'Sales Workspace'}
                </div>
                <div className="truncate text-[11px] text-[#FFEBEF]/90">
                  {user?.email}
                </div>
              </div>

              {!hasGmailToken && (
                <button
                  type="button"
                  onClick={handleConnectGmail}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#24060B] bg-[#F6D36B] rounded-lg hover:bg-[#FCE08B] transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Connect Gmail</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#FFEBEF] bg-white/10 border border-white/20 rounded-lg hover:bg-white/20 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </>
          )}
        </div>
      </aside>

      {/* Mobile Header + Main Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden h-16 px-4 bg-[#5E0F1B] border-b border-[#8A2331] text-white flex items-center justify-between sticky top-0 z-30 shadow-sm">
          {!logoError ? (
            <img
              src="/src/assets/images/idrink_logo.png"
              alt="iDrink"
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="h-9 w-auto object-contain select-none"
            />
          ) : (
            <span className="font-display text-base font-bold tracking-tight text-[#F7D774] whitespace-nowrap">
              iDrink
            </span>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="p-2 text-white hover:bg-white/15 rounded-lg"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </header>

        {mobileMenuOpen && (
          <nav
            className="lg:hidden bg-[#590D18] border-b border-[#8A2331] px-4 py-3 space-y-1 text-white"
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
                      ? 'bg-[#F6D36B] text-[#24060B] font-semibold'
                      : 'text-[#FFEBEF] hover:bg-white/12'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span className="text-xs font-mono tabular-nums font-semibold">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
            <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-2 text-xs">
              <span className="truncate text-[#FFE7A3]">
                {isDemoSession ? 'Guest Session' : user?.email}
              </span>
              {isDemoSession ? (
                <button
                  type="button"
                  onClick={handleExitDemoMode}
                  className="px-2.5 py-1 bg-white/15 rounded text-white font-semibold shrink-0"
                >
                  Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="px-2.5 py-1 bg-white/15 rounded text-white font-semibold shrink-0"
                >
                  Sign out
                </button>
              )}
            </div>
          </nav>
        )}

        <main className="flex-1 p-5 sm:p-8 max-w-[1440px] w-full mx-auto">
          {loading ? (
            <div className="space-y-4">
              <div className="h-56 w-full bg-[#FFFDFB] border border-[#C8949E] rounded-xl animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-28 bg-[#FFFDFB] border border-[#C8949E] rounded-xl animate-pulse"
                  />
                ))}
              </div>
            </div>
          ) : loadError ? (
            <div className="bg-rose-50 border border-rose-400 rounded-xl p-6 text-sm text-rose-950 flex items-center justify-between gap-4">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 text-xs font-semibold bg-white border border-rose-400 rounded-lg hover:bg-rose-100"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  leads={leads}
                  localBackupCount={isDemoSession ? 0 : localBackupLeads.length}
                  restoringBackup={restoringBackup}
                  onRestoreLocalBackup={handleRestoreLocalBackup}
                  onNavigate={setActiveTab}
                  onOpenCsvImport={() => setCsvModalOpen(true)}
                  onSelectLead={handleSelectLead}
                />
              )}
              {activeTab === 'find' && (
                <FindLeadsView
                  existingLeads={leads}
                  placesStatus={placesStatus}
                  onSaveLead={handleSaveLead}
                  onOpenCsvImport={() => setCsvModalOpen(true)}
                  onSelectLead={(lead) => handleSelectLead(lead, 'details')}
                  onGoToProspects={() => setActiveTab('prospects')}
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
        isDemoMode={isDemoSession}
        userUid={user?.uid ?? 'guest'}
        userEmail={user?.email ?? 'partners@idrinkapp.com'}
        hasGmailToken={hasGmailToken}
        onGmailConnected={() => setHasGmailToken(true)}
        onSwitchToGoogleSignIn={handleGoogleSignIn}
        onRecordDemoEmail={handleRecordDemoEmail}
        onShowToast={showToast}
        onClose={() => setSelectedLeadId(null)}
        onUpdateLead={handleUpdateLead}
        onDeleteLead={handleDeleteLead}
      />

      {/* Action Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 right-5 z-50 px-4 py-2.5 bg-[#5E0F1B] text-white text-xs font-semibold rounded-lg shadow-xl border border-[#F6D36B]/70"
        >
          {toast}
        </div>
      )}

      {/* AI Chatbot Widget */}
      <ChatbotWidget leads={leads} />
    </div>
  );
}
