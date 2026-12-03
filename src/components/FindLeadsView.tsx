import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  ExternalLink,
  Globe,
  MapPin,
  Phone,
  Plus,
  Search,
  Upload,
} from 'lucide-react';
import { searchPlacesApi } from '../api/client';
import {
  BUSINESS_CATEGORIES,
  PIPELINE_STAGES,
  type BusinessCategory,
  type DiscoveredPlace,
  type Lead,
  type LeadInput,
  type PipelineStage,
  type PlacesStatusResponse,
  type VerifiableField,
} from '../types/lead';
import { findDuplicatesForCandidate } from '../utils/dedupe';

interface FindLeadsViewProps {
  existingLeads: Lead[];
  placesStatus: PlacesStatusResponse | null;
  onSaveLead: (input: LeadInput) => Promise<Lead>;
  onOpenCsvImport: () => void;
  onSelectLead: (lead: Lead) => void;
}

const VERIFIABLE_OPTIONS: { key: VerifiableField; label: string }[] = [
  { key: 'name', label: 'Business name' },
  { key: 'address', label: 'Address' },
  { key: 'phone', label: 'Telephone' },
  { key: 'website', label: 'Website' },
  { key: 'email', label: 'Email' },
  { key: 'contactName', label: 'Contact person' },
];

const inputClass =
  'w-full px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 bg-[#0A0D14] border border-[#1E2638] rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-amber-500';

export function FindLeadsView({
  existingLeads,
  placesStatus,
  onSaveLead,
  onOpenCsvImport,
  onSelectLead,
}: FindLeadsViewProps) {
  const [mode, setMode] = useState<'manual' | 'places'>(
    placesStatus?.configured ? 'places' : 'manual',
  );

  // Mode 1: Manual entry state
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
  const [manualSaving, setManualSaving] = useState(false);
  const [manualFeedback, setManualFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Mode 2: Google Places discovery state
  const [searchCity, setSearchCity] = useState('');
  const [searchLocation, setSearchLocation] = useState('');
  const [searchCategory, setSearchCategory] = useState<BusinessCategory>('Nightclub & Bar');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searching, setSearching] = useState(false);
  const [placesResults, setPlacesResults] = useState<DiscoveredPlace[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [lastQuery, setLastQuery] = useState('');
  const [placesError, setPlacesError] = useState('');
  const [savingPlaceIds, setSavingPlaceIds] = useState<Set<string>>(new Set());

  const manualDuplicates = useMemo(() => {
    if (!name.trim() && !phone.trim() && !website.trim()) return [];
    return findDuplicatesForCandidate(
      { name, city, address, phone, website, sourceRef: 'Direct entry' },
      existingLeads,
    );
  }, [name, city, address, phone, website, existingLeads]);

  const toggleVerifiedField = (field: VerifiableField) => {
    setVerifiedFields((prev) =>
      prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field],
    );
  };

  const handleManualSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setManualFeedback({ type: 'error', message: 'Business name is required.' });
      return;
    }

    setManualSaving(true);
    setManualFeedback(null);
    try {
      await onSaveLead({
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
        source: 'Manual Entry',
        sourceRef: 'Direct entry',
        verifiedFields,
      });

      setName('');
      setAddress('');
      setCity('');
      setCountry('');
      setWebsite('');
      setPhone('');
      setEmail('');
      setContactName('');
      setContactRole('');
      setStage('New');
      setNotes('');
      setVerifiedFields([]);
      setManualFeedback({
        type: 'success',
        message: 'Prospect saved to your workspace.',
      });
    } catch (err) {
      setManualFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to save prospect.',
      });
    } finally {
      setManualSaving(false);
    }
  };

  const handlePlacesSearch = async (e: FormEvent) => {
    e.preventDefault();
    setPlacesError('');
    if (!searchCity.trim() && !searchLocation.trim() && !searchKeyword.trim()) {
      setPlacesError('Enter a city, neighborhood, or keyword to search.');
      return;
    }

    setSearching(true);
    try {
      const response = await searchPlacesApi({
        city: searchCity,
        location: searchLocation,
        category: searchCategory,
        keyword: searchKeyword,
      });
      setPlacesResults(response.places);
      setNextPageToken(response.nextPageToken);
      setLastQuery(response.query);
    } catch (err) {
      setPlacesError(
        err instanceof Error ? err.message : 'Unable to query Google Places API.',
      );
      setPlacesResults([]);
      setNextPageToken(null);
    } finally {
      setSearching(false);
    }
  };

  const handleLoadMorePlaces = async () => {
    if (!nextPageToken) return;
    setSearching(true);
    setPlacesError('');
    try {
      const response = await searchPlacesApi({
        city: searchCity,
        location: searchLocation,
        category: searchCategory,
        keyword: searchKeyword,
        pageToken: nextPageToken,
      });
      setPlacesResults((prev) => [...prev, ...response.places]);
      setNextPageToken(response.nextPageToken);
    } catch (err) {
      setPlacesError(
        err instanceof Error ? err.message : 'Unable to load additional results.',
      );
    } finally {
      setSearching(false);
    }
  };

  const handleSavePlace = async (place: DiscoveredPlace) => {
    setSavingPlaceIds((prev) => new Set(prev).add(place.placeId));
    try {
      await onSaveLead({
        name: place.name,
        category: place.category,
        address: place.address,
        city: place.city,
        country: place.country,
        website: place.website,
        phone: place.phone,
        googleMapsUri: place.googleMapsUri,
        rating: place.rating,
        userRatingCount: place.userRatingCount,
        source: 'Google Places API',
        sourceRef: place.sourceRef,
        verifiedFields: place.verifiedFields,
        stage: 'New',
      });
    } finally {
      setSavingPlaceIds((prev) => {
        const next = new Set(prev);
        next.delete(place.placeId);
        return next;
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Find Leads
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Add prospects manually, bulk-import CSV lists, or search via Google Places API when configured.
          </p>
        </div>

        {/* Operating Mode Switch */}
        <div className="inline-flex items-center gap-1 p-1 bg-[#121722] border border-[#1E2638] rounded-lg">
          <button
            type="button"
            onClick={() => setMode('manual')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === 'manual'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:text-slate-50'
            }`}
          >
            Manual Entry & CSV
          </button>
          <button
            type="button"
            onClick={() => setMode('places')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === 'places'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:text-slate-50'
            }`}
          >
            Google Places API
          </button>
        </div>
      </div>

      {mode === 'manual' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <form
            onSubmit={handleManualSubmit}
            className="lg:col-span-2 bg-[#121722] border border-[#1E2638] rounded-xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#1E2638] pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-100">
                  Add Business Prospect Manually
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Source recorded as Manual Entry · Missing fields remain clearly flagged.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenCsvImport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#0E131D] border border-[#1E2638] rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Bulk CSV Import</span>
              </button>
            </div>

            {manualDuplicates.length > 0 && (
              <div className="p-3.5 bg-amber-950/40 border border-amber-700/50 rounded-lg space-y-2">
                <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    Potential duplicate detected ({manualDuplicates.length} matching prospect
                    {manualDuplicates.length === 1 ? '' : 's'})
                  </span>
                </div>
                <div className="space-y-1">
                  {manualDuplicates.slice(0, 3).map((match) => (
                    <div
                      key={match.existingLead.id}
                      className="flex items-center justify-between gap-2 text-xs text-amber-200"
                    >
                      <span>
                        <strong>{match.existingLead.name}</strong> ·{' '}
                        {match.existingLead.city || match.existingLead.address || 'No location'} (
                        {match.reasons.join(', ')})
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectLead(match.existingLead)}
                        className="underline font-medium text-amber-300 hover:text-amber-200 whitespace-nowrap shrink-0"
                      >
                        Open existing
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Business Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Velvet Room Lounge"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Business Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as BusinessCategory)}
                  className={inputClass}
                >
                  {BUSINESS_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Street Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street number and name"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  City
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Austin"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Country / Region
                </label>
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="e.g. United States"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Website URL
                </label>
                <input
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://example.com"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Telephone
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (512) 555-0199"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Contact Name
                </label>
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="General Manager or Booking Lead"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Contact Role
                </label>
                <input
                  type="text"
                  value={contactRole}
                  onChange={(e) => setContactRole(e.target.value)}
                  placeholder="e.g. Events Director"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="bookings@venue.com"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Initial Pipeline Stage
                </label>
                <select
                  value={stage}
                  onChange={(e) => setStage(e.target.value as PipelineStage)}
                  className={inputClass}
                >
                  {PIPELINE_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Notes
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Venue capacity, event nights, referral context, or follow-up reminders..."
                  className={inputClass}
                />
              </div>
            </div>

            <div className="border-t border-[#1E2638] pt-4">
              <p className="text-xs font-medium text-slate-300 mb-2">
                Mark fields you have directly verified (optional)
              </p>
              <div className="flex flex-wrap gap-3">
                {VERIFIABLE_OPTIONS.map((opt) => (
                  <label
                    key={opt.key}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={verifiedFields.includes(opt.key)}
                      onChange={() => toggleVerifiedField(opt.key)}
                      className="rounded border-slate-700 bg-[#0A0D14] text-amber-500 focus:ring-amber-500"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {manualFeedback && (
              <div
                className={`text-xs px-3.5 py-2.5 rounded-lg border ${
                  manualFeedback.type === 'success'
                    ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-300'
                    : 'bg-rose-950/40 border-rose-700/60 text-rose-300'
                }`}
              >
                {manualFeedback.message}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={manualSaving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-slate-950 bg-amber-500 rounded-lg hover:bg-amber-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{manualSaving ? 'Saving...' : 'Save Prospect'}</span>
              </button>
            </div>
          </form>

          {/* Mode 1 Guide & CSV Card */}
          <div className="bg-[#121722] border border-[#1E2638] rounded-xl p-6 space-y-5">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Mode 1 · Manual &amp; CSV Discovery
              </h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Works offline with zero external API dependencies. All records preserve their original source and track which contact fields are verified versus missing.
              </p>
            </div>

            <div className="border-t border-[#1E2638] pt-4 space-y-3">
              <h4 className="text-xs font-semibold text-slate-200">
                Bulk Import via CSV
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Upload venue spreadsheets from local directories, event lists, or spreadsheets. Duplicates are automatically flagged before import.
              </p>
              <button
                type="button"
                onClick={onOpenCsvImport}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-200 bg-[#0E131D] border border-[#1E2638] rounded-lg hover:bg-slate-800 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Open CSV Importer</span>
              </button>
            </div>

            <div className="border-t border-[#1E2638] pt-4 space-y-2">
              <h4 className="text-xs font-semibold text-slate-200">
                Target Categories
              </h4>
              <ul className="text-xs text-slate-400 space-y-1">
                {BUSINESS_CATEGORIES.map((cat) => (
                  <li key={cat}>· {cat}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Places Configuration Banner if unconfigured or incompatible key format */}
          {placesStatus && !placesStatus.configured && (
            <div className="bg-amber-950/35 border border-amber-700/50 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3 max-w-2xl">
                <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-amber-200">
                    Google Places API credentials not configured
                  </h3>
                  <p className="text-xs text-amber-200/80 mt-1 leading-relaxed">
                    Set <code className="font-mono bg-amber-950 px-1 py-0.5 rounded">GOOGLE_PLACES_API_KEY</code> (or <code className="font-mono bg-amber-950 px-1 py-0.5 rounded">GOOGLE_MAPS_API_KEY</code>) in your server environment to enable live business discovery. Manual entry and CSV import remain fully active.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMode('manual')}
                className="px-4 py-2 text-xs font-medium text-amber-200 bg-[#121722] border border-amber-700/60 rounded-lg hover:bg-amber-950/60 transition-colors whitespace-nowrap shrink-0"
              >
                Switch to Manual / CSV
              </button>
            </div>
          )}

          {placesStatus && placesStatus.configured && placesStatus.looksLikeGoogleKey === false && (
            <div className="bg-amber-950/35 border border-amber-700/50 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3 max-w-2xl">
                <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-amber-200">
                    Google Maps Platform API key format required
                  </h3>
                  <p className="text-xs text-amber-200/80 mt-1 leading-relaxed">
                    {placesStatus.message}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMode('manual')}
                className="px-4 py-2 text-xs font-medium text-amber-200 bg-[#121722] border border-amber-700/60 rounded-lg hover:bg-amber-950/60 transition-colors whitespace-nowrap shrink-0"
              >
                Use Manual / CSV
              </button>
            </div>
          )}

          {/* Places Search Form */}
          <form
            onSubmit={handlePlacesSearch}
            className="bg-[#121722] border border-[#1E2638] rounded-xl p-6 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  City *
                </label>
                <input
                  type="text"
                  value={searchCity}
                  onChange={(e) => setSearchCity(e.target.value)}
                  placeholder="e.g. Miami, Chicago, London"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Neighborhood / Area
                </label>
                <input
                  type="text"
                  value={searchLocation}
                  onChange={(e) => setSearchLocation(e.target.value)}
                  placeholder="e.g. Wynwood, Soho"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Business Category
                </label>
                <select
                  value={searchCategory}
                  onChange={(e) => setSearchCategory(e.target.value as BusinessCategory)}
                  className={inputClass}
                >
                  {BUSINESS_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Optional Keyword
                </label>
                <input
                  type="text"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  placeholder="e.g. rooftop, jazz, speakeasy"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-slate-400">
                Queries Google Places API (New) Text Search on the server. Missing contact details (such as direct email) are explicitly listed.
              </p>
              <button
                type="submit"
                disabled={searching || (placesStatus !== null && !placesStatus.configured)}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-slate-950 bg-amber-500 rounded-lg hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
              >
                <Search className="w-3.5 h-3.5" />
                <span>{searching ? 'Searching...' : 'Search Places'}</span>
              </button>
            </div>
          </form>

          {placesError && (
            <div className="bg-rose-950/40 border border-rose-700/60 text-rose-200 rounded-xl px-5 py-4 text-xs">
              {placesError}
            </div>
          )}

          {placesResults.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">
                  Showing <strong className="font-mono tabular-nums text-slate-200">{placesResults.length}</strong> results for &ldquo;{lastQuery}&rdquo; · Source: Google Places API
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {placesResults.map((place) => {
                  const duplicates = findDuplicatesForCandidate(
                    {
                      name: place.name,
                      city: place.city,
                      address: place.address,
                      phone: place.phone,
                      website: place.website,
                      sourceRef: place.sourceRef,
                    },
                    existingLeads,
                  );
                  const isSaved = duplicates.length > 0;
                  const isSaving = savingPlaceIds.has(place.placeId);

                  return (
                    <div
                      key={place.placeId || place.name}
                      className="bg-[#121722] border border-[#1E2638] rounded-xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <h3 className="text-base font-semibold text-slate-100">
                              {place.name}
                            </h3>
                            {place.rating !== null && (
                              <span className="text-xs font-mono tabular-nums text-amber-400 shrink-0">
                                {place.rating.toFixed(1)} ({place.userRatingCount ?? 0})
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {place.category} · {place.primaryTypeLabel} · {place.source}
                          </p>
                        </div>

                        <div className="space-y-1.5 text-xs text-slate-300">
                          <div className="flex items-start gap-2">
                            <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                            <span>{place.address || 'Address unavailable'}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            <span className="font-mono tabular-nums">
                              {place.phone || 'Telephone not listed'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            {place.website ? (
                              <a
                                href={place.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-amber-400 hover:underline truncate max-w-xs inline-flex items-center gap-1"
                              >
                                <span className="truncate">{place.website}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                            ) : (
                              <span className="text-slate-500">Website not listed</span>
                            )}
                          </div>
                        </div>

                        <div className="text-xs text-slate-400 border-t border-[#1E2638] pt-2.5">
                          <span className="text-emerald-400 font-medium">
                            Verified: {place.verifiedFields.join(', ') || 'Name'}
                          </span>
                          {' · '}
                          <span className="text-amber-400">
                            Missing: {place.missingFields.join(', ')}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-1">
                        {place.googleMapsUri ? (
                          <a
                            href={place.googleMapsUri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-slate-400 hover:text-slate-200 underline whitespace-nowrap"
                          >
                            View on Google Maps
                          </a>
                        ) : (
                          <span />
                        )}

                        {isSaved ? (
                          <button
                            type="button"
                            onClick={() => onSelectLead(duplicates[0].existingLead)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-300 bg-emerald-950/50 border border-emerald-700/60 rounded-lg hover:bg-emerald-950 transition-colors whitespace-nowrap shrink-0"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Saved in Prospects</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleSavePlace(place)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-500 rounded-lg hover:bg-amber-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{isSaving ? 'Saving...' : 'Save Prospect'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {nextPageToken && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    disabled={searching}
                    onClick={handleLoadMorePlaces}
                    className="px-4 py-2 text-xs font-medium text-slate-200 bg-[#121722] border border-[#1E2638] rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    {searching ? 'Loading...' : 'Load More Results'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
