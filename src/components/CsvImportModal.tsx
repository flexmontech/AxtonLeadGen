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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#24060B]/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-import-title"
    >
      <div className="w-full max-w-2xl bg-[#FFFDFB] border border-[#C8949E] rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#8A2331] bg-gradient-to-r from-[#6E1220] to-[#8C1D2E] text-white">
          <div>
            <h2 id="csv-import-title" className="text-lg font-semibold text-white">
              Import Leads from CSV
            </h2>
            <p className="text-xs text-[#FFE7A3] mt-0.5">
              Mode 1 offline discovery · Imported records are marked unverified until reviewed.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-white/85 hover:text-white rounded-lg hover:bg-white/15 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FBF0D6] border border-[#D9B14C] rounded-lg p-4">
            <div className="flex items-center gap-3">
              <FileSpreadsheet className="w-5 h-5 text-[#7C4D00] shrink-0" />
              <div>
                <p className="text-sm font-semibold text-[#180408]">Standard CSV Format</p>
                <p className="text-xs text-[#381018]">
                  Columns: name, category, address, city, country, website, phone, email, contactName, notes
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#180408] bg-white border border-[#B9828D] rounded-lg hover:bg-[#F6E4E7] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-[#9E1424]" />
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
              className="w-full flex flex-col items-center justify-center gap-2 py-8 px-4 border-2 border-dashed border-[#B9828D] rounded-lg bg-[#F9EBEE] hover:bg-[#F4DCE1] transition-colors text-center"
            >
              <Upload className="w-6 h-6 text-[#9E1424]" />
              <span className="text-sm font-semibold text-[#180408]">
                {fileName ? `Selected: ${fileName}` : 'Choose a CSV file to preview'}
              </span>
              <span className="text-xs text-[#381018]">
                Supports UTF-8 CSV with business name and optional contact details
              </span>
            </button>
          </div>

          {parsedLeads.length > 0 && (
            <div className="space-y-4 border-t border-[#DFC0C6] pt-4">
              <div className="grid grid-cols-3 gap-4">
                <div className="p-3 bg-[#F6E4E7] border border-[#C8949E] rounded-lg">
                  <div className="text-xs font-medium text-[#381018]">Valid rows</div>
                  <div className="text-lg font-semibold font-mono tabular-nums text-[#180408]">
                    {parsedLeads.length}
                  </div>
                </div>
                <div className="p-3 bg-[#FBF0D6] border border-[#D9B14C] rounded-lg">
                  <div className="text-xs font-medium text-[#4F3000]">Potential duplicates</div>
                  <div className="text-lg font-semibold font-mono tabular-nums text-[#7C4D00]">
                    {duplicateCount}
                  </div>
                </div>
                <div className="p-3 bg-[#F6E4E7] border border-[#C8949E] rounded-lg">
                  <div className="text-xs font-medium text-[#381018]">Skipped blank rows</div>
                  <div className="text-lg font-semibold font-mono tabular-nums text-[#180408]">
                    {skippedRows}
                  </div>
                </div>
              </div>

              {detectedHeaders.length > 0 && (
                <p className="text-xs text-[#381018]">
                  Detected columns: {detectedHeaders.join(' · ')}
                </p>
              )}

              {duplicateCount > 0 && (
                <div className="p-3 bg-[#FBF0D6] border border-[#D9B14C] rounded-lg space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#6E4400]">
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
                          ? 'bg-[#9E1424] text-white border-[#9E1424] font-semibold'
                          : 'bg-white text-[#180408] border-[#B9828D] hover:bg-[#F6E4E7]'
                      }`}
                    >
                      Skip duplicates
                    </button>
                    <button
                      type="button"
                      onClick={() => setStrategy('update')}
                      className={`px-3 py-2 text-xs font-medium rounded-md border text-left transition-colors ${
                        strategy === 'update'
                          ? 'bg-[#9E1424] text-white border-[#9E1424] font-semibold'
                          : 'bg-white text-[#180408] border-[#B9828D] hover:bg-[#F6E4E7]'
                      }`}
                    >
                      Fill missing fields
                    </button>
                    <button
                      type="button"
                      onClick={() => setStrategy('import_all')}
                      className={`px-3 py-2 text-xs font-medium rounded-md border text-left transition-colors ${
                        strategy === 'import_all'
                          ? 'bg-[#9E1424] text-white border-[#9E1424] font-semibold'
                          : 'bg-white text-[#180408] border-[#B9828D] hover:bg-[#F6E4E7]'
                      }`}
                    >
                      Import all anyway
                    </button>
                  </div>
                </div>
              )}

              <div className="max-h-40 overflow-y-auto border border-[#C8949E] rounded-lg bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6E4E7] text-[#381018] border-b border-[#C8949E]">
                    <tr>
                      <th className="py-2 px-3 font-semibold">Business</th>
                      <th className="py-2 px-3 font-semibold">Category</th>
                      <th className="py-2 px-3 font-semibold">City</th>
                      <th className="py-2 px-3 font-semibold">Contact</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFC0C6]">
                    {parsedLeads.slice(0, 6).map((item, idx) => (
                      <tr key={`${item.name}-${idx}`}>
                        <td className="py-2 px-3 font-semibold text-[#180408]">{item.name}</td>
                        <td className="py-2 px-3 text-[#381018]">{item.category}</td>
                        <td className="py-2 px-3 text-[#381018]">{item.city || '—'}</td>
                        <td className="py-2 px-3 text-[#381018]">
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
            <p className="text-xs font-medium text-rose-900 bg-rose-50 border border-rose-300 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 bg-[#F6E4E7] border-t border-[#C8949E]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-[#180408] bg-white border border-[#B9828D] rounded-lg hover:bg-[#F9EBEE] transition-colors whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={parsedLeads.length === 0 || isImporting}
            onClick={handleImport}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#9E1424] rounded-lg hover:bg-[#820F1C] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            {isImporting ? 'Importing...' : `Import ${parsedLeads.length || ''} Prospects`}
          </button>
        </div>
      </div>
    </div>
  );
}
