import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CalendarClock,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Mail,
  Save,
  Send,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { generateOutreachApi } from '../api/client';
import {
  connectGmailSession,
  getAccessToken,
} from '../firebase';
import {
  fetchEmailLogsForLead,
  recordEmailSentInFirestore,
} from '../services/firestoreLeads';
import { getDemoEmailLogs } from '../services/demoWorkspace';
import { sendGmailMessage } from '../services/gmail';
import {
  BUSINESS_CATEGORIES,
  PIPELINE_STAGES,
  type BusinessCategory,
  type EmailLog,
  type EmailLogKind,
  type FollowUpStatus,
  type Lead,
  type PipelineStage,
  type VerifiableField,
} from '../types/lead';
import {
  formatFollowUpDateLabel,
  getDateInputDaysFromNow,
  getFollowUpTiming,
} from '../utils/followUps';
import {
  getPresetById,
  getRecommendedPresetForCategory,
  loadAgentOutreachProfile,
  OUTREACH_PRESETS,
  saveAgentOutreachProfile,
  type OutreachTone,
} from '../utils/outreachPresets';
import { getLeadQualification } from '../utils/qualification';
import { EmailSendConfirmModal } from './EmailSendConfirmModal';
import { GoogleSignInButton } from './GoogleSignInButton';
import { getMissingContactSummary, VerificationLabel } from './VerificationLabel';

interface ProspectDrawerProps {
  lead: Lead | null;
  initialTab: 'details' | 'ai';
  isDemoMode?: boolean;
  userUid: string;
  userEmail: string;
  hasGmailToken: boolean;
  onGmailConnected: () => void;
  onSwitchToGoogleSignIn?: () => void;
  onRecordDemoEmail?: (params: {
    lead: Lead;
    to: string;
    subject: string;
    body: string;
    kind: EmailLogKind;
    nextFollowUpAt: string;
    followUpNote: string;
    advanceStageToContacted: boolean;
  }) => EmailLog;
  onShowToast: (msg: string) => void;
  onClose: () => void;
  onUpdateLead: (id: string, patch: Partial<Lead>) => Promise<Lead>;
  onDeleteLead: (id: string) => Promise<void>;
}

const VERIFIABLE_FIELDS: { key: VerifiableField; label: string }[] = [
  { key: 'name', label: 'Name' },
  { key: 'address', label: 'Address' },
  { key: 'phone', label: 'Telephone' },
  { key: 'website', label: 'Website' },
  { key: 'email', label: 'Email' },
  { key: 'contactName', label: 'Contact person' },
];

const fieldClass =
  'w-full px-3 py-2 text-sm text-[#180408] placeholder:text-[#6E3B46] bg-white border border-[#B9828D] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D4AA46]/35 focus:border-[#9E1424]';

export function ProspectDrawer({
  lead,
  initialTab,
  isDemoMode = false,
  userUid,
  userEmail,
  hasGmailToken,
  onGmailConnected,
  onSwitchToGoogleSignIn,
  onRecordDemoEmail,
  onShowToast,
  onClose,
  onUpdateLead,
  onDeleteLead,
}: ProspectDrawerProps) {
  const [activeTab, setActiveTab] = useState<'details' | 'ai'>(initialTab);

  // Editable prospect fields
  const [name, setName] = useState('');
  const [category, setCategory] = useState<BusinessCategory>('Nightclub & Bar');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [website, setWebsite] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactRole, setContactRole] = useState('');
  const [stage, setStage] = useState<PipelineStage>('New');
  const [notes, setNotes] = useState('');
  const [verifiedFields, setVerifiedFields] = useState<VerifiableField[]>([]);
  const [followUpStatus, setFollowUpStatus] = useState<FollowUpStatus>('none');
  const [nextFollowUpAt, setNextFollowUpAt] = useState('');
  const [followUpNote, setFollowUpNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // AI Lead Assistant state
  const [initialProfile] = useState(() => loadAgentOutreachProfile());
  const [senderName, setSenderName] = useState(initialProfile.senderName);
  const [presetId, setPresetId] = useState(initialProfile.presetId);
  const [outreachGoal, setOutreachGoal] = useState(initialProfile.outreachGoal);
  const [tone, setTone] = useState<OutreachTone>(initialProfile.tone);
  const [followUpMode, setFollowUpMode] = useState<'initial' | 'follow_up'>('initial');
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiError, setAiError] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Gmail composer & follow-up log state
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [composeFollowUpDate, setComposeFollowUpDate] = useState(() =>
    getDateInputDaysFromNow(3),
  );
  const [composeFollowUpNote, setComposeFollowUpNote] = useState(
    '3-day follow-up: offer quick 10-min iDrink App Store demo',
  );
  const [advanceToContacted, setAdvanceToContacted] = useState(true);
  const [replyInThread, setReplyInThread] = useState(true);
  const [connectingGmail, setConnectingGmail] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [sendingGmail, setSendingGmail] = useState(false);
  const [sendError, setSendError] = useState('');
  const [emailLogs, setEmailLogs] = useState<EmailLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  useEffect(() => {
    saveAgentOutreachProfile({ senderName, presetId, outreachGoal, tone });
  }, [senderName, presetId, outreachGoal, tone]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, lead?.id]);

  const loadEmailLogs = useCallback(
    async (leadId: string) => {
      if (isDemoMode) {
        setEmailLogs(getDemoEmailLogs(leadId));
        setLoadingLogs(false);
        return;
      }
      setLoadingLogs(true);
      try {
        const logs = await fetchEmailLogsForLead(leadId);
        setEmailLogs(logs);
      } catch {
        setEmailLogs([]);
      } finally {
        setLoadingLogs(false);
      }
    },
    [isDemoMode],
  );

  useEffect(() => {
    if (!lead) return;
    setName(lead.name);
    setCategory(lead.category);
    setAddress(lead.address);
    setCity(lead.city);
    setCountry(lead.country);
    setWebsite(lead.website);
    setPhone(lead.phone);
    setEmail(lead.email);
    setContactName(lead.contactName);
    setContactRole(lead.contactRole);
    setStage(lead.stage);
    setNotes(lead.notes);
    setVerifiedFields(lead.verifiedFields ?? []);
    setFollowUpStatus(lead.followUpStatus ?? 'none');
    setNextFollowUpAt(lead.nextFollowUpAt ?? '');
    setFollowUpNote(lead.followUpNote ?? '');
    setSaveMessage('');
    setConfirmDelete(false);
    setAiError('');
    setSendError('');
    setConfirmModalOpen(false);

    // Pre-populate composer from lead email & latest AI draft
    setComposeTo(lead.email || '');
    setComposeSubject(
      lead.aiOutreach?.subject ||
        (lead.lastEmailSubject
          ? `Re: ${lead.lastEmailSubject}`
          : `iDrink Venue Partnership for ${lead.name}`),
    );
    setComposeBody(lead.aiOutreach?.emailBody || '');
    setFollowUpMode((lead.emailsSentCount ?? 0) > 0 ? 'follow_up' : 'initial');
    setComposeFollowUpDate(
      lead.nextFollowUpAt || getDateInputDaysFromNow(3),
    );
    setComposeFollowUpNote(
      lead.followUpNote ||
        ((lead.emailsSentCount ?? 0) > 0
          ? 'Follow up after 2nd touchpoint'
          : '3-day follow-up: share iDrink App Store showcase'),
    );
    setReplyInThread(Boolean(lead.lastGmailThreadId));
    void loadEmailLogs(lead.id);
  }, [lead, loadEmailLogs]);

  if (!lead) return null;

  const missingFields = getMissingContactSummary({
    address,
    phone,
    website,
    email,
    contactName,
  });

  const followUpTiming = getFollowUpTiming(lead);
  const qualification = getLeadQualification(lead);

  const toggleVerified = (field: VerifiableField) => {
    setVerifiedFields((prev) =>
      prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field],
    );
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setSaveMessage('');
    try {
      await onUpdateLead(lead.id, {
        name: name.trim(),
        category,
        address: address.trim(),
        city: city.trim(),
        country: country.trim(),
        website: website.trim(),
        phone: phone.trim(),
        email: email.trim(),
        contactName: contactName.trim(),
        contactRole: contactRole.trim(),
        stage,
        notes: notes.trim(),
        verifiedFields,
        followUpStatus:
          nextFollowUpAt.trim() && followUpStatus === 'none'
            ? 'scheduled'
            : followUpStatus,
        nextFollowUpAt: nextFollowUpAt.trim(),
        followUpNote: followUpNote.trim(),
      });
      setSaveMessage('Changes saved to cloud database.');
    } catch (err) {
      setSaveMessage(
        err instanceof Error ? err.message : 'Failed to update prospect.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await onDeleteLead(lead.id);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  const recommendedPreset = getRecommendedPresetForCategory(lead.category);

  const handleSelectPreset = (nextPresetId: string) => {
    const selected = getPresetById(nextPresetId);
    setPresetId(selected.id);
    setOutreachGoal(selected.outreachGoal);
  };

  const handleGenerateAi = async () => {
    setGeneratingAi(true);
    setAiError('');
    try {
      const result = await generateOutreachApi({
        lead,
        outreachGoal,
        senderName,
        tone,
        followUpMode,
      });
      await onUpdateLead(lead.id, { aiOutreach: result.draft });
      setComposeSubject(result.draft.subject);
      setComposeBody(result.draft.emailBody);
      onShowToast(
        followUpMode === 'follow_up'
          ? 'Follow-up draft generated & saved'
          : 'AI outreach draft generated & saved',
      );
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Failed to generate AI outreach.',
      );
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleCopy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  const handleConnectGmail = async () => {
    setConnectingGmail(true);
    setSendError('');
    try {
      await connectGmailSession();
      onGmailConnected();
      onShowToast('Gmail sending connected for this session');
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : 'Unable to connect Gmail session.',
      );
    } finally {
      setConnectingGmail(false);
    }
  };

  const handleRequestSend = () => {
    setSendError('');
    const targetEmail = composeTo.trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      setSendError(
        'Enter a valid recipient email address (or add one on the Details tab) before continuing.',
      );
      return;
    }
    if (!composeSubject.trim()) {
      setSendError('Enter an email subject before continuing.');
      return;
    }
    if (!composeBody.trim()) {
      setSendError('Enter an email message body before continuing.');
      return;
    }
    if (!isDemoMode && !getAccessToken()) {
      setSendError(
        'Connect Gmail below to refresh your sending permission for this browser session.',
      );
      return;
    }
    setConfirmModalOpen(true);
  };

  const handleConfirmSend = async () => {
    const targetEmail = composeTo.trim();
    const kind: EmailLogKind =
      followUpMode === 'follow_up' || (lead.emailsSentCount ?? 0) > 0
        ? 'follow_up'
        : 'initial';

    if (isDemoMode && onRecordDemoEmail) {
      setSendingGmail(true);
      try {
        const log = onRecordDemoEmail({
          lead,
          to: targetEmail,
          subject: composeSubject.trim(),
          body: composeBody.trim(),
          kind,
          nextFollowUpAt: composeFollowUpDate.trim(),
          followUpNote: composeFollowUpNote.trim(),
          advanceStageToContacted: advanceToContacted,
        });
        setEmailLogs((prev) => [log, ...prev]);
        setConfirmModalOpen(false);
        onShowToast(`Logged demo email preview for ${lead.name}`);
      } finally {
        setSendingGmail(false);
      }
      return;
    }

    const token = getAccessToken();
    if (!token) {
      setConfirmModalOpen(false);
      setSendError('Gmail permission expired. Click Connect Gmail to refresh.');
      return;
    }

    setSendingGmail(true);
    setSendError('');
    try {
      const threadToUse =
        replyInThread && lead.lastGmailThreadId ? lead.lastGmailThreadId : undefined;

      const sent = await sendGmailMessage({
        accessToken: token,
        fromEmail: userEmail,
        to: targetEmail,
        subject: composeSubject.trim(),
        body: composeBody.trim(),
        threadId: threadToUse,
      });

      // Persist prospect email if newly entered in composer
      if (targetEmail !== lead.email) {
        await onUpdateLead(lead.id, { email: targetEmail });
      }

      const newLog = await recordEmailSentInFirestore({
        uid: userUid,
        sentByEmail: userEmail,
        lead,
        to: targetEmail,
        subject: composeSubject.trim(),
        body: composeBody.trim(),
        kind,
        gmailMessageId: sent.id,
        gmailThreadId: sent.threadId,
        nextFollowUpAt: composeFollowUpDate.trim(),
        followUpNote: composeFollowUpNote.trim(),
        advanceStageToContacted: advanceToContacted,
      });

      setEmailLogs((prev) => [newLog, ...prev]);
      setConfirmModalOpen(false);
      onShowToast(`Sent email to ${targetEmail} via Gmail`);
    } catch (err) {
      setConfirmModalOpen(false);
      setSendError(err instanceof Error ? err.message : 'Failed to send via Gmail.');
    } finally {
      setSendingGmail(false);
    }
  };

  const handleMarkFollowUpComplete = async () => {
    try {
      await onUpdateLead(lead.id, {
        followUpStatus: 'completed',
        nextFollowUpAt: '',
        followUpNote: followUpNote.trim(),
      });
      onShowToast('Follow-up marked complete');
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : 'Unable to update follow-up status.',
      );
    }
  };

  const activeGmailReady = hasGmailToken && Boolean(getAccessToken());

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#24060B]/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prospect-drawer-title"
    >
      <div className="w-full max-w-2xl bg-[#FFFDFB] h-full border-l border-[#C8949E] shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#8A2331] bg-gradient-to-r from-[#6E1220] to-[#8C1D2E] text-white flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="prospect-drawer-title"
              className="text-lg font-semibold text-white truncate"
            >
              {lead.name}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#FFE7A3] mt-1">
              <span>{lead.category}</span>
              <span aria-hidden="true">·</span>
              <span>Stage: {lead.stage}</span>
              <span aria-hidden="true">·</span>
              <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${qualification.badgeClass}`}>
                {qualification.label} ({qualification.score}/100)
              </span>
              <span aria-hidden="true">·</span>
              <span className="bg-white/95 px-2 py-0.5 rounded">
                <VerificationLabel status={lead.verificationStatus} compact />
              </span>
              {followUpTiming === 'overdue' && (
                <span className="bg-rose-950/90 border border-[#F6D36B] text-[#FFE7A3] px-2 py-0.5 rounded font-semibold">
                  Follow-up overdue ({formatFollowUpDateLabel(lead.nextFollowUpAt)})
                </span>
              )}
              {followUpTiming === 'today' && (
                <span className="bg-[#F6D36B] text-[#24060B] px-2 py-0.5 rounded font-semibold">
                  Follow-up due today
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-white/85 hover:text-white rounded-lg hover:bg-white/15 transition-colors shrink-0"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 border-b border-[#C8949E] bg-[#F6E4E7] flex items-center gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('details')}
            className={`pb-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'details'
                ? 'border-[#9E1424] text-[#9E1424]'
                : 'border-transparent text-[#56202C] hover:text-[#180408]'
            }`}
          >
            Details &amp; Notes
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ai')}
            className={`pb-3 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'ai'
                ? 'border-[#9E1424] text-[#9E1424]'
                : 'border-transparent text-[#56202C] hover:text-[#180408]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Outreach &amp; Follow-Ups</span>
            {(lead.emailsSentCount ?? 0) > 0 && (
              <span className="ml-1 px-1.5 py-0.2 text-[10px] font-mono bg-[#9E1424] text-white rounded">
                {lead.emailsSentCount}
              </span>
            )}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'details' ? (
            <form onSubmit={handleSave} className="space-y-5">
              {/* Source & Missing Data Summary */}
              <div className="bg-[#FBF0D6] border border-[#D9B14C] rounded-lg p-3.5 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[#381018]">
                  <span>
                    <strong className="text-[#180408]">Original Source:</strong> {lead.source} ({lead.sourceRef})
                  </span>
                  {lead.googleMapsUri && (
                    <a
                      href={lead.googleMapsUri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#9E1424] font-semibold hover:underline inline-flex items-center gap-1"
                    >
                      <span>Google Maps</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                {missingFields.length > 0 ? (
                  <p className="text-[#8E101F] font-medium">
                    Missing data: {missingFields.join(', ')}
                  </p>
                ) : (
                  <p className="text-emerald-800 font-semibold">
                    All core contact fields populated.
                  </p>
                )}
              </div>

              {/* Venue Lead Qualification & Clinching Playbook */}
              <div className="bg-[#FFFDF8] border border-[#D9B14C] rounded-xl p-4 space-y-3.5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFC0C6] pb-2.5">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#9E1424]" />
                    <h3 className="text-sm font-semibold text-[#180408]">
                      Venue Qualification &amp; Clinching Playbook
                    </h3>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${qualification.badgeClass}`}>
                    {qualification.label} · {qualification.score}/100
                  </span>
                </div>

                {/* Visual score meter */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#56202C]">Partner Suitability Score</span>
                    <span className="font-mono tabular-nums font-semibold text-[#180408]">
                      {qualification.score} / 100
                    </span>
                  </div>
                  <div className="h-2 w-full bg-[#EFE0E3] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        qualification.grade === 'high'
                          ? 'bg-emerald-600'
                          : qualification.grade === 'moderate'
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                      }`}
                      style={{ width: `${qualification.score}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="flex items-start gap-2.5 bg-[#FBF0D6] border border-[#D9B14C] rounded-lg p-3 text-xs text-[#4F3000]">
                    <Clock className="w-4 h-4 text-[#7C4D00] shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-[#180408] font-semibold mb-0.5">Best Time to Contact:</strong>
                      <span>{qualification.bestContactTime}</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 bg-[#F9EBEE] border border-[#C8949E] rounded-lg p-3 text-xs text-[#180408]">
                    <Target className="w-4 h-4 text-[#9E1424] shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-[#9E1424] font-semibold mb-0.5">Clinching Pitch Hook:</strong>
                      <span>{qualification.pitchAngle}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs text-[#381018] bg-white p-3 rounded-lg border border-[#DFC0C6]">
                  <strong className="block text-[#180408]">Clinching Strategy:</strong>
                  <p className="leading-relaxed">{qualification.clinchingAdvice}</p>
                  {qualification.reasons.length > 0 && (
                    <ul className="space-y-1 text-[11px] text-[#56202C] pt-2 border-t border-[#DFC0C6]/60">
                      {qualification.reasons.map((r, i) => (
                        <li key={i}>· {r}</li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* 3-Touchpoint Cadence */}
                <div className="border border-[#DFC0C6] rounded-lg p-3 bg-white space-y-2 text-xs">
                  <strong className="block text-[#180408]">Recommended 3-Touchpoint Cadence:</strong>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-[#381018]">
                    <div className="bg-[#FFFDFB] p-2 rounded border border-[#DFC0C6]">
                      <span className="font-semibold text-[#8E101F] block">Touch 1 (Day 1)</span>
                      <span>Intro email / call: solve peak bar queues &amp; lost tabs without POS swap.</span>
                    </div>
                    <div className="bg-[#FFFDFB] p-2 rounded border border-[#DFC0C6]">
                      <span className="font-semibold text-[#7C4D00] block">Touch 2 (Day 4)</span>
                      <span>Follow-up: 10-min iOS App Store demo showing guest pickup flow.</span>
                    </div>
                    <div className="bg-[#FFFDFB] p-2 rounded border border-[#DFC0C6]">
                      <span className="font-semibold text-emerald-800 block">Touch 3 (Day 10)</span>
                      <span>Clinch offer: 14-day zero-risk trial with printed QR tent cards.</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#381018] mb-1">
                    Business Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#381018] mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as BusinessCategory)}
                    className={fieldClass}
                  >
                    {BUSINESS_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#381018] mb-1">
                    Address
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#381018] mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#381018] mb-1">
                    Country
                  </label>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#381018] mb-1">
                    Telephone
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#381018] mb-1">
                    Website
                  </label>
                  <input
                    type="text"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://"
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#381018] mb-1">
                    Contact Name
                  </label>
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#381018] mb-1">
                    Contact Role
                  </label>
                  <input
                    type="text"
                    value={contactRole}
                    onChange={(e) => setContactRole(e.target.value)}
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#381018] mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#381018] mb-1">
                    Pipeline Stage
                  </label>
                  <select
                    value={stage}
                    onChange={(e) => setStage(e.target.value as PipelineStage)}
                    className={fieldClass}
                  >
                    {PIPELINE_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Follow-Up Scheduling on Details Tab */}
                <div className="sm:col-span-2 bg-[#F9EBEE] border border-[#C8949E] rounded-xl p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#8E101F]">
                    <CalendarClock className="w-4 h-4" />
                    <span>Follow-Up Schedule</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#381018] mb-1">
                        Follow-Up Status
                      </label>
                      <select
                        value={followUpStatus}
                        onChange={(e) =>
                          setFollowUpStatus(e.target.value as FollowUpStatus)
                        }
                        className={fieldClass}
                      >
                        <option value="none">Not scheduled</option>
                        <option value="scheduled">Scheduled</option>
                        <option value="sent">Email sent</option>
                        <option value="completed">Completed</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#381018] mb-1">
                        Next Follow-Up Date
                      </label>
                      <input
                        type="date"
                        value={nextFollowUpAt.slice(0, 10)}
                        onChange={(e) => {
                          setNextFollowUpAt(e.target.value);
                          if (e.target.value && followUpStatus === 'none') {
                            setFollowUpStatus('scheduled');
                          }
                        }}
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#381018] mb-1">
                        Follow-Up Action Note
                      </label>
                      <input
                        type="text"
                        value={followUpNote}
                        onChange={(e) => setFollowUpNote(e.target.value)}
                        placeholder="e.g. Call GM, send deck"
                        className={fieldClass}
                      />
                    </div>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#381018] mb-1">
                    Notes
                  </label>
                  <textarea
                    rows={4}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add venue notes, outreach history, or meeting details..."
                    className={fieldClass}
                  />
                </div>
              </div>

              <div className="border-t border-[#DFC0C6] pt-4">
                <p className="text-xs font-semibold text-[#381018] mb-2">
                  Verified Fields
                </p>
                <div className="flex flex-wrap gap-3">
                  {VERIFIABLE_FIELDS.map((item) => (
                    <label
                      key={item.key}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#180408] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={verifiedFields.includes(item.key)}
                        onChange={() => toggleVerified(item.key)}
                        className="rounded border-[#B9828D] bg-white text-[#9E1424] focus:ring-[#D4AA46]"
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {saveMessage && (
                <p className="text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-300 rounded-lg px-3 py-2">
                  {saveMessage}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#DFC0C6]">
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-50 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Prospect</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={handleDelete}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-700 rounded-lg hover:bg-rose-600 disabled:opacity-50 whitespace-nowrap"
                    >
                      {deleting ? 'Deleting...' : 'Confirm Delete'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-3 py-1.5 text-xs font-semibold text-[#56202C] hover:text-[#180408]"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('ai')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#8E101F] bg-[#F6E4E7] border border-[#C8949E] rounded-lg hover:bg-[#EFD3D8] transition-colors whitespace-nowrap"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Compose &amp; Send Email</span>
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#9E1424] rounded-lg hover:bg-[#820F1C] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="space-y-6">
              {/* Step 1: Gemini AI Outreach / Follow-Up Generator */}
              <div className="bg-[#FBF0D6] border border-[#D9B14C] rounded-xl p-4 space-y-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#180408]">
                      AI Outreach &amp; Follow-Up Generator
                    </h3>
                    <p className="text-xs text-[#381018] mt-0.5">
                      Drafts save to your cloud database and load directly into the Gmail sender below.
                    </p>
                  </div>
                  {presetId !== recommendedPreset.id && (
                    <button
                      type="button"
                      onClick={() => handleSelectPreset(recommendedPreset.id)}
                      className="text-[11px] font-semibold text-[#9E1424] hover:text-[#6B0C17] underline whitespace-nowrap"
                    >
                      Use {recommendedPreset.label} pitch
                    </button>
                  )}
                </div>

                {/* Initial vs Follow-Up Mode */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFollowUpMode('initial')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                      followUpMode === 'initial'
                        ? 'bg-[#9E1424] text-white border-[#9E1424]'
                        : 'bg-white text-[#381018] border-[#B9828D] hover:bg-[#F6E4E7]'
                    }`}
                  >
                    1st Touch · Initial Intro
                  </button>
                  <button
                    type="button"
                    onClick={() => setFollowUpMode('follow_up')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                      followUpMode === 'follow_up'
                        ? 'bg-[#9E1424] text-white border-[#9E1424]'
                        : 'bg-white text-[#381018] border-[#B9828D] hover:bg-[#F6E4E7]'
                    }`}
                  >
                    Follow-Up Email
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-1">
                    <label className="block text-xs font-semibold text-[#381018] mb-1">
                      Pitch Preset
                    </label>
                    <select
                      value={presetId}
                      onChange={(e) => handleSelectPreset(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-medium text-[#180408] bg-white border border-[#B9828D] rounded-lg focus:outline-none focus:border-[#9E1424]"
                    >
                      {OUTREACH_PRESETS.map((preset) => (
                        <option key={preset.id} value={preset.id}>
                          {preset.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-1">
                    <label className="block text-xs font-semibold text-[#381018] mb-1">
                      Sender / Sales Team
                    </label>
                    <input
                      type="text"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="Axton Lead Gen · iDrink Partner Team"
                      className="w-full px-3 py-2 text-xs text-[#180408] placeholder:text-[#6E3B46] bg-white border border-[#B9828D] rounded-lg focus:outline-none focus:border-[#9E1424]"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="block text-xs font-semibold text-[#381018] mb-1">
                      Tone
                    </label>
                    <select
                      value={tone}
                      onChange={(e) => setTone(e.target.value as OutreachTone)}
                      className="w-full px-3 py-2 text-xs font-medium text-[#180408] bg-white border border-[#B9828D] rounded-lg focus:outline-none focus:border-[#9E1424]"
                    >
                      <option value="Consultative">Consultative</option>
                      <option value="Professional">Professional</option>
                      <option value="Direct">Direct</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#381018] mb-1">
                    Campaign Offer / Outreach Goal
                  </label>
                  <textarea
                    rows={2}
                    value={outreachGoal}
                    onChange={(e) => {
                      setPresetId('custom');
                      setOutreachGoal(e.target.value);
                    }}
                    className="w-full px-3 py-2 text-xs text-[#180408] bg-white border border-[#B9828D] rounded-lg focus:outline-none focus:border-[#9E1424] leading-relaxed"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={generatingAi}
                    onClick={handleGenerateAi}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#9E1424] rounded-lg hover:bg-[#820F1C] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {generatingAi
                        ? 'Drafting...'
                        : followUpMode === 'follow_up'
                          ? 'Draft Follow-Up with AI'
                          : lead.aiOutreach
                            ? 'Regenerate Outreach'
                            : 'Generate Outreach'}
                    </span>
                  </button>
                </div>
              </div>

              {aiError && (
                <div className="bg-rose-50 border border-rose-300 text-rose-950 font-medium rounded-xl px-4 py-3 text-xs">
                  {aiError}
                </div>
              )}

              {/* Step 2: Live Gmail Composer & Follow-Up Scheduler */}
              <div className="border border-[#C8949E] bg-white rounded-xl p-4 space-y-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFC0C6] pb-3">
                  <div>
                    <h4 className="text-sm font-semibold text-[#180408] flex items-center gap-2">
                      <Mail className="w-4 h-4 text-[#9E1424]" />
                      <span>
                        {isDemoMode
                          ? 'Preview Outreach & Follow-Up Email'
                          : 'Send Outreach or Follow-Up via Gmail'}
                      </span>
                    </h4>
                    <p className="text-xs text-[#56202C] mt-0.5">
                      {isDemoMode
                        ? 'Guest Session logs preview sends locally and updates follow-up scheduling.'
                        : `Sending from ${userEmail} · You will review & confirm before anything sends.`}
                    </p>
                  </div>
                  {lead.nextFollowUpAt && lead.followUpStatus !== 'completed' && (
                    <button
                      type="button"
                      onClick={handleMarkFollowUpComplete}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-900 bg-emerald-50 border border-emerald-300 rounded-md hover:bg-emerald-100"
                    >
                      <Check className="w-3 h-3" />
                      <span>Mark Follow-Up Complete</span>
                    </button>
                  )}
                </div>

                {isDemoMode ? (
                  <div className="bg-[#FBF0D6] border border-[#D9B14C] rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-[#4F3000]">
                      <strong>Instant Guest Session:</strong> Preview email outreach and follow-ups locally, or sign in with Google for live Gmail sending.
                    </div>
                    {onSwitchToGoogleSignIn && (
                      <button
                        type="button"
                        onClick={onSwitchToGoogleSignIn}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#9E1424] rounded-lg hover:bg-[#820F1C] whitespace-nowrap"
                      >
                        Sign in for Live Gmail
                      </button>
                    )}
                  </div>
                ) : (
                  !activeGmailReady && (
                    <div className="bg-[#FBF0D6] border border-[#D9B14C] rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-[#4F3000]">
                        <strong>Reconnect Gmail permission</strong> to send emails directly from this tab (tokens stay in memory only for security).
                      </div>
                      <GoogleSignInButton
                        onClick={handleConnectGmail}
                        disabled={connectingGmail}
                        label={connectingGmail ? 'Connecting...' : 'Connect Gmail'}
                      />
                    </div>
                  )
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#381018] mb-1">
                      Recipient Email *
                    </label>
                    <input
                      type="email"
                      value={composeTo}
                      onChange={(e) => setComposeTo(e.target.value)}
                      placeholder="owner@venue.com"
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#381018] mb-1">
                      Email Subject *
                    </label>
                    <input
                      type="text"
                      value={composeSubject}
                      onChange={(e) => setComposeSubject(e.target.value)}
                      placeholder={`iDrink Venue Partnership for ${lead.name}`}
                      className={fieldClass}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-[#381018]">
                      Email Body *
                    </label>
                    {composeBody && (
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            'email',
                            `Subject: ${composeSubject}\n\n${composeBody}`,
                          )
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9E1424] hover:underline"
                      >
                        {copiedField === 'email' ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-800" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={7}
                    value={composeBody}
                    onChange={(e) => setComposeBody(e.target.value)}
                    placeholder="Generate a personalized iDrink pitch above or write your venue outreach / follow-up email here..."
                    className={fieldClass}
                  />
                </div>

                {/* Follow-Up Reminder After Sending */}
                <div className="bg-[#F9EBEE] border border-[#DFC0C6] rounded-lg p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#8E101F] inline-flex items-center gap-1.5">
                      <CalendarClock className="w-3.5 h-3.5" />
                      <span>Schedule Next Follow-Up Reminder</span>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: 'Tomorrow', days: 1 },
                        { label: '+3 days', days: 3 },
                        { label: '+7 days', days: 7 },
                      ].map((opt) => (
                        <button
                          key={opt.days}
                          type="button"
                          onClick={() =>
                            setComposeFollowUpDate(getDateInputDaysFromNow(opt.days))
                          }
                          className="px-2 py-0.5 text-[11px] font-semibold text-[#381018] bg-white border border-[#B9828D] rounded hover:bg-[#F6E4E7]"
                        >
                          {opt.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setComposeFollowUpDate('')}
                        className="px-2 py-0.5 text-[11px] font-semibold text-[#56202C] bg-white border border-[#DFC0C6] rounded hover:bg-[#F6E4E7]"
                      >
                        None
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="date"
                      value={composeFollowUpDate.slice(0, 10)}
                      onChange={(e) => setComposeFollowUpDate(e.target.value)}
                      className="px-2.5 py-1.5 text-xs text-[#180408] bg-white border border-[#B9828D] rounded-lg"
                    />
                    <input
                      type="text"
                      value={composeFollowUpNote}
                      onChange={(e) => setComposeFollowUpNote(e.target.value)}
                      placeholder="Follow-up note..."
                      className="px-2.5 py-1.5 text-xs text-[#180408] bg-white border border-[#B9828D] rounded-lg"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#381018]">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={advanceToContacted}
                        onChange={(e) => setAdvanceToContacted(e.target.checked)}
                        className="rounded border-[#B9828D] text-[#9E1424]"
                      />
                      <span>Move stage to Contacted after send</span>
                    </label>
                    {lead.lastGmailThreadId && (
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={replyInThread}
                          onChange={(e) => setReplyInThread(e.target.checked)}
                          className="rounded border-[#B9828D] text-[#9E1424]"
                        />
                        <span>Reply in existing Gmail thread</span>
                      </label>
                    )}
                  </div>
                </div>

                {sendError && (
                  <div className="bg-rose-50 border border-rose-300 text-rose-950 font-medium rounded-lg px-3.5 py-2.5 text-xs">
                    {sendError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleRequestSend}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#9E1424] rounded-lg hover:bg-[#820F1C] transition-colors shadow-sm"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      {isDemoMode
                        ? 'Preview & Log Outreach Send'
                        : 'Review & Send via Gmail'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Suitability & Short DM Preview (when AI draft exists) */}
              {lead.aiOutreach && (
                <div className="grid grid-cols-1 gap-4">
                  <div className="border border-[#C8949E] bg-white rounded-xl p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-[#180408]">
                        Why {lead.name} Fits iDrink
                      </h4>
                      <span className="text-[11px] font-mono font-medium text-[#56202C]">
                        {lead.aiOutreach.tone} ·{' '}
                        {new Date(lead.aiOutreach.generatedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <ul className="space-y-1 text-xs text-[#381018]">
                      {lead.aiOutreach.suitabilityReasons.map((reason, idx) => (
                        <li key={idx} className="leading-relaxed">
                          · {reason}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="border border-[#C8949E] bg-white rounded-xl p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold text-[#180408]">
                        Short SMS / IG DM Follow-Up
                      </h4>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy('short', lead.aiOutreach!.shortMessage)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#180408] bg-[#F6E4E7] border border-[#B9828D] rounded-md hover:bg-[#EFD3D8]"
                      >
                        {copiedField === 'short' ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-800" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy DM</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-xs text-[#180408] leading-relaxed bg-[#FFFDFB] p-3 rounded-lg border border-[#DFC0C6]">
                      {lead.aiOutreach.shortMessage}
                    </p>
                  </div>
                </div>
              )}

              {/* Sent Email & Follow-Up History Timeline */}
              <div className="border border-[#C8949E] bg-white rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-semibold text-[#180408]">
                  Sent Email &amp; Follow-Up History
                </h4>
                {loadingLogs ? (
                  <p className="text-xs text-[#56202C]">Loading email log...</p>
                ) : emailLogs.length === 0 ? (
                  <p className="text-xs text-[#56202C]">
                    No emails sent from this workspace to {lead.name} yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {emailLogs.map((log) => (
                      <div
                        key={log.id}
                        className="border border-[#DFC0C6] bg-[#FFFDFB] rounded-lg p-3 text-xs space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#8E101F]">
                            {log.kind === 'follow_up' ? 'Follow-Up Sent' : 'Outreach Sent'} → {log.to}
                          </span>
                          <span className="text-[11px] font-mono text-[#56202C]">
                            {new Date(log.sentAt).toLocaleString()}
                          </span>
                        </div>
                        <div className="font-semibold text-[#180408]">
                          Subject: {log.subject}
                        </div>
                        <p className="text-[#381018] line-clamp-3 whitespace-pre-wrap">
                          {log.body}
                        </p>
                        {log.followUpScheduledFor && (
                          <div className="text-[11px] font-medium text-[#7C4D00] pt-0.5">
                            Next follow-up scheduled: {formatFollowUpDateLabel(log.followUpScheduledFor)}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <EmailSendConfirmModal
        isOpen={confirmModalOpen}
        sending={sendingGmail}
        isDemoMode={isDemoMode}
        fromEmail={isDemoMode ? 'partners@idrinkapp.com' : userEmail}
        toEmail={composeTo.trim()}
        subject={composeSubject.trim()}
        body={composeBody.trim()}
        followUpDate={composeFollowUpDate.trim()}
        followUpNote={composeFollowUpNote.trim()}
        isThreadReply={Boolean(replyInThread && lead.lastGmailThreadId)}
        onConfirm={handleConfirmSend}
        onCancel={() => setConfirmModalOpen(false)}
      />
    </div>
  );
}
