import { lazy, Suspense, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { LendProvider, useLend } from './context/LendContext';
import { TopNav } from './components/TopNav';
import { GroDrawer } from './components/GroDrawer';
import { BorrowerFlow } from './components/borrower/BorrowerFlow';
import { LSP_NAME, RE_ENTITY_NAME } from './types/lend';

const InspectorDashboard = lazy(() =>
  import('./components/inspector/InspectorDashboard').then((m) => ({
    default: m.InspectorDashboard,
  })),
);

function AppShell() {
  const { state } = useLend();
  const [groOpen, setGroOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-[#060706] text-[#F7F8F5]">
      <TopNav onOpenGro={() => setGroOpen(true)} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {state.mode === 'borrower' ? (
          <BorrowerFlow />
        ) : (
          <Suspense
            fallback={
              <div className="flex h-64 items-center justify-center rounded-2xl border border-[#262D24] bg-[#111411] text-sm text-[#9CA698]">
                Loading Risk &amp; PM Inspector analytics…
              </div>
            }
          >
            <InspectorDashboard />
          </Suspense>
        )}
      </main>

      <footer className="no-print mt-8 border-t border-[#262D24]/70 bg-[#060706]/90">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-[11px] text-[#9CA698] sm:px-6">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#00E599]" />
            <span>
              <strong>CTRL Lend</strong> Prototype · {LSP_NAME} (LSP) for {RE_ENTITY_NAME}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setGroOpen(true)}
              className="font-semibold text-[#FF9F1C] hover:underline"
            >
              Grievance Redressal (GRO)
            </button>
            <span>
              Persisted in{' '}
              <code className="rounded bg-[#111411] px-1.5 py-0.5 font-mono text-[#CCFF00]">
                ctrl_lend_v1_state
              </code>
            </span>
          </div>
        </div>
      </footer>

      <GroDrawer open={groOpen} onClose={() => setGroOpen(false)} />
    </div>
  );
}

export function App() {
  return (
    <LendProvider>
      <AppShell />
    </LendProvider>
  );
}

export default App;
