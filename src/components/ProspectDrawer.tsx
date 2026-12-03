import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { generateOutreachApi } from '../api/client';
import {
  BUSINESS_CATEGORIES,
  PIPELINE_STAGES,
  type BusinessCategory,
  type Lead,
  type PipelineStage,
  type VerifiableField,
} from '../types/lead';
import { getMissingContactSummary, VerificationLabel } from './VerificationLabel';

interface ProspectDrawerProps {
  lead: Lead | null;
  initialTab: 'details' | 'ai';
  onClose: () => void;
  onUpdateLead: (id: string, patch: Partial<Lead>) => Promise<Lead>;
  onDeleteLead: (id: string) => Promise<void>;
  onLeadReplaced: (lead: Lead) => void;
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
  'w-full px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 bg-[#0A0D14] border border-[#1E2638] rounded-lg focus:outline-none focus:border-amber-500';

export function ProspectDrawer({
  lead,
  initialTab,
  onClose,
  onUpdateLead,
  onDeleteLead,
  onLeadReplaced,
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
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // AI Lead Assistant state (only invoked on user click)
  const [senderName, setSenderName] = useState('');
  const [outreachGoal, setOutreachGoal] = useState(
    'Introduce our hospitality & nightlife services and request a brief introductory call.',
  );
  const [tone, setTone] = useState<'Professional' | 'Consultative' | 'Direct'>('Professional');
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiError, setAiError] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, lead?.id]);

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
    setSaveMessage('');
    setConfirmDelete(false);
    setAiError('');
  }, [lead]);

  if (!lead) return null;

  const missingFields = getMissingContactSummary({
    address,
    phone,
    website,
    email,
    contactName,
  });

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
      });
      setSaveMessage('Changes saved.');
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : 'Failed to update prospect.');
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

  const handleGenerateAi = async () => {
    setGeneratingAi(true);
    setAiError('');
    try {
      const result = await generateOutreachApi({
        leadId: lead.id,
        outreachGoal,
        senderName,
        tone,
      });
      onLeadReplaced(result.lead);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to generate AI outreach.');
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

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prospect-drawer-title"
    >
      <div className="w-full max-w-2xl bg-[#121722] h-full border-l border-[#1E2638] shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#1E2638] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="prospect-drawer-title"
              className="text-lg font-semibold text-slate-50 truncate"
            >
              {lead.name}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1">
              <span>{lead.category}</span>
              <span aria-hidden="true">·</span>
              <span>Source: {lead.source}</span>
              <span aria-hidden="true">·</span>
              <VerificationLabel status={lead.verificationStatus} compact />
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-100 rounded-lg hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 border-b border-[#1E2638] flex items-center gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('details')}
            className={`pb-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'details'
                ? 'border-amber-400 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-100'
            }`}
          >
            Details &amp; Notes
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ai')}
            className={`pb-3 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'ai'
                ? 'border-amber-400 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-100'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Lead Assistant</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'details' ? (
            <form onSubmit={handleSave} className="space-y-5">
              {/* Source & Missing Data Summary */}
              <div className="bg-[#0E131D] border border-[#1E2638] rounded-lg p-3.5 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-slate-300">
                  <span>
                    <strong className="text-slate-100">Original Source:</strong> {lead.source} ({lead.sourceRef})
                  </span>
                  {lead.googleMapsUri && (
                    <a
                      href={lead.googleMapsUri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-amber-400 hover:underline inline-flex items-center gap-1"
                    >
                      <span>Google Maps</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                {missingFields.length > 0 ? (
                  <p className="text-amber-400">
                    Missing data: {missingFields.join(', ')}
                  </p>
                ) : (
                  <p className="text-emerald-400">All core contact fields populated.</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">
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

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Notes
                  </label>
                  <textarea
                    rows={4}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add venue notes, outreach history, or follow-up dates..."
                    className={fieldClass}
                  />
                </div>
              </div>

              <div className="border-t border-[#1E2638] pt-4">
                <p className="text-xs font-medium text-slate-300 mb-2">
                  Verified Fields
                </p>
                <div className="flex flex-wrap gap-3">
                  {VERIFIABLE_FIELDS.map((item) => (
                    <label
                      key={item.key}
                      className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={verifiedFields.includes(item.key)}
                        onChange={() => toggleVerified(item.key)}
                        className="rounded border-slate-700 bg-[#0A0D14] text-amber-500 focus:ring-amber-500"
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {saveMessage && (
                <p className="text-xs text-emerald-300 bg-emerald-950/40 border border-emerald-700/60 rounded-lg px-3 py-2">
                  {saveMessage}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1E2638]">
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-400 hover:bg-rose-950/40 rounded-lg transition-colors whitespace-nowrap"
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
                      className="px-3 py-1.5 text-xs font-medium text-white bg-rose-700 rounded-lg hover:bg-rose-600 disabled:opacity-50 whitespace-nowrap"
                    >
                      {deleting ? 'Deleting...' : 'Confirm Delete'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-slate-100"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-500 rounded-lg hover:bg-amber-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-6">
              <div className="bg-[#0E131D] border border-[#1E2638] rounded-xl p-4 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    On-Demand Outreach Generator
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Gemini is only called when you click Generate. Drafts are saved for manual review and never sent automatically.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Sender / Brand Name
                    </label>
                    <input
                      type="text"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="Your name or company"
                      className="w-full px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 bg-[#0A0D14] border border-[#1E2638] rounded-lg focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Tone
                    </label>
                    <select
                      value={tone}
                      onChange={(e) =>
                        setTone(e.target.value as 'Professional' | 'Consultative' | 'Direct')
                      }
                      className="w-full px-3 py-2 text-xs text-slate-100 bg-[#0A0D14] border border-[#1E2638] rounded-lg focus:outline-none focus:border-amber-500"
                    >
                      <option value="Professional">Professional</option>
                      <option value="Consultative">Consultative</option>
                      <option value="Direct">Direct</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Your Offer / Outreach Goal
                  </label>
                  <textarea
                    rows={2}
                    value={outreachGoal}
                    onChange={(e) => setOutreachGoal(e.target.value)}
                    className="w-full px-3 py-2 text-xs text-slate-100 bg-[#0A0D14] border border-[#1E2638] rounded-lg focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={generatingAi}
                    onClick={handleGenerateAi}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-500 rounded-lg hover:bg-amber-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {generatingAi
                        ? 'Generating...'
                        : lead.aiOutreach
                          ? 'Regenerate Outreach'
                          : 'Generate Outreach'}
                    </span>
                  </button>
                </div>
              </div>

              {aiError && (
                <div className="bg-rose-950/40 border border-rose-700/60 text-rose-200 rounded-xl px-4 py-3 text-xs">
                  {aiError}
                </div>
              )}

              {lead.aiOutreach ? (
                <div className="space-y-5">
                  <div className="border border-[#1E2638] bg-[#0E131D] rounded-xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-slate-100">
                        Why {lead.name} May Be Suitable
                      </h4>
                      <span className="text-[11px] font-mono text-slate-400">
                        {lead.aiOutreach.tone} ·{' '}
                        {new Date(lead.aiOutreach.generatedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <ul className="space-y-1.5 text-xs text-slate-300">
                      {lead.aiOutreach.suitabilityReasons.map((reason, idx) => (
                        <li key={idx} className="leading-relaxed">
                          · {reason}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="border border-[#1E2638] bg-[#0E131D] rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold text-slate-100">
                        Introductory Email Draft
                      </h4>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            'email',
                            `Subject: ${lead.aiOutreach!.subject}\n\n${lead.aiOutreach!.emailBody}`,
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-200 bg-[#121722] border border-[#1E2638] rounded-md hover:bg-slate-800"
                      >
                        {copiedField === 'email' ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy Email</span>
                          </>
                        )}
                      </button>
                    </div>
                    <div className="text-xs font-medium text-slate-200 bg-[#0A0D14] px-3 py-2 rounded-lg border border-[#1E2638]">
                      Subject: {lead.aiOutreach.subject}
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs text-slate-300 leading-relaxed bg-[#0A0D14] p-3 rounded-lg border border-[#1E2638]">
                      {lead.aiOutreach.emailBody}
                    </pre>
                  </div>

                  <div className="border border-[#1E2638] bg-[#0E131D] rounded-xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold text-slate-100">
                        Short Outreach Message
                      </h4>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy('short', lead.aiOutreach!.shortMessage)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-200 bg-[#121722] border border-[#1E2638] rounded-md hover:bg-slate-800"
                      >
                        {copiedField === 'short' ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy Message</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed bg-[#0A0D14] p-3 rounded-lg border border-[#1E2638]">
                      {lead.aiOutreach.shortMessage}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="border border-dashed border-[#1E2638] rounded-xl p-8 text-center">
                  <p className="text-xs text-slate-400">
                    Click <strong className="text-slate-200">Generate Outreach</strong> above to draft personalized messaging and suitability insights for this prospect.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
