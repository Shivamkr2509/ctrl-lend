import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  FileCheck2,
  Info,
  KeyRound,
  Languages,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useLend } from '../../context/LendContext';
import { DEMO_OTP, GRO_DETAILS, LSP_NAME, RE_ENTITY_NAME } from '../../types/lend';
import { formatINR, formatPct } from '../../lib/format';

export function Step3KFS() {
  const {
    state,
    underwriting,
    fees,
    trueAprPct,
    totalInterest,
    totalPayable,
    setKfsAcknowledged,
    setKfsLang,
    acknowledgeKfsAndDisburse,
    goToStep,
  } = useLend();

  const isHi = state.kfsLang === 'hi';
  const [expanded, setExpanded] = useState(true);
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpError, setOtpError] = useState<string | null>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const openOtpModal = () => {
    setOtpDigits(['', '', '', '', '', '']);
    setOtpError(null);
    setOtpModalOpen(true);
  };

  useEffect(() => {
    if (otpModalOpen) {
      const timer = window.setTimeout(() => inputRefs.current[0]?.focus(), 30);
      return () => window.clearTimeout(timer);
    }
  }, [otpModalOpen]);

  const submitOtp = () => {
    const code = otpDigits.join('');
    if (code.length !== 6) {
      setOtpError(isHi ? 'कृपया सभी 6 अंक दर्ज करें।' : 'Enter all 6 digits to verify e-Sign OTP.');
      return;
    }
    setOtpModalOpen(false);
    acknowledgeKfsAndDisburse(code);
  };

  useEffect(() => {
    if (!otpModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOtpModalOpen(false);
      } else if (e.key === 'Enter') {
        const code = otpDigits.join('');
        if (code.length === 6) {
          e.preventDefault();
          submitOtp();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const handleDigitChange = (index: number, raw: string) => {
    const digit = raw.replace(/\D/g, '').slice(-1);
    setOtpError(null);
    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = digit;
      return next;
    });
    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index - 1] = '';
        return next;
      });
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setOtpDigits(next);
    inputRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const kfsRows = [
    {
      idx: '1',
      label: isHi ? 'स्वीकृत मूलधन (P)' : 'Principal Sanctioned (P)',
      value: formatINR(state.loanAmount),
      note: isHi
        ? 'विनियमित इकाई (NBFC) द्वारा स्वीकृत कुल ऋण राशि'
        : 'Gross loan facility approved by Regulated Entity',
    },
    {
      idx: '2',
      label: isHi ? 'वार्षिक नाममात्र ब्याज दर' : 'Annual Nominal Interest Rate',
      value: `${underwriting.annualRatePct.toFixed(2)}% p.a.`,
      note: isHi
        ? `स्थिर घटते शेष (reducing-balance) पर दर (${underwriting.tierLabel})`
        : `Fixed reducing-balance rate (${underwriting.tierLabel} tier)`,
    },
    {
      idx: '3',
      label: isHi
        ? `प्रोसेसिंग शुल्क (${state.policy.processingFeePct}%, न्यूनतम ${formatINR(state.policy.minProcessingFee)})`
        : `Processing Fee (${state.policy.processingFeePct}%, min ${formatINR(state.policy.minProcessingFee)})`,
      value: formatINR(fees.processingFee, 2),
      note: isHi ? 'वितरण से पहले अग्रिम रूप से काटा गया शुल्क' : 'Deducted upfront from sanctioned principal',
    },
    {
      idx: '4',
      label: isHi ? `प्रोसेसिंग शुल्क पर GST (${state.policy.gstPct}%)` : `GST on Processing Fee (${state.policy.gstPct}%)`,
      value: formatINR(fees.gstOnFee, 2),
      note: isHi ? 'सरकार को जमा किया जाने वाला वस्तु एवं सेवा कर' : 'Goods & Services Tax remitted to Government',
    },
    {
      idx: '5',
      label: isHi ? 'शुद्ध वितरित राशि (Net Disbursed)' : 'Net Disbursed Amount',
      value: formatINR(fees.netDisbursed, 2),
      highlight: 'emerald',
      note: isHi
        ? `${formatINR(fees.totalUpfrontDeduction, 2)} की कटौती के बाद सीधे बैंक खाते ••${state.profile.bankAccountLast4} में जमा`
        : `Credited directly to Bank A/C ••${state.profile.bankAccountLast4} after ${formatINR(fees.totalUpfrontDeduction, 2)} upfront fee + GST deduction`,
    },
    {
      idx: '6',
      label: isHi ? 'वास्तविक वार्षिक प्रतिशत दर (True APR)' : 'True APR (Annual Percentage Rate)',
      value: `${formatPct(trueAprPct, 2)} p.a.`,
      highlight: 'cyan',
      note: isHi
        ? 'प्रोसेसिंग शुल्क + GST सहित वास्तविक वार्षिक लागत (IRR गणना)'
        : 'Effective annualized cost via IRR solver (+netDisbursed at t=0, −EMI at t=1..n)',
    },
    {
      idx: '7',
      label: isHi ? 'मासिक किस्त (Monthly EMI)' : 'Monthly EMI (Equated Monthly Installment)',
      value: formatINR(underwriting.proposedEmi, 2),
      note: isHi ? `${state.tenureMonths} महीनों के लिए देय` : `Payable monthly for ${state.tenureMonths} installments`,
    },
    {
      idx: '8',
      label: isHi ? 'कुल देय ब्याज' : 'Total Interest Payable',
      value: formatINR(totalInterest, 2),
      note: isHi ? 'संपूर्ण ऋण अवधि के दौरान कुल घटता ब्याज' : 'Cumulative reducing-balance interest over loan tenor',
    },
    {
      idx: '9',
      label: isHi ? 'उधारकर्ता द्वारा कुल देय राशि' : 'Total Amount Payable by Borrower',
      value: formatINR(totalPayable, 2),
      note: isHi ? 'मूलधन + कुल ब्याज (विलंब शुल्क को छोड़कर)' : 'Principal + Total Interest (excluding optional late fees)',
    },
    {
      idx: '10',
      label: isHi ? 'विलंब भुगतान दंड शुल्क (5+ DPD)' : 'Late Payment Penalty (Penal Charge)',
      value: `${formatINR(state.policy.latePenaltyFee)} flat`,
      highlight: 'amber',
      note: isHi
        ? '5+ दिन की देरी पर प्रति किस्त एक बार। कोई चक्रवृद्धि ब्याज नहीं।'
        : 'Charged once per missed EMI after 5+ DPD (Days Past Due). No compounding on penal charges.',
    },
    {
      idx: '11',
      label: isHi ? 'कूलिंग-ऑफ / समीक्षा अवधि' : 'Cooling-Off / Look-Up Period',
      value: isHi ? `${state.policy.coolingOffDays} दिन` : `${state.policy.coolingOffDays} days`,
      highlight: 'emerald',
      note: isHi
        ? 'बिना किसी प्री-क्लोज़र पेनल्टी के मूलधन + आनुपातिक ब्याज चुकाकर रद्द करें'
        : 'Cancel & repay principal + proportionate interest only — ZERO foreclosure penalty',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Summary Strip + Annex A Printable Sheet */}
      <section className="print-kfs-sheet rounded-2xl border border-[#262D24] bg-[#111411] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#CCFF00]/30 bg-[#CCFF00]/10 text-[#CCFF00]">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#F7F8F5]">
                {isHi
                  ? 'मुख्य तथ्य विवरण (KFS) — RBI मानक प्रकटीकरण'
                  : 'Key Fact Statement (KFS) — RBI Annex A Disclosure'}
              </h2>
              <p className="mt-0.5 text-xs text-[#9CA698]">
                {isHi ? 'विनियमित इकाई' : 'Regulated Entity'}: <span className="text-[#F7F8F5]">{RE_ENTITY_NAME}</span> · LSP:{' '}
                <span className="text-[#F7F8F5]">{LSP_NAME}</span>
              </p>
            </div>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            {/* Language Toggle EN / हिन्दी */}
            <div className="flex items-center rounded-xl border border-[#262D24] bg-[#060706]/80 p-0.5">
              <button
                type="button"
                onClick={() => setKfsLang('en')}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  !isHi ? 'bg-[#CCFF00] text-[#060706]' : 'text-[#9CA698] hover:text-[#F7F8F5]'
                }`}
              >
                <Languages className="h-3 w-3" />
                EN
              </button>
              <button
                type="button"
                onClick={() => setKfsLang('hi')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  isHi ? 'bg-[#CCFF00] text-[#060706]' : 'text-[#9CA698] hover:text-[#F7F8F5]'
                }`}
              >
                हिन्दी
              </button>
            </div>

            {/* Print / Save PDF */}
            <button
              type="button"
              onClick={() => {
                setExpanded(true);
                window.setTimeout(() => window.print(), 80);
              }}
              className="flex items-center gap-1.5 rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1.5 text-xs font-semibold text-[#38BDF8] transition hover:bg-[#38BDF8] hover:text-[#060706]"
            >
              <Printer className="h-3.5 w-3.5" />
              {isHi ? 'PDF प्रिंट करें' : 'Print / Save PDF'}
            </button>

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="flex items-center gap-1.5 rounded-xl border border-[#262D24] bg-[#060706]/60 px-3 py-1.5 text-xs font-semibold text-[#9CA698] transition hover:text-[#F7F8F5]"
            >
              {expanded ? (
                <>
                  {isHi ? 'छुपाएं' : 'Collapse'} <ChevronUp className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  {isHi ? 'दिखाएं' : 'Expand'} <ChevronDown className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Highlight APR Callout */}
        <div className="mt-5 grid gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-[#9CA698]">{isHi ? 'मूलधन (P)' : 'Principal (P)'}</p>
            <p className="mt-1 font-mono text-lg font-bold text-[#F7F8F5] tabular-nums">
              {formatINR(state.loanAmount)}
            </p>
          </div>
          <div className="rounded-xl border border-[#00E599]/30 bg-[#00E599]/8 p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-[#00E599]">{isHi ? 'शुद्ध वितरण' : 'Net Disbursed'}</p>
            <p className="mt-1 font-mono text-lg font-bold text-[#00E599] tabular-nums">
              {formatINR(fees.netDisbursed, 2)}
            </p>
          </div>
          <div className="rounded-xl border border-[#CCFF00]/40 bg-[#CCFF00]/10 p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-[#CCFF00]">True APR</p>
            <p className="mt-1 font-mono text-lg font-bold text-[#CCFF00] tabular-nums">
              {formatPct(trueAprPct, 2)}
            </p>
          </div>
          <div className="rounded-xl border border-[#262D24] bg-[#060706]/70 p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-[#9CA698]">{isHi ? 'कूलिंग-ऑफ' : 'Cooling-Off'}</p>
            <p className="mt-1 font-mono text-lg font-bold text-[#F7F8F5] tabular-nums">
              {isHi ? `${state.policy.coolingOffDays} दिन` : `${state.policy.coolingOffDays} Days`}
            </p>
          </div>
        </div>

        {/* Expandable KFS Table */}
        {expanded && (
          <div className="mt-5 overflow-x-auto rounded-xl border border-[#262D24]">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#262D24] bg-[#060706]/90 text-[11px] uppercase tracking-wider text-[#9CA698]">
                  <th className="w-10 px-4 py-3">#</th>
                  <th className="px-4 py-3">{isHi ? 'विवरण' : 'Parameter'}</th>
                  <th className="px-4 py-3 text-right">{isHi ? 'प्रकटीकरण' : 'Disclosure'}</th>
                  <th className="px-4 py-3">{isHi ? 'स्पष्टीकरण' : 'Explanation'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262D24]/60">
                {kfsRows.map((row) => {
                  const valColor =
                    row.highlight === 'cyan'
                      ? 'text-[#CCFF00]'
                      : row.highlight === 'emerald'
                        ? 'text-[#00E599]'
                        : row.highlight === 'amber'
                          ? 'text-[#FF9F1C]'
                          : 'text-[#F7F8F5]';
                  return (
                    <tr key={row.idx} className="bg-[#0B0D0B]/60 transition hover:bg-[#262D24]/20">
                      <td className="px-4 py-3 font-mono text-xs text-[#9CA698]">{row.idx}</td>
                      <td className="px-4 py-3 font-medium text-[#F7F8F5]">{row.label}</td>
                      <td className={`px-4 py-3 text-right font-mono font-bold tabular-nums ${valColor}`}>
                        {row.value}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#9CA698]">{row.note}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Print-only Annex A GRO footer */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#262D24] bg-[#060706]/50 px-4 py-3 text-[11px] text-[#9CA698]">
          <span>
            <strong className="text-[#F7F8F5]">{isHi ? 'शिकायत निवारण अधिकारी (GRO):' : 'Grievance Redressal Officer (GRO):'}</strong>{' '}
            {GRO_DETAILS.name} · {GRO_DETAILS.email} · {GRO_DETAILS.phone}
          </span>
          <span className="font-mono">RBI CMS: cms.rbi.org.in</span>
        </div>

        <div className="no-print mt-4 flex items-start gap-2.5 rounded-xl border border-[#CCFF00]/25 bg-[#060706]/60 p-3 text-xs text-[#9CA698]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#CCFF00]" />
          <span>
            {isHi ? (
              <>
                <strong className="text-[#F7F8F5]">True APR नाममात्र दर से अधिक क्यों है?</strong>{' '}
                क्योंकि अग्रिम प्रोसेसिंग शुल्क ({formatINR(fees.processingFee, 2)}) + GST ({formatINR(fees.gstOnFee, 2)}) वितरण से पहले काटे जाते हैं, इसलिए प्राप्त शुद्ध राशि पर प्रभावी दर{' '}
                <span className="font-mono text-[#F7F8F5]">{underwriting.annualRatePct.toFixed(2)}%</span> से बढ़कर{' '}
                <span className="font-mono text-[#CCFF00]">{trueAprPct.toFixed(2)}%</span> p.a. हो जाती है।
              </>
            ) : (
              <>
                <strong className="text-[#F7F8F5]">Why is True APR higher than the nominal rate?</strong>{' '}
                Because the upfront processing fee ({formatINR(fees.processingFee, 2)}) + GST ({formatINR(fees.gstOnFee, 2)}) are deducted before disbursal, your effective rate on the net cash received ({formatINR(fees.netDisbursed, 2)}) increases from{' '}
                <span className="font-mono text-[#F7F8F5]">{underwriting.annualRatePct.toFixed(2)}%</span> to{' '}
                <span className="font-mono text-[#CCFF00]">{trueAprPct.toFixed(2)}%</span> p.a.
              </>
            )}
          </span>
        </div>
      </section>

      {/* Acknowledgment & e-Sign Trigger */}
      <section className="no-print rounded-2xl border border-[#262D24] bg-[#111411] p-6">
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#262D24] bg-[#060706]/60 p-4 transition hover:border-[#CCFF00]/50">
          <input
            type="checkbox"
            checked={state.kfsAcknowledged}
            onChange={(e) => setKfsAcknowledged(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#CCFF00]"
          />
          <span className="text-sm leading-relaxed text-[#F7F8F5]">
            {isHi ? (
              <>
                मैंने <strong>मुख्य तथ्य विवरण (KFS)</strong> पढ़ और समझ लिया है, जिसमें{' '}
                <span className="font-mono text-[#CCFF00]">{formatPct(trueAprPct, 2)} p.a.</span> की True APR और{' '}
                <strong>{state.policy.coolingOffDays} दिन का शून्य-पेनल्टी कूलिंग-ऑफ अधिकार</strong> शामिल है।
              </>
            ) : (
              <>
                I have read and understood the <strong>Key Fact Statement (KFS)</strong>, including the True APR of{' '}
                <span className="font-mono text-[#CCFF00]">{formatPct(trueAprPct, 2)} p.a.</span>, upfront deductions of{' '}
                <span className="font-mono">{formatINR(fees.totalUpfrontDeduction, 2)}</span>, and my{' '}
                <strong>{state.policy.coolingOffDays}-day zero-penalty cooling-off right</strong>.
              </>
            )}
          </span>
        </label>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={() => goToStep(2)}
            className="flex items-center justify-center gap-2 rounded-xl border border-[#262D24] bg-[#060706]/70 px-4 py-2.5 text-sm font-semibold text-[#F7F8F5] transition hover:bg-[#262D24]/60"
          >
            <ArrowLeft className="h-4 w-4" />
            {isHi ? 'वापस जाएं' : 'Back to Underwriting'}
          </button>

          <button
            type="button"
            disabled={!state.kfsAcknowledged}
            onClick={openOtpModal}
            className={`flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold transition ${
              state.kfsAcknowledged
                ? 'bg-[#CCFF00] text-[#060706] shadow-[0_0_20px_rgba(204,255,0,0.28)] hover:bg-[#A3E635]'
                : 'cursor-not-allowed border border-[#262D24] bg-[#060706]/50 text-[#9CA698]/50'
            }`}
          >
            <KeyRound className="h-4 w-4" />
            {isHi ? '6-अंकों के e-Sign OTP के लिए आगे बढ़ें' : 'Proceed to 6-Digit e-Sign OTP'}
          </button>
        </div>
      </section>

      {/* Accessible 6-Digit e-Sign OTP Modal */}
      {otpModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#030403]/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="otp-modal-title"
          onClick={() => setOtpModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#262D24] bg-[#111411] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#CCFF00]/30 bg-[#CCFF00]/10 text-[#CCFF00]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h3 id="otp-modal-title" className="text-base font-bold text-[#F7F8F5]">
                    e-Sign KFS Verification
                  </h3>
                  <p className="text-xs text-[#9CA698]">
                    6-digit OTP simulation for Aadhaar / mobile e-Sign
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close OTP dialog"
                onClick={() => setOtpModalOpen(false)}
                className="rounded-lg p-1 text-[#9CA698] hover:bg-[#262D24]/60 hover:text-[#F7F8F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 text-xs text-[#9CA698]">
              Enter any 6 digits (or demo OTP{' '}
              <button
                type="button"
                onClick={() => {
                  setOtpDigits(DEMO_OTP.split(''));
                  setOtpError(null);
                  inputRefs.current[5]?.focus();
                }}
                className="rounded border border-[#CCFF00]/40 bg-[#CCFF00]/10 px-1.5 py-0.5 font-mono font-semibold text-[#CCFF00] hover:bg-[#CCFF00]/20"
              >
                {DEMO_OTP}
              </button>
              ) to e-Sign the KFS and initiate direct bank disbursal.
            </p>

            <div className="mt-5 flex justify-between gap-2" onPaste={handlePaste}>
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  aria-label={`OTP digit ${idx + 1}`}
                  value={digit}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                  className="h-12 w-11 rounded-xl border border-[#262D24] bg-[#060706] text-center font-mono text-xl font-bold text-[#F7F8F5] outline-none transition focus:border-[#CCFF00] focus:ring-2 focus:ring-[#CCFF00]/40 sm:w-12"
                />
              ))}
            </div>

            {otpError && (
              <p className="mt-3 text-xs font-medium text-[#FF3366]">{otpError}</p>
            )}

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setOtpModalOpen(false)}
                className="rounded-xl border border-[#262D24] bg-[#060706]/60 px-4 py-2 text-sm font-medium text-[#F7F8F5] hover:bg-[#262D24]/50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitOtp}
                className="rounded-xl bg-[#CCFF00] px-5 py-2 text-sm font-bold text-[#060706] transition hover:bg-[#A3E635]"
              >
                Verify &amp; Disburse
              </button>
            </div>
            <p className="mt-3 text-[11px] text-[#9CA698]/70">
              Keyboard: <kbd className="rounded border border-[#262D24] px-1 font-mono text-[10px]">0–9</kbd>,{' '}
              <kbd className="rounded border border-[#262D24] px-1 font-mono text-[10px]">Backspace</kbd>,{' '}
              <kbd className="rounded border border-[#262D24] px-1 font-mono text-[10px]">Enter</kbd>,{' '}
              <kbd className="rounded border border-[#262D24] px-1 font-mono text-[10px]">Esc</kbd>.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
