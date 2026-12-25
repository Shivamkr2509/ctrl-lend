# Product Requirements Document (PRD) — CTRL Lend

**Document Status:** v1.0 (Prototype Complete & Verified)  
**Product:** CTRL Lend — RBI DLG–Compliant Digital Personal Loan Origination, Underwriting & Compliance Platform  
**Market:** India (Retail Digital Lending — Unsecured Personal Loans, `₹10,000`–`₹5,00,000`)  
**Regulatory Anchor:** Reserve Bank of India (RBI) Digital Lending Guidelines (2022) & FLDG Directions (2023)

---

## 1. Executive Summary & Problem Statement

Digital lending apps in India frequently suffer from three systemic trust and compliance failures:
1. **Opaque pricing & hidden fees:** Borrowers see a headline nominal interest rate without understanding how upfront processing fees + GST inflate their effective **Annual Percentage Rate (APR)**.
2. **Non-compliant money flow & consent:** Dark-pattern bundled consents and Lending Service Provider (LSP) pool/nodal accounts obscure fund flows and violate RBI direct-disbursal mandates.
3. **Disconnected Risk/PM visibility:** Product managers and credit risk teams lack real-time tooling to test how policy cutoffs (`FOIR`, bureau score, tier pricing, `FLDG` caps) simultaneously impact borrower approval rates, unit economics, and regulatory risk.

**CTRL Lend** solves this with a dual-mode web application combining:
- A transparent, 5-step **Borrower Flow** built around RBI Digital Lending Guidelines.
- A live **Risk & PM Inspector** featuring policy tuning with exact `₹` deltas, a 500-borrower synthetic portfolio backtester, FLDG 5% cap loss-waterfall modeling, unit economics stress testing, and a SHA-256 hash-chained audit log.

---

## 2. Goals & Non-Goals

### Goals
- **G1 — Borrower Comprehension:** Disclose exact True APR, upfront deductions, penalties, and cooling-off rights in both English and Hindi (`हिन्दी`), with printable RBI Annex A PDF support.
- **G2 — Regulatory Integrity by Design:** Enforce unbundled consent hard gates, direct RE → Borrower disbursal rails (zero intermediate pool account), `5.0%` statutory FLDG cap enforcement, and a dedicated Grievance Redressal Officer (GRO) escalation desk.
- **G3 — Real-Time Risk & PM Feedback Loop:** Re-evaluate borrower decisions, 500-borrower portfolio KPIs, and unit economics instantaneously on every policy change.
- **G4 — Verifiable Auditability:** Maintain an append-only, cryptographically hash-chained audit log (`SHA-256`) capable of proving record integrity and detecting payload tampering.
- **G5 — Mathematical Accuracy:** Guarantee exact reducing-balance EMI, FOIR, cooling-off settlement, FLDG waterfall, prepayment savings, and IRR-based True APR calculations backed by automated unit tests.

### Non-Goals (v1 Prototype Scope)
- Real bureau (CIBIL/Experian), Account Aggregator (Sahamati live API), Aadhaar e-Sign, or IMPS/NEFT bank integrations (all simulated cleanly client-side).
- Multi-user authentication, RBAC, or server-side WORM database persistence (local `localStorage` + client-side SHA-256 chain demonstrate the production contract).
- Secured loans (gold/LAP/auto) or revolving credit lines/BNPL.

---

## 3. Target Personas

| Persona | Primary Job-to-be-Done | Key Mode |
| --- | --- | --- |
| **Salaried / Prime Borrower** | Configure a personal loan quickly, see true cost with zero hidden fees, e-sign, and receive instant bank credit. | Borrower Flow (Steps 1–5) |
| **Near-Prime / Thin-File Borrower** | Understand *why* an application was flagged/rejected and qualify via tenure tuning, lower amount, or AA cashflow data. | Borrower Flow (Steps 1–3) |
| **Credit Risk Manager** | Tune FOIR/score cutoffs, monitor 500-borrower portfolio approval vs. ECL loss, and stress-test macro shocks & FLDG caps. | Risk & PM Inspector |
| **Product Manager / Compliance Lead** | Inspect unit economics per `₹1,00,000` disbursed, verify KFS disclosures & GRO SLAs, audit SHA-256 event logs, and share scenarios via URL. | Risk & PM Inspector + GRO Drawer |

---

## 4. Architecture & Data Flow

```mermaid
flowchart LR
  B["Borrower"] -->|"1. Explicit Consent Gate"| LSP["CTRL Lend (LSP)"]
  LSP -->|"2. Bureau + AA Cashflow Pull"| UW["FOIR & Underwriting Engine"]
  UW -->|"3. KFS (EN/HI + PDF) + e-Sign OTP"| RE["Regulated Entity (NBFC)"]
  RE -->|"4. Direct Disbursal (No Pool A/C)"| BANK["Borrower Bank A/C (••4821)"]
  LSP -->|"Policy / Stress / Backtest"| INSP["Risk & PM Inspector (Lazy-Loaded)"]
  LSP -.->|"SHA-256 prevHash -> hash"| AUDIT["Tamper-Evident Audit Log"]
  B -->|"Escalate Issue (48h/30d SLA)"| GRO["GRO Nodal Officer Desk"]
```

---

## 5. Functional Requirements

### 5.1 Mode 1 — Borrower Flow

| Step | Requirement | Acceptance Criteria | Audit Event(s) |
| --- | --- | --- | --- |
| **1. Configure & Consent** | Loan slider (`₹10k`–`₹5L`, step `₹5k`), tenures (`3, 6, 9, 12, 18, 24m`), 3 borrower presets (*Salaried Prime*, *Near-Prime*, *High-Risk / Thin-File*) + custom inputs, 3 unbundled hard-gate consent checkboxes. | Blocks progression if any consent is unchecked, `income ≤ 0`, or `existingEmis ≥ income`. Inline validation displayed clearly. | `CONSENT_GRANTED`, `UNDERWRITING_DECISION` |
| **2. Underwriting, AA & Heatmap** | Live reducing-balance EMI & FOIR gauge (`APPROVE` / `MANUAL_REVIEW` / `REJECT`). Officer review request for manual band. Plain-English adverse action + suggested lower qualifying amount. Simulated Sahamati AA cashflow pull (unlocks `₹25k`–`₹50k` starter line for viable thin-file profiles). Interactive `Amount × Tenure` sensitivity heatmap. | Clicking any heatmap cell updates loan amount & tenure immediately. Thin-file profiles with adequate surplus can proceed via AA-backed starter offer. | `OFFICER_REVIEW_REQUESTED`, `AA_DATA_PULLED` |
| **3. KFS & e-Sign OTP** | Expandable RBI Annex A KFS table showing Principal, Nominal Rate, Processing Fee (`2%`, min `₹499`), `18%` GST, Net Disbursed, True APR, EMI, Total Payable, `₹500` late fee (5+ DPD), and Cooling-Off days. `EN / हिन्दी` toggle, **Print / Save PDF** (`@media print` A4 sheet), acknowledgment checkbox, and 6-digit e-Sign OTP modal. | Full keyboard support in OTP modal (`0–9`, `Backspace`, arrows, paste, `Enter`, `Escape`). Prints cleanly without app chrome. | `KFS_ACKNOWLEDGED` |
| **4. Direct Disbursal & Cooling-Off** | Animated Regulated Entity → Borrower Bank (`••4821`) rail explicitly stating zero intermediate/pool account. Live cooling-off countdown with elapsed-day simulator and **Exercise Cooling-Off Exit** modal. | Settlement computes exact `principal + proportionate interest` with `₹0` penalty and transitions schedule rows to `waived`. | `LOAN_DISBURSED`, `COOLING_OFF_EXITED` |
| **5. Repayment & Prepayment** | Full reducing-balance amortization table, **Pay EMI #N**, **Simulate Late (5+ DPD)** (`+₹500` non-compounding penal charge), **Foreclose Early** (principal + 15d accrued interest), and **Part-Prepayment "What-If" Simulator**. | Principal components sum to sanctioned principal; final closing balance equals `₹0`. Prepayment slider displays live interest saved and months shaved off. | `EMI_PAID`, `DPD_SIMULATED`, `LOAN_FORECLOSED` |

### 5.2 Mode 2 — Risk & PM Inspector *(Code-Split / Lazy-Loaded)*
- **FR-I1 Policy Levers:** Live sliders for `maxFoirApprove` (`50%`), `maxFoirReview` (`60%`), `minScoreApprove` (`700`), `minScoreReview` (`640`), tier `baseInterestRate` (`prime`, `near_prime`, `ntc`), `processingFeePct` (`2.0%`), and `coolingOffDays` (`3`). Must show exact `₹` deltas vs. baseline defaults and logically clamp `approve ≤ review` FOIR and `review ≤ approve` score. Logs `POLICY_UPDATED`.
- **FR-I2 Synthetic Portfolio Backtester:** Deterministic Mulberry32 cohort (`n = 500` Indian borrowers across *Salaried Prime*, *Near-Prime*, *Gig / Self-Employed*, *Thin-File / NTC*). Live comparison against baseline defaults for Auto-Approval Rate, Manual Review Count, Est. Disbursed Book, Expected Loss (ECL), Net Portfolio Margin, Segment Mix stacked bar chart, and Rejection Reason Breakdown chart.
- **FR-I3 FLDG 5% Cap Waterfall:** Interactive slider (`0%`–`8%`) on a `₹1.00 Cr` reference cohort displaying compliance status, LSP first-loss absorption (capped at `5.0%`), and Regulated Entity residual loss under the active stress scenario.
- **FR-I4 Unit Economics & Stress Tests:** Per-loan and per-`₹1,00,000` disbursed contribution table (`Interest Yield + Processing Fee ex-GST − CoF − ECL − Origination`), 3 one-click stress scenarios (*Base Portfolio*, *Default Shock +3% ECL*, *Cost of Funds Spike +2% CoF*), and 2 Recharts bar charts (*Principal vs. Interest Breakdown*, *Unit Economics Bridge*).
- **FR-I5 Immutable SHA-256 Audit Log:** Pure TS synchronous SHA-256 hash chaining (`prevHash → hash` from `GENESIS_HASH`). Includes **Verify Chain**, **Simulate Tamper**, category filter pills (`consent`, `underwriting`, `kfs`, `disbursal`, `repayment`, `policy`, `grievance`), search box, expandable JSON payload drawers, **Export JSON**, and confirmation-guarded **Clear Log**.

### 5.3 Global Trust, Accessibility & Utilities
- **FR-G1 GRO Nodal Officer Drawer:** Contact details, `48h` acknowledgment / `30d` resolution SLAs, RBI CMS portal link, ticket submission form (`GRIEVANCE_RAISED`), and ticket history.
- **FR-G2 Live 4-Theme Switcher:** Instant palette switching across *Acid Volt*, *Royal Indigo*, *Warm Copper*, and *Swiss Light* via `[data-theme]` CSS custom properties.
- **FR-G3 Shareable Scenario URLs:** Encodes loan amount, tenure, borrower profile, active mode, stress scenario, policy overrides, and theme into URL query parameters; auto-hydrates on page load.
- **FR-G4 Persistence & Guarded Reset:** Auto-saves to `localStorage` (`ctrl_lend_v1_state`) with schema sanitization and confirmation-guarded **Reset Demo**.

---

## 6. Core Mathematical Specifications

| Formula | Expression | Notes |
| --- | --- | --- |
| **Reducing-Balance EMI** | `EMI = P · r · (1 + r)^n / ((1 + r)^n − 1)` | `r = annualRatePct / 1200`; falls back to `P / n` when `r = 0`. |
| **Inverse Max Principal** | `P_max = EMI_max · ((1 + r)^n − 1) / (r · (1 + r)^n)` | Floors qualifying loan suggestions to `₹5,000` increments. |
| **FOIR** | `FOIR = (existingEmis + proposedEmi) / netMonthlyIncome` | Returns `Infinity` when `income ≤ 0` (handled inline). |
| **Cooling-Off Settlement** | `P + P · (annualRatePct / 100) · (daysElapsed / 365)` | Zero foreclosure penalty. |
| **True APR (Annualized IRR)** | Solve `netDisbursed − Σ EMI / (1 + r_m)^t = 0` for `t = 1..n`, then `APR = r_m × 12 × 100` | Newton-Raphson solver with bisection fallback (`tol = 1e-10`). |
| **FLDG Waterfall** | `eff = min(req, 5%)`; `LSP = min(grossLoss, book · eff)`; `RE = grossLoss − LSP` | Enforces RBI 5.0% statutory cap. |
| **Unit Margin** | `(Interest Yield + Proc. Fee ex-GST) − (CoF + ECL + Origination)` | CoF computed over reducing-balance average principal. |

---

## 7. Non-Functional Requirements & Verification

| Category | Target | Current Status |
| --- | --- | --- |
| **Type Safety** | Zero TypeScript strict-mode errors (`tsc -b`) | Passed (`0` errors) |
| **Lint Hygiene** | Zero ESLint errors or warnings | Passed (`0` errors, `0` warnings) |
| **Unit Test Coverage** | Pure math, SHA-256 chain, backtester, FLDG, AA, prepayment | **30 / 30 tests passing** (Vitest) |
| **Bundle Performance** | Lazy-load analytics inspector; zero >500 kB chunk warnings | Initial JS: `352.69 kB` (`103.00 kB` gzip) · Inspector chunk: `477.49 kB` (`132.42 kB` gzip) |
| **Accessibility** | Keyboard-operable modals, OTP boxes (`0–9`, `Backspace`, arrows, `Enter`, `Esc`), drawer `Esc`, semantic ARIA dialog attributes | Implemented |
| **Print Fidelity** | Clean A4 white KFS Annex A sheet via `@media print` | Implemented |
| **Offline Resilience** | Full client-side execution & `localStorage` persistence with safe try/catch fallbacks | Implemented |

---

## 8. Key Product & Compliance Metrics (Production Targets)

| Metric | Target Benchmark | How CTRL Lend Measures It |
| --- | --- | --- |
| **KFS Acknowledgment → e-Sign Conversion** | ≥ 82% | Funnel between `KFS_ACKNOWLEDGED` and `LOAN_DISBURSED` |
| **Auto-Approval Rate (Portfolio)** | 35%–50% (credit-cycle dependent) | 500-borrower live backtester |
| **AA Thin-File Conversion Lift** | +8–12% of bureau-rejected applicants | `AA_DATA_PULLED` starter-line unlocks |
| **Cooling-Off Exit Rate** | < 3% of disbursals | `COOLING_OFF_EXITED / LOAN_DISBURSED` |
| **Expected Net Contribution Margin** | ≥ +2.5% per `₹1,00,000` disbursed (Base) | Unit Economics Engine |
| **GRO Acknowledgment SLA Compliance** | 100% within `48h` | `GRIEVANCE_RAISED` ticket timestamps |
| **Audit Chain Verification Pass Rate** | 100.0% | `verifyAuditChain()` |

---

## 9. V2 Production Roadmap

1. **Live India Stack Integrations:** Replace simulators with sandbox/production APIs for Sahamati AA, CIBIL/Experian bureau, DigiLocker/CKYC, NSDL/Protean Aadhaar e-Sign, and eNACH / UPI Autopay mandates.
2. **Server-Side WORM Ledger:** Move SHA-256 event log to append-only Postgres/DynamoDB with KMS-signed checkpoints and external tamper alerts.
3. **E2E Automation:** Add Playwright end-to-end tests covering Consent → Underwriting → AA Pull → KFS Hindi/Print → OTP → Disbursal → Cooling-Off Exit → Policy Re-evaluation.
4. **Additional Regional Languages:** Expand KFS & consent disclosures beyond English/Hindi to Tamil, Telugu, Marathi, Kannada, and Bengali.
5. **Credit Officer Queue Console:** Build a dedicated reviewer inbox for `OFFICER_REVIEW_REQUESTED` applications with document verification checklist and approve/counter-offer controls.

---

## 10. Open Decisions for Stakeholders

1. **Cooling-Off Fee Refund Policy:** Should the upfront processing fee (`2%`) be fully refunded, retained proportionally, or capped during a cooling-off exit under partner NBFC legal interpretation?
2. **Manual Review Conversion Assumption:** The 500-borrower backtester currently assumes `35%` conversion on `MANUAL_REVIEW` applications — should this be exposed as a configurable slider for Risk teams?
3. **AA Starter Line Pricing:** Should AA-unlocked starter credit lines (`₹25k`–`₹50k`) carry a separate risk-based interest rate tier above `ntc` or cap APR to stay borrower-friendly?
4. **Multi-Lender Co-Lending Split:** Should v2 support `80:20` bank-NBFC co-lending balance sheet splits alongside the `5%` FLDG waterfall?
