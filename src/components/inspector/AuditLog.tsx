import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Download,
  Lock,
  ScrollText,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useLend } from '../../context/LendContext';
import type { AuditCategory } from '../../types/lend';
import { formatDateTime } from '../../lib/format';
import { verifyAuditChain, type ChainVerificationResult } from '../../lib/hash';
import { ConfirmModal } from '../ConfirmModal';

const CATEGORIES: Array<{ id: AuditCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'consent', label: 'consent' },
  { id: 'underwriting', label: 'underwriting' },
  { id: 'kfs', label: 'kfs' },
  { id: 'disbursal', label: 'disbursal' },
  { id: 'repayment', label: 'repayment' },
  { id: 'policy', label: 'policy' },
  { id: 'grievance', label: 'grievance' },
];

const CATEGORY_COLORS: Record<AuditCategory, string> = {
  consent: 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]',
  underwriting: 'border-[#FF9F1C]/40 bg-[#FF9F1C]/10 text-[#FF9F1C]',
  kfs: 'border-[#00E599]/40 bg-[#00E599]/10 text-[#00E599]',
  disbursal: 'border-[#00E599]/40 bg-[#00E599]/15 text-[#00E599]',
  repayment: 'border-[#CCFF00]/40 bg-[#CCFF00]/15 text-[#CCFF00]',
  policy: 'border-[#FF3366]/40 bg-[#FF3366]/10 text-[#FF3366]',
  grievance: 'border-[#FF9F1C]/50 bg-[#FF9F1C]/15 text-[#FF9F1C]',
};

export function AuditLog() {
  const { state, clearAuditLog, simulateAuditTamper } = useLend();
  const [category, setCategory] = useState<AuditCategory | 'all'>('all');
  const [query, setQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [verification, setVerification] = useState<ChainVerificationResult | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.auditLog.filter((evt) => {
      if (category !== 'all' && evt.category !== category) return false;
      if (!q) return true;
      return (
        evt.event.toLowerCase().includes(q) ||
        evt.summary.toLowerCase().includes(q) ||
        evt.category.toLowerCase().includes(q) ||
        (evt.hash ?? '').toLowerCase().includes(q) ||
        JSON.stringify(evt.payload).toLowerCase().includes(q)
      );
    });
  }, [state.auditLog, category, query]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleVerify = () => {
    const result = verifyAuditChain(state.auditLog);
    setVerification(result);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state.auditLog, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ctrl-lend-audit-log-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="rounded-2xl border border-[#262D24] bg-[#111411] overflow-hidden">
      {/* Header */}
      <div className="border-b border-[#262D24] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ScrollText className="h-5 w-5 text-[#CCFF00]" />
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-[#F7F8F5]">
                Immutable SHA-256 Hash-Chained Audit Log
                <span className="inline-flex items-center gap-1 rounded-full border border-[#00E599]/35 bg-[#00E599]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#00E599]">
                  <Lock className="h-2.5 w-2.5" />
                  Tamper-Evident
                </span>
              </h2>
              <p className="text-xs text-[#9CA698]">
                {filtered.length} of {state.auditLog.length} events shown · Every record links via SHA-256 <code className="font-mono text-[#CCFF00]">prevHash → hash</code>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleVerify}
              className="flex items-center gap-1.5 rounded-xl border border-[#00E599]/50 bg-[#00E599]/12 px-3 py-2 text-xs font-bold text-[#00E599] transition hover:bg-[#00E599] hover:text-[#060706]"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Verify Chain
            </button>
            <button
              type="button"
              disabled={state.auditLog.length === 0}
              onClick={() => {
                simulateAuditTamper();
                setVerification(null);
              }}
              className="flex items-center gap-1.5 rounded-xl border border-[#FF9F1C]/40 bg-[#FF9F1C]/10 px-3 py-2 text-xs font-semibold text-[#FF9F1C] transition hover:bg-[#FF9F1C]/20 disabled:cursor-not-allowed disabled:opacity-40"
              title="Mutates latest record payload without re-hashing so Verify Chain catches the tamper"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Simulate Tamper
            </button>
            <button
              type="button"
              disabled={state.auditLog.length === 0}
              onClick={handleExportJson}
              className="flex items-center gap-1.5 rounded-xl border border-[#262D24] bg-[#060706]/70 px-3 py-2 text-xs font-semibold text-[#CCFF00] transition hover:border-[#CCFF00]/50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              disabled={state.auditLog.length === 0}
              onClick={() => setClearModalOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-[#262D24] bg-[#060706]/70 px-3 py-2 text-xs font-semibold text-[#FF3366] transition hover:border-[#FF3366]/50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Log
            </button>
          </div>
        </div>

        {/* Verification Result Banner */}
        {verification && (
          <div
            className={`mt-4 flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
              verification.valid
                ? 'border-[#00E599]/40 bg-[#00E599]/10 text-[#00E599]'
                : 'border-[#FF3366]/50 bg-[#FF3366]/12 text-[#FF3366]'
            }`}
          >
            {verification.valid ? (
              <ShieldCheck className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{verification.reason}</span>
          </div>
        )}

        {/* Filters + Search */}
        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                    active
                      ? 'border-[#CCFF00] bg-[#CCFF00]/15 text-[#CCFF00]'
                      : 'border-[#262D24] bg-[#060706]/60 text-[#9CA698] hover:text-[#F7F8F5]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA698]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search event, hash, payload..."
              className="w-full rounded-xl border border-[#262D24] bg-[#060706] py-1.5 pl-8 pr-3 text-xs text-[#F7F8F5] placeholder-[#9CA698]/60 outline-none transition focus:border-[#CCFF00] focus:ring-2 focus:ring-[#CCFF00]/30"
            />
          </div>
        </div>
      </div>

      {/* Event Rows */}
      <div className="max-h-[460px] divide-y divide-[#262D24]/60 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#9CA698]">
            {state.auditLog.length === 0
              ? 'No audit events recorded yet. Complete consent, underwriting, or adjust policy sliders to populate the SHA-256 chain.'
              : 'No events match your current filter and search query.'}
          </div>
        ) : (
          filtered.map((evt) => {
            const isOpen = !!expandedIds[evt.id];
            const isBroken = verification && !verification.valid && verification.brokenEventId === evt.id;
            return (
              <div
                key={evt.id}
                className={`transition ${isBroken ? 'bg-[#FF3366]/10' : 'bg-[#0B0D0B]/40 hover:bg-[#262D24]/15'}`}
              >
                <button
                  type="button"
                  onClick={() => toggleExpand(evt.id)}
                  className="flex w-full items-start gap-3 px-5 py-3.5 text-left"
                >
                  <span className="mt-0.5 text-[#9CA698]">
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4 text-[#CCFF00]" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${CATEGORY_COLORS[evt.category]}`}
                      >
                        {evt.category}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#F7F8F5]">
                        {evt.event}
                      </span>
                      {evt.hash && (
                        <span className="rounded bg-[#060706] px-1.5 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                          sha256:{evt.hash.slice(0, 10)}…
                        </span>
                      )}
                      {isBroken && (
                        <span className="rounded bg-[#FF3366]/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FF3366]">
                          TAMPERED
                        </span>
                      )}
                      <span className="ml-auto font-mono text-[11px] text-[#9CA698]">
                        {formatDateTime(evt.timestamp)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#9CA698]">{evt.summary}</p>
                  </div>
                </button>

                {isOpen && (
                  <div className="px-12 pb-4 space-y-2">
                    <div className="flex flex-wrap gap-3 font-mono text-[10px] text-[#9CA698]">
                      <span>prevHash: <code className="text-[#F7F8F5]">{evt.prevHash?.slice(0, 20)}…</code></span>
                      <span>hash: <code className="text-[#00E599]">{evt.hash?.slice(0, 20)}…</code></span>
                    </div>
                    <pre className="overflow-x-auto rounded-xl border border-[#262D24] bg-[#060706] p-3.5 font-mono text-[11px] leading-relaxed text-[#CCFF00]">
                      {JSON.stringify(
                        { id: evt.id, timestamp: evt.timestamp, event: evt.event, ...evt.payload },
                        null,
                        2,
                      )}
                    </pre>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <ConfirmModal
        open={clearModalOpen}
        title="Clear Immutable Audit Log?"
        description="This removes all logged demo events from localStorage. In production, audit trails are strictly WORM (Write-Once-Read-Many) under RBI compliance."
        confirmLabel="Clear Log"
        tone="danger"
        onConfirm={() => {
          clearAuditLog();
          setVerification(null);
          setClearModalOpen(false);
        }}
        onCancel={() => setClearModalOpen(false)}
      />
    </section>
  );
}
