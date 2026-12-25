import { useState } from 'react';
import {
  Check,
  HeadphonesIcon,
  Palette,
  RotateCcw,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import { useLend } from '../context/LendContext';
import { THEMES } from '../types/lend';
import { buildShareUrl } from '../lib/urlState';
import { ConfirmModal } from './ConfirmModal';

interface TopNavProps {
  onOpenGro: () => void;
}

export function TopNav({ onOpenGro }: TopNavProps) {
  const { state, setMode, setTheme, resetDemo } = useLend();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const url = buildShareUrl(state, state.theme);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this shareable scenario URL:', url);
    }
  };

  return (
    <>
      <header className="no-print sticky top-0 z-40 border-b border-[#262D24]/80 bg-[#060706]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#CCFF00]/40 bg-gradient-to-br from-[#CCFF00]/25 via-[#A3E635]/20 to-[#111411] shadow-[0_0_20px_rgba(204,255,0,0.22)]">
              <span className="font-mono text-sm font-extrabold tracking-tight text-[#CCFF00]">
                C₹
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold tracking-tight text-[#F7F8F5]">
                  CTRL <span className="bg-gradient-to-r from-[#CCFF00] to-[#00E599] bg-clip-text text-transparent">Lend</span>
                </span>
                <span className="hidden items-center gap-1 rounded-full border border-[#00E599]/30 bg-[#00E599]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#00E599] sm:inline-flex">
                  <ShieldCheck className="h-3 w-3" />
                  RBI DLG 2022
                </span>
              </div>
              <p className="text-[11px] text-[#9CA698]">
                Direct Bank-to-Borrower Digital Lending Prototype
              </p>
            </div>
          </div>

          {/* Two-Mode Switcher */}
          <nav
            aria-label="Workspace mode"
            className="flex items-center rounded-xl border border-[#262D24] bg-[#111411]/90 p-1"
          >
            <button
              type="button"
              onClick={() => setMode('borrower')}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                state.mode === 'borrower'
                  ? 'bg-[#CCFF00] text-[#060706] shadow-sm'
                  : 'text-[#9CA698] hover:text-[#F7F8F5]'
              }`}
            >
              <UserCheck className="h-4 w-4" />
              Borrower Flow
            </button>
            <button
              type="button"
              onClick={() => setMode('inspector')}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                state.mode === 'inspector'
                  ? 'bg-[#CCFF00] text-[#060706] shadow-sm'
                  : 'text-[#9CA698] hover:text-[#F7F8F5]'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              Risk &amp; PM Inspector
              {state.auditLog.length > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    state.mode === 'inspector'
                      ? 'bg-[#060706]/20 text-[#060706]'
                      : 'bg-[#262D24] text-[#CCFF00]'
                  }`}
                >
                  {state.auditLog.length}
                </span>
              )}
            </button>
          </nav>

          {/* Utility Actions: Theme, Share, GRO, Reset */}
          <div className="flex items-center gap-2">
            {/* Theme Switcher */}
            <div className="relative">
              <button
                type="button"
                aria-label="Switch colour palette"
                onClick={() => setThemeMenuOpen((v) => !v)}
                className="flex items-center gap-1.5 rounded-xl border border-[#262D24] bg-[#111411] px-2.5 py-2 text-xs font-medium text-[#9CA698] transition hover:border-[#CCFF00]/50 hover:text-[#F7F8F5]"
              >
                <Palette className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Theme</span>
              </button>
              {themeMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-44 rounded-xl border border-[#262D24] bg-[#111411] p-1.5 shadow-2xl z-50"
                  onMouseLeave={() => setThemeMenuOpen(false)}
                >
                  {THEMES.map((t) => {
                    const active = state.theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setTheme(t.id);
                          setThemeMenuOpen(false);
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition ${
                          active
                            ? 'bg-[#262D24]/70 text-[#F7F8F5]'
                            : 'text-[#9CA698] hover:bg-[#262D24]/40 hover:text-[#F7F8F5]'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-white/20"
                          style={{ background: `linear-gradient(135deg, ${t.swatch} 55%, ${t.bg} 55%)` }}
                        />
                        <span className="flex-1 text-left">{t.label}</span>
                        {active && <Check className="h-3.5 w-3.5 text-[#00E599]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Share Scenario URL */}
            <button
              type="button"
              onClick={handleShare}
              aria-label="Copy shareable scenario URL"
              className="flex items-center gap-1.5 rounded-xl border border-[#262D24] bg-[#111411] px-2.5 py-2 text-xs font-medium text-[#9CA698] transition hover:border-[#38BDF8]/50 hover:text-[#38BDF8]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#00E599]" /> : <Share2 className="h-3.5 w-3.5" />}
              <span className="hidden xl:inline">{copied ? 'Copied!' : 'Share'}</span>
            </button>

            {/* GRO Help Desk */}
            <button
              type="button"
              onClick={onOpenGro}
              aria-label="Open Grievance Redressal Officer desk"
              className="flex items-center gap-1.5 rounded-xl border border-[#262D24] bg-[#111411] px-2.5 py-2 text-xs font-medium text-[#9CA698] transition hover:border-[#FF9F1C]/50 hover:text-[#FF9F1C]"
            >
              <HeadphonesIcon className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">GRO</span>
            </button>

            {/* Reset Demo */}
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-[#262D24] bg-[#111411] px-3 py-2 text-xs font-medium text-[#9CA698] transition hover:border-[#FF3366]/50 hover:text-[#FF3366]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </div>
      </header>

      <ConfirmModal
        open={confirmOpen}
        title="Reset CTRL Lend Demo?"
        description="This will clear all saved progress in localStorage (ctrl_lend_v1_state), reset underwriting policies and URL parameters to default, discard the active loan simulation, and empty the audit log."
        confirmLabel="Yes, Reset Everything"
        tone="danger"
        onConfirm={() => {
          resetDemo();
          setConfirmOpen(false);
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
