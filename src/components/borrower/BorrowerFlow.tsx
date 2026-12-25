import { Check, FileCheck2, Landmark, ReceiptText, Scale, SlidersHorizontal } from 'lucide-react';
import { useLend } from '../../context/LendContext';
import type { BorrowerStep } from '../../types/lend';
import { Step1Configure } from './Step1Configure';
import { Step2Underwriting } from './Step2Underwriting';
import { Step3KFS } from './Step3KFS';
import { Step4Disbursal } from './Step4Disbursal';
import { Step5Repayment } from './Step5Repayment';

const STEPS: Array<{
  id: BorrowerStep;
  label: string;
  short: string;
  icon: typeof SlidersHorizontal;
}> = [
  { id: 1, label: 'Configure & Consent', short: 'Configure', icon: SlidersHorizontal },
  { id: 2, label: 'Underwriting & FOIR', short: 'Underwrite', icon: Scale },
  { id: 3, label: 'Key Fact Statement', short: 'KFS & e-Sign', icon: FileCheck2 },
  { id: 4, label: 'Direct Disbursal', short: 'Disbursal', icon: Landmark },
  { id: 5, label: 'Repayment Schedule', short: 'Repayment', icon: ReceiptText },
];

export function BorrowerFlow() {
  const { state, underwriting, goToStep } = useLend();

  const canJumpTo = (target: BorrowerStep): boolean => {
    if (target === 1) return true;
    const hasConsent =
      state.consent.dataPull && state.consent.directDisbursal && state.consent.purposeLimitation;
    if (target === 2) return hasConsent && !underwriting.validationError;
    if (target === 3) {
      const aaUnlocked =
        state.aaReport?.unlockedStarterAmount !== null &&
        state.aaReport?.unlockedStarterAmount !== undefined &&
        state.loanAmount <= state.aaReport.unlockedStarterAmount;
      return (
        hasConsent &&
        !underwriting.validationError &&
        (underwriting.decision !== 'REJECT' || aaUnlocked)
      );
    }
    if (target === 4 || target === 5) return state.activeLoan !== null;
    return false;
  };

  return (
    <div className="space-y-6">
      {/* 5-Step Progress Stepper */}
      <div className="no-print rounded-2xl border border-[#262D24] bg-[#111411]/70 p-3 sm:p-4">
        <div className="grid grid-cols-5 gap-2">
          {STEPS.map((step) => {
            const Icon = step.icon;
            const isCurrent = state.currentStep === step.id;
            const isCompleted =
              (step.id === 1 && state.consent.grantedAt !== null) ||
              (step.id === 2 && state.currentStep > 2 && underwriting.decision !== 'REJECT') ||
              (step.id === 3 && state.activeLoan !== null) ||
              (step.id === 4 && state.activeLoan !== null && state.currentStep > 4) ||
              (step.id === 5 &&
                state.activeLoan !== null &&
                (state.activeLoan.status === 'closed' ||
                  state.activeLoan.status === 'foreclosed' ||
                  state.activeLoan.status === 'cooling_off_exited'));
            const enabled = canJumpTo(step.id);

            return (
              <button
                key={step.id}
                type="button"
                disabled={!enabled}
                onClick={() => enabled && goToStep(step.id)}
                className={`group flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-center transition sm:flex-row sm:justify-center sm:gap-2.5 sm:px-3 ${
                  isCurrent
                    ? 'border-[#CCFF00] bg-[#CCFF00]/12 text-[#F7F8F5] shadow-[0_0_16px_rgba(204,255,0,0.14)]'
                    : isCompleted
                      ? 'border-[#00E599]/40 bg-[#00E599]/8 text-[#00E599] hover:border-[#00E599]/70'
                      : enabled
                        ? 'border-[#262D24] bg-[#060706]/50 text-[#9CA698] hover:border-[#CCFF00]/40 hover:text-[#F7F8F5]'
                        : 'cursor-not-allowed border-[#262D24]/50 bg-[#060706]/30 text-[#9CA698]/40'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    isCurrent
                      ? 'bg-[#CCFF00] text-[#060706]'
                      : isCompleted
                        ? 'bg-[#00E599] text-[#060706]'
                        : 'bg-[#262D24] text-[#9CA698]'
                  }`}
                >
                  {isCompleted && !isCurrent ? (
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  ) : (
                    step.id
                  )}
                </span>
                <div className="min-w-0">
                  <span className="hidden text-xs font-semibold lg:inline">{step.label}</span>
                  <span className="text-[11px] font-semibold lg:hidden">{step.short}</span>
                </div>
                <Icon className="hidden h-3.5 w-3.5 opacity-60 xl:inline" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Step Content */}
      {state.currentStep === 1 && <Step1Configure />}
      {state.currentStep === 2 && <Step2Underwriting />}
      {state.currentStep === 3 && <Step3KFS />}
      {state.currentStep === 4 && <Step4Disbursal />}
      {state.currentStep === 5 && <Step5Repayment />}
    </div>
  );
}
