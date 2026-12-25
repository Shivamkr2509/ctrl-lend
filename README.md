# CTRL Lend — RBI DLG–Compliant Digital Lending Prototype

**CTRL Lend** is an end-to-end personal loan origination, underwriting, unit-economics, and compliance simulator tailored for India's **Reserve Bank of India (RBI) Digital Lending Guidelines**.

Built with **React 19 · TypeScript · Vite · Tailwind CSS v4 · Recharts · Lucide React · Vitest**.  
Product specification & compliance architecture: [PRD.md](./PRD.md)

---

## Architecture — Direct Bank-to-Borrower Rail

```mermaid
flowchart LR
  B["Borrower"] -->|"1. Explicit Unbundled Consent"| LSP["CTRL Lend (LSP)"]
  LSP -->|"2. AA Cashflow & Bureau Pull"| UW["Underwriting & FOIR Engine"]
  UW -->|"3. KFS (EN/हिन्दी + PDF) & e-Sign OTP"| RE["Regulated Entity (NBFC)"]
  RE -->|"4. Direct Disbursal (Zero Pool A/C)"| BANK["Borrower Bank A/C (••4821)"]
  LSP -.->|"SHA-256 Hash-Chained Events"| LOG["Tamper-Evident Audit Log"]
```

---

## Highlights

### Mode 1: Borrower Flow (5-Step Journey)
1. **Loan Configurator & Consent Hard Gate** — `₹10,000`–`₹5,00,000` slider, `3–24m` tenures, 3 borrower presets + custom editable inputs with zero-income / over-leverage validation, and 3 unbundled RBI consent checkboxes.
2. **Real-Time Underwriting, AA Cashflow & Sensitivity Matrix** — Live reducing-balance EMI & FOIR gauge, `APPROVE` / `MANUAL_REVIEW` / `REJECT` decisions, plain-English adverse action reasons, suggested lower loan amount, simulated **Sahamati Account Aggregator (AA)** cashflow pull (unlocking starter credit lines for thin-file applicants), and clickable **Amount × Tenure Heatmap**.
3. **RBI Annex A Key Fact Statement (KFS)** — Discloses Principal, Nominal Rate, Processing Fee (`2%`, min `₹499`) + `18%` GST, Net Disbursed, **Newton-Raphson True APR**, late fee (`₹500` after 5+ DPD), and cooling-off period. Includes **English / हिन्दी toggle**, **Print / Save PDF**, and keyboard-accessible **6-digit e-Sign OTP** modal.
4. **Direct Bank Disbursal & Cooling-Off Exit** — Animated RE → Borrower Bank rail (*zero intermediate pool account*), live cooling-off day stepper, and zero-penalty cooling-off settlement calculator.
5. **Repayment, Amortization & Part-Prepayment Simulator** — Full reducing-balance table, **Pay EMI #N**, **Simulate Late (5+ DPD)**, **Foreclose Early**, and a live **Part-Prepayment "What-If" Simulator** showing interest saved and months shaved off.

### Mode 2: Risk & PM Inspector *(Lazy-Loaded)*
- **Live Policy Levers** with exact `₹` deltas vs. baseline defaults (`maxFoirApprove`, `maxFoirReview`, `minScoreApprove`, `minScoreReview`, tier rates, processing fee %, cooling-off days).
- **500-Borrower Synthetic Portfolio Backtester** comparing live vs. baseline approval rate, expected revenue, ECL loss, net margin, segment mix, and rejection reasons.
- **RBI FLDG 5% Cap Waterfall** visualizing loss absorption between LSP (capped at `5%`) and Regulated Entity on a `₹1 Cr` reference book.
- **Unit Economics & Stress Tests** (*Base Portfolio*, *Default Shock +3% ECL*, *Cost of Funds Spike +2% CoF*) with Recharts Principal/Interest and Unit Economics Bridge charts.
- **SHA-256 Hash-Chained Audit Log** — Every event links via `prevHash → hash` with live **Verify Chain**, **Simulate Tamper**, category filters (`consent`, `underwriting`, `kfs`, `disbursal`, `repayment`, `policy`, `grievance`), search, JSON export, and confirmation-guarded clear.

### Global UX & Compliance
- **Live 4-Theme Palette Switcher** (*Acid Volt*, *Royal Indigo*, *Warm Copper*, *Swiss Light*)
- **Mandatory GRO (Grievance Redressal Officer) Slide-Over Drawer** with ticket submission & SLA display
- **Shareable Scenario URLs** (`Share` button encodes active loan, profile, policy, stress test & theme)
- **Auto-Persistence** to `localStorage` (`ctrl_lend_v1_state`) with confirmation-guarded Reset Demo

---

## Core Financial Formulas (Tested in Vitest)
- **Reducing-Balance EMI:** `EMI = P * r * (1 + r)^n / ((1 + r)^n - 1)`, `r = annualRate / 1200`
- **FOIR:** `(existingEmis + proposedEmi) / netMonthlyIncome`
- **Cooling-Off Settlement:** `Principal + Principal * (annualRate / 100) * (daysElapsed / 365)` (zero penalty)
- **True APR (IRR):** Newton-Raphson solver (with bisection fallback) on `+netDisbursed` at `t=0`, `−EMI` for `t=1..n`
- **FLDG Waterfall:** `effectiveFldg = min(requestedFldg, 5%)`, `lspLoss = min(grossLoss, book * effectiveFldg)`

---

## Commands

```powershell
npm install
npm run dev        # Start Vite dev server
npm run test:run   # Run Vitest unit test suite
npm run lint       # Run ESLint
npm run build      # Type-check (tsc -b) + production bundle
```
