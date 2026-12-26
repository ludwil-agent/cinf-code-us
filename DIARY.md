# CINF CODE US — Project Diary

## 2026-12-25 — v0.1 prototype published

- Idea: take the "owner + accountant in the same app, accountant only by
  invite" concept and rebuild it for the United States, in English only, in
  the open, so US owners and accountants can see it, study it and help
  design it.
- Research done first: 2026 federal brackets/standard deduction
  (Rev. Proc. 2025-32), self-employment tax and quarterly estimates,
  state sales tax and Wayfair nexus, market size (SBA/NASBA/BLS),
  competitors (QuickBooks, TurboTax, TaxJar/Avalara/Stripe Tax) and open
  American engines (IRS Direct File, Tax-Calculator, PolicyEngine US,
  OpenTaxSolver) with licenses checked.
- Built: owner dashboard, quarterly plan, sales tax by state, nexus
  tracker, employer payroll, accountant invite demo. 39 automated tests.
- Honest limits declared in the app and README: estimator only, no filing,
  no credits/QBI/state income tax yet, demo invite is local-only.
- Next: feedback from CPAs/bookkeepers/owners; choose the real engine;
  pick the first state to support end to end; design accounts, encryption
  and audit trail for the invite system.

## 2026-12-26 — v0.2: ten pains, ten features

- Researched real pains of US small business owners and CPAs/bookkeepers
  (with sources) and connected each one to a feature: expense vault with
  missing-receipt flags and CSV export; mileage log with the two official
  2026 rates (72.5¢ Jan–Jun, 76¢ Jul–Dec) plus tolls/parking; contractor
  1099-NEC tracker for the new $2,000 threshold with W-9 status; deadline
  calendar + safe-harbor calculator (90/100/110%) + late-penalty estimator;
  QBI deduction estimate integrated into the dashboard; simplified
  home-office calculator; multi-state nexus tracker with alerts; accountant
  readiness checklist with score and exportable package; tax-reserve
  planner; payroll deposit-penalty estimator.
- Full review fixes: W-2 wages now coordinate with the SE Social Security
  wage base (no double charge); a Schedule C loss stays visible in AGI;
  safe harbor includes the 110% rule and withholding; negative values and
  fractional employees are rejected/clamped; complete HTML escaping
  everywhere user text is rendered; invite code is now cryptographically
  strong with 7-day expiry and real revocation in the browser; every label
  is linked to its input for accessibility.
- Tests: 109 automated assertions (was 39) plus 31 simulated-click checks
  in a headless browser covering every card, XSS escaping, invite
  create/revoke and exports. All passing.
- Honest limits unchanged and declared: educational estimator, no filing,
  simplified QBI above the threshold, no invented rates, data stays in the
  browser.
- Next: feedback from CPAs/bookkeepers/owners on which pain matters most;
  choose the real engine; first state end to end; accounts/encryption.
