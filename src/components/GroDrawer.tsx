import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  HeadphonesIcon,
  Mail,
  MapPin,
  Phone,
  Send,
  X,
} from 'lucide-react';
import { useLend } from '../context/LendContext';
import { GRO_DETAILS } from '../types/lend';
import { formatDateTime } from '../lib/format';

interface GroDrawerProps {
  open: boolean;
  onClose: () => void;
}

const ISSUE_CATEGORIES = [
  'KFS / APR Disclosure Query',
  'Cooling-Off Cancellation',
  'Repayment / Auto-Debit Dispute',
  'Bureau / Data Privacy Request',
  'Other Grievance',
];

export function GroDrawer({ open, onClose }: GroDrawerProps) {
  const { state, submitGrievance } = useLend();
  const [category, setCategory] = useState(ISSUE_CATEGORIES[0]);
  const [message, setMessage] = useState('');
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    const ticket = submitGrievance(category, message);
    setSubmittedId(ticket.ticketId);
    setMessage('');
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end bg-[#030403]/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gro-drawer-title"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-[#262D24] bg-[#111411] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-[#262D24] p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#CCFF00]/30 bg-[#CCFF00]/10 text-[#CCFF00]">
              <HeadphonesIcon className="h-5 w-5" />
            </div>
            <div>
              <h2 id="gro-drawer-title" className="text-base font-bold text-[#F7F8F5]">
                Grievance Redressal (GRO)
              </h2>
              <p className="text-xs text-[#9CA698]">Mandatory RBI DLG Nodal Officer Desk</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close GRO drawer"
            onClick={onClose}
            className="rounded-lg p-1 text-[#9CA698] hover:bg-[#262D24]/60 hover:text-[#F7F8F5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Nodal Officer Contact Card */}
          <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-4 space-y-2.5 text-xs">
            <div>
              <p className="font-bold text-[#F7F8F5] text-sm">{GRO_DETAILS.name}</p>
              <p className="text-[#9CA698]">{GRO_DETAILS.designation}</p>
            </div>
            <div className="space-y-1.5 border-t border-[#262D24] pt-2.5 text-[#9CA698]">
              <p className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-[#CCFF00]" /> {GRO_DETAILS.email}</p>
              <p className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-[#CCFF00]" /> {GRO_DETAILS.phone}</p>
              <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#CCFF00]" /> {GRO_DETAILS.address}</p>
            </div>
            <div className="flex items-center justify-between border-t border-[#262D24] pt-2.5 font-mono text-[10px]">
              <span className="text-[#00E599]">Ack SLA: {GRO_DETAILS.slaAckHours}h</span>
              <span className="text-[#FF9F1C]">Resolution SLA: {GRO_DETAILS.slaResolveDays}d</span>
              <a
                href={GRO_DETAILS.rbiCmsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#38BDF8] hover:underline"
              >
                RBI CMS <ExternalLink className="h-2.5 w-2.5" />
              </a>
            </div>
          </div>

          {/* Submit Ticket Form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#F7F8F5]">
              Raise a Compliance Ticket
            </h3>
            <div>
              <label htmlFor="gro-category" className="block text-xs text-[#9CA698]">Category</label>
              <select
                id="gro-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#262D24] bg-[#060706] px-3 py-2 text-xs text-[#F7F8F5] outline-none focus:border-[#CCFF00]"
              >
                {ISSUE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="gro-message" className="block text-xs text-[#9CA698]">Describe your issue</label>
              <textarea
                id="gro-message"
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="e.g., I exercised my cooling-off right and want confirmation of zero foreclosure penalty..."
                className="mt-1 w-full rounded-xl border border-[#262D24] bg-[#060706] p-3 text-xs text-[#F7F8F5] placeholder-[#9CA698]/60 outline-none focus:border-[#CCFF00]"
              />
            </div>
            <button
              type="submit"
              disabled={!message.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#CCFF00] px-4 py-2.5 text-xs font-bold text-[#060706] transition hover:bg-[#A3E635] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              Submit Ticket &amp; Log Audit Event
            </button>
          </form>

          {submittedId && (
            <div className="flex items-start gap-2 rounded-xl border border-[#00E599]/40 bg-[#00E599]/10 p-3 text-xs text-[#00E599]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Ticket <strong className="font-mono">{submittedId}</strong> logged in the SHA-256 audit chain. Response due within {GRO_DETAILS.slaAckHours}h.
              </span>
            </div>
          )}

          {/* Ticket History */}
          {state.grievances.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#9CA698]">
                Submitted Tickets ({state.grievances.length})
              </h3>
              {state.grievances.map((t) => (
                <div key={t.ticketId} className="rounded-xl border border-[#262D24] bg-[#060706]/60 p-3 text-xs">
                  <div className="flex items-center justify-between font-mono">
                    <span className="font-bold text-[#CCFF00]">{t.ticketId}</span>
                    <span className="rounded bg-[#00E599]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#00E599]">
                      {t.status}
                    </span>
                  </div>
                  <p className="mt-1 font-semibold text-[#F7F8F5]">{t.category}</p>
                  <p className="mt-0.5 text-[#9CA698]">{t.message}</p>
                  <p className="mt-1 font-mono text-[10px] text-[#9CA698]/70">{formatDateTime(t.createdAt)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
