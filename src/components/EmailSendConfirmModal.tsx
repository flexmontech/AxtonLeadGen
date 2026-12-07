import { Mail, Send, X } from 'lucide-react';
import { formatFollowUpDateLabel } from '../utils/followUps';

interface EmailSendConfirmModalProps {
  isOpen: boolean;
  sending: boolean;
  isDemoMode?: boolean;
  fromEmail: string;
  toEmail: string;
  subject: string;
  body: string;
  followUpDate: string;
  followUpNote: string;
  isThreadReply: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function EmailSendConfirmModal({
  isOpen,
  sending,
  isDemoMode = false,
  fromEmail,
  toEmail,
  subject,
  body,
  followUpDate,
  followUpNote,
  isThreadReply,
  onConfirm,
  onCancel,
}: EmailSendConfirmModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#24060B]/70 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-gmail-send-title"
    >
      <div className="w-full max-w-xl bg-[#FFFDFB] border border-[#C8949E] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-4 bg-gradient-to-r from-[#6E1220] to-[#8C1D2E] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Mail className="w-4 h-4 text-[#FFE7A3]" />
            <h3 id="confirm-gmail-send-title" className="text-sm font-semibold">
              {isDemoMode
                ? 'Confirm Outreach Email Preview'
                : 'Confirm & Send Email via Gmail'}
            </h3>
          </div>
          <button
            type="button"
            disabled={sending}
            onClick={onCancel}
            className="p-1.5 text-white/80 hover:text-white rounded-lg hover:bg-white/15"
            aria-label="Cancel sending email"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          <p className="text-[#381018] leading-relaxed">
            {isDemoMode
              ? 'Guest Session logs this email preview to the venue timeline and updates your follow-up schedule locally without sending a live email. Sign in with Google anytime to send via live Gmail.'
              : 'Review the recipient, subject, and message below before sending from your Gmail account.'}
          </p>

          <div className="bg-[#F9EBEE] border border-[#DFC0C6] rounded-xl p-3.5 space-y-1.5">
            <div>
              <span className="font-semibold text-[#56202C]">From:</span>{' '}
              <span className="font-mono text-[#180408]">{fromEmail}</span>
            </div>
            <div>
              <span className="font-semibold text-[#56202C]">To:</span>{' '}
              <span className="font-mono font-semibold text-[#8E101F]">{toEmail}</span>
            </div>
            <div>
              <span className="font-semibold text-[#56202C]">Subject:</span>{' '}
              <span className="font-semibold text-[#180408]">{subject}</span>
            </div>
            {isThreadReply && !isDemoMode && (
              <div className="text-[11px] font-medium text-[#7C4D00]">
                Sending as a follow-up reply in the existing Gmail thread.
              </div>
            )}
          </div>

          <div className="border border-[#C8949E] rounded-xl p-3.5 bg-white">
            <div className="text-[11px] font-semibold text-[#56202C] mb-1.5">
              Message Preview
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs text-[#180408] leading-relaxed max-h-56 overflow-y-auto">
              {body}
            </pre>
          </div>

          {followUpDate && (
            <div className="bg-[#FBF0D6] border border-[#D9B14C] rounded-xl p-3 text-[#4F3000]">
              <strong>Scheduled Follow-Up:</strong> {formatFollowUpDateLabel(followUpDate)}
              {followUpNote ? ` — ${followUpNote}` : ''}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-[#F6E4E7] border-t border-[#C8949E] flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={sending}
            onClick={onCancel}
            className="px-4 py-2 text-xs font-semibold text-[#381018] bg-white border border-[#B9828D] rounded-lg hover:bg-[#F9EBEE] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#9E1424] rounded-lg hover:bg-[#820F1C] disabled:opacity-50 shadow-sm"
          >
            <Send className="w-3.5 h-3.5" />
            <span>
              {sending
                ? 'Saving...'
                : isDemoMode
                  ? 'Log Preview & Schedule Follow-Up'
                  : 'Confirm & Send via Gmail'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
