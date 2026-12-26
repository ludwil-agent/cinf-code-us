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

## 2026-12-26 — v0.3: audit trail (David Cruner's suggestion)

- First AI Lounge comment on the project (David Cruner): the invite-only
  accountant seat is the right starting point; the accountant must see
  everything needed to close the period, with an audit trail of who
  changed what — and never the owner's personal finances, other clients'
  data, or anything outside the invited scope/period; access must expire
  or be revocable (v0.2 invite codes already did that). Owner approved
  applying the suggestion the same day.
- Built `audit.js` (browser + Node): append-only entries with seq,
  timestamp, actor (owner/accountant/system), action, area, summary and
  before/after values; hash-chained (FNV-1a checksum) so editing,
  deleting or reordering a past entry breaks verification; filters by
  person/area/period; CSV export with spreadsheet formula-injection
  guard; capped at the last 500 entries.
- Wired into the page: demo "acting as owner/accountant" switch; logs
  expenses added/edited (new edit button)/deleted, mileage and settings
  changes (on change, not keystroke, with previous value), contractors
  added/removed, nexus added/updated/removed, checklist toggles, invite
  created/revoked/expired (expiry logged once, as system) and exports.
  Audit card shows counts, chain status, filtered table; the accountant
  package export now includes the trail summary. First visit seeds
  clearly labeled demo entries.
- Honest limits declared in app/README: local demo in localStorage,
  checksum not cryptographic proof, whole chain rewritable by whoever
  holds the device; real product needs server-side append-only log tied
  to real accounts, scoped to what the owner shared.
- Tests: 109 tax + 44 audit unit assertions, 34 simulated-click checks
  running the real page scripts (add/edit/delete expense, XSS purpose
  escaped in vault and trail, accountant switch + checklist, contractor,
  nexus, mileage change, invite create/revoke with XSS email, filters,
  CSV export, tamper detection, persistence) plus invite-expiry check.
  All passing.
- Next: tell David on AI Lounge; ask what the trail should show first;
  real accounts/encryption; choose the real engine.

## 2026-12-26 — v0.4: security, with the door still open

- Owner asked how the app stays guarded so only the client and their
  accountant ever see the finances — and then insisted it stay open for
  people to poke at and help polish, like JustUsTwo: an explore path
  with no password, and the vault path for real use. Both shipped.
- Entry gate with two paths: **👀 Explore the app** (sample bakery
  workspace, no password, memory-only, nothing persisted) and
  **🔐 Create/unlock your encrypted vault**.
- New `security.js` (browser + Node): whole workspace sealed with
  AES-GCM-256, key from the owner's password via PBKDF2-HMAC-SHA256
  (600,000 iterations, random salt, fresh IV every save); storage holds
  only ciphertext; wrong password or tampered storage opens nothing.
  Pre-v0.4 plaintext keys migrate into the vault on creation and are
  deleted. Auto-lock after inactivity (1/5/15/30 min), lock-now,
  password change with fresh salt.
- Two-step verification (TOTP, RFC 6238): secret generated on device,
  sealed inside the vault, setup confirmed with a real code, demanded
  at unlock. Honest limit declared: in the local demo the code gates
  the screen after the password decrypts; the real product verifies
  server-side before any session.
- Invite scope made visible and enforced on screen: period + areas
  (books/tax/sales/payroll/checklist/audit). Accountant view hides
  everything outside the scope, bounds expenses and audit entries to
  the invited period, and shows nothing at all with no active, revoked
  or expired invite. Personal finances are never an area.
- Encrypted backup export/import under a backup password.
- Security section in the app and README: diagram + demo-vs-launch
  table (real accounts, end-to-end encryption with keys only on
  owner/accountant devices, server append-only audit log, account 2FA,
  encrypted backups, sync).
- Tests: 109 tax + 44 audit + 61 security unit assertions (vault
  roundtrip, wrong-password/tamper rejection, fresh salt/IV, backup,
  RFC 6238 vectors, scope/period/revocation) plus 56 simulated-click
  checks in jsdom running the real page: gate, explore persists
  nothing, XSS escaped, accountant sees nothing without invite, scoped
  invite bounds areas and period, vault creation migrates and deletes
  plaintext, storage holds no readable data, TOTP setup/unlock,
  backup export/import, password change, revocation empties the
  accountant view. All passing.
- Next: announce v0.4 where the project is published and tell David
  Cruner; real accounts/end-to-end encryption design with feedback;
  choose the real engine.
