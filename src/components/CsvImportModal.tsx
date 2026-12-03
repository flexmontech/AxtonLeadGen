import { useRef, useState, type ChangeEvent } from 'react';
import { AlertTriangle, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import type { Lead, LeadInput } from '../types/lead';
import { getCsvTemplateContent, parseCsvToLeads } from '../utils/csv';
import { findDuplicatesForCandidate } from '../utils/dedupe';

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingLeads: Lead[];
  onConfirmImport: (
    leads: LeadInput[],
    strategy: 'skip' | 'update' | 'import_all',
  ) => Promise<{ created: number; updated: number; skipped: number }>;
}

export function CsvImportModal({
  isOpen,
  onClose,
  existingLeads,
  onConfirmImport,
}: CsvImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [parsedLeads, setParsedLeads] = useState<LeadInput[]>([]);
  const [skippedRows, setSkippedRows] = useState(0);
  const [detectedHeaders, setDetectedHeaders] = useState<string[]>([]);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [strategy, setStrategy] = useState<'skip' | 'update' | 'import_all'>('skip');
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const text = await file.text();
      const result = parseCsvToLeads(text, file.name);
      setFileName(file.name);
      setParsedLeads(result.leads);
      setSkippedRows(result.skippedRows);
      setDetectedHeaders(result.detectedHeaders);

      let dupes = 0;
      for (const candidate of result.leads) {
        if (findDuplicatesForCandidate(candidate, existingLeads).length > 0) {
          dupes++;
        }
      }
      setDuplicateCount(dupes);
    } catch {
      setError('Could not read the selected CSV file.');
    }
  };

  const handleDownloadTemplate = () => {
    const content = getCsvTemplateContent();
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'nightlife-leads-template.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async () => {
    if (parsedLeads.length === 0) return;
    setIsImporting(true);
    setError('');
    try {
      await onConfirmImport(parsedLeads, strategy);
      setFileName('');
      setParsedLeads([]);
      setDuplicateCount(0);
      setDetectedHeaders([]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import CSV leads.');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-import-title"
    >
      <div className="w-full max-w-2xl bg-[#121722] border border-[#1E2638] rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#1E2638]">
          <div>
            <h2 id="csv-import-title" className="text-lg font-semibold text-slate-50">
              Import Leads from CSV
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Mode 1 offline discovery · Imported records are marked unverified until reviewed.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-100 rounded-lg hover:bg-slate-800 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0E131D] border border-[#1E2638] rounded-lg p-4">
            <div className="flex items-center gap-3">
              <FileSpreadsheet className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <p className="text-sm font-medium text-slate-100">Standard CSV Format</p>
                <p className="text-xs text-slate-400">
                  Columns: name, category, address, city, country, website, phone, email, contactName, notes
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#121722] border border-[#1E2638] rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Template</span>
            </button>
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex flex-col items-center justify-center gap-2 py-8 px-4 border border-dashed border-[#2C364F] rounded-lg bg-[#0A0D14] hover:bg-[#0E131D] transition-colors text-center"
            >
              <Upload className="w-6 h-6 text-amber-400" />
              <span className="text-sm font-medium text-slate-100">
                {fileName ? `Selected: ${fileName}` : 'Choose a CSV file to preview'}
              </span>
              <span className="text-xs text-slate-400">
                Supports UTF-8 CSV with business name and optional contact details
              </span>
            </button>
          </div>

          {parsedLeads.length > 0 && (
            <div className="space-y-4 border-t border-[#1E2638] pt-4">
              <div className="grid grid-cols-3 gap-4">
                <div className="p-3 bg-[#0E131D] border border-[#1E2638] rounded-lg">
                  <div className="text-xs text-slate-400">Valid rows</div>
                  <div className="text-lg font-semibold font-mono tabular-nums text-slate-100">
                    {parsedLeads.length}
                  </div>
                </div>
                <div className="p-3 bg-[#0E131D] border border-[#1E2638] rounded-lg">
                  <div className="text-xs text-slate-400">Potential duplicates</div>
                  <div className="text-lg font-semibold font-mono tabular-nums text-amber-400">
                    {duplicateCount}
                  </div>
                </div>
                <div className="p-3 bg-[#0E131D] border border-[#1E2638] rounded-lg">
                  <div className="text-xs text-slate-400">Skipped blank rows</div>
                  <div className="text-lg font-semibold font-mono tabular-nums text-slate-300">
                    {skippedRows}
                  </div>
                </div>
              </div>

              {detectedHeaders.length > 0 && (
                <p className="text-xs text-slate-400">
                  Detected columns: {detectedHeaders.join(' · ')}
                </p>
              )}

              {duplicateCount > 0 && (
                <div className="p-3 bg-amber-950/40 border border-amber-700/50 rounded-lg space-y-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      {duplicateCount} row{duplicateCount === 1 ? '' : 's'} match existing prospects
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setStrategy('skip')}
                      className={`px-3 py-2 text-xs font-medium rounded-md border text-left transition-colors ${
                        strategy === 'skip'
                          ? 'bg-amber-500 text-slate-950 border-amber-500 font-semibold'
                          : 'bg-[#121722] text-slate-200 border-[#1E2638] hover:bg-slate-800'
                      }`}
                    >
                      Skip duplicates
                    </button>
                    <button
                      type="button"
                      onClick={() => setStrategy('update')}
                      className={`px-3 py-2 text-xs font-medium rounded-md border text-left transition-colors ${
                        strategy === 'update'
                          ? 'bg-amber-500 text-slate-950 border-amber-500 font-semibold'
                          : 'bg-[#121722] text-slate-200 border-[#1E2638] hover:bg-slate-800'
                      }`}
                    >
                      Fill missing fields
                    </button>
                    <button
                      type="button"
                      onClick={() => setStrategy('import_all')}
                      className={`px-3 py-2 text-xs font-medium rounded-md border text-left transition-colors ${
                        strategy === 'import_all'
                          ? 'bg-amber-500 text-slate-950 border-amber-500 font-semibold'
                          : 'bg-[#121722] text-slate-200 border-[#1E2638] hover:bg-slate-800'
                      }`}
                    >
                      Import all anyway
                    </button>
                  </div>
                </div>
              )}

              <div className="max-h-40 overflow-y-auto border border-[#1E2638] rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0E131D] text-slate-400 border-b border-[#1E2638]">
                    <tr>
                      <th className="py-2 px-3 font-medium">Business</th>
                      <th className="py-2 px-3 font-medium">Category</th>
                      <th className="py-2 px-3 font-medium">City</th>
                      <th className="py-2 px-3 font-medium">Contact</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E2638]/70">
                    {parsedLeads.slice(0, 6).map((item, idx) => (
                      <tr key={`${item.name}-${idx}`}>
                        <td className="py-2 px-3 font-medium text-slate-100">{item.name}</td>
                        <td className="py-2 px-3 text-slate-300">{item.category}</td>
                        <td className="py-2 px-3 text-slate-300">{item.city || '—'}</td>
                        <td className="py-2 px-3 text-slate-300">
                          {item.phone || item.website || item.email || 'Missing'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs text-rose-300 bg-rose-950/40 border border-rose-700/60 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 bg-[#0E131D] border-t border-[#1E2638]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-200 bg-[#121722] border border-[#1E2638] rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={parsedLeads.length === 0 || isImporting}
            onClick={handleImport}
            className="px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-500 rounded-lg hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            {isImporting ? 'Importing...' : `Import ${parsedLeads.length || ''} Prospects`}
          </button>
        </div>
      </div>
    </div>
  );
}
