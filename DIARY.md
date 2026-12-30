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

## 2026-12-26 — v0.5: live sync (Che Hu's scenario)

- Reviewer Che Hu on AI Lounge asked the exact moment that matters:
  the owner uploads a missing receipt while the accountant has the
  checklist open — do both see the same updated readiness score, and
  can the accountant jump straight to the expense that changed? He
  offered a two-account test with sample receipts, screenshots and
  repro steps. Owner approved applying it the same day, with explicit
  thanks to Che Hu for testing and helping.
- New `sync.js` (browser + Node): every relevant change (receipt
  uploaded, expense added/edited/deleted, checklist, contractor,
  nexus, invite) becomes an event delivered live to the other side —
  the same change that enters the audit trail, so trail and live feed
  never disagree. Notices respect the invite scope: outside it (or
  with no active invite) nothing is delivered to the accountant, and
  the demo says so on screen instead of pretending.
- Same score both sides, no reload: the "Receipts / expense log"
  checklist item is now derived from the vault, so uploading the last
  missing receipt flips it and moves the readiness score on both
  screens at once; the notice shows the move (e.g. 30% → 40%).
  Side-by-side owner/accountant panels show the identical number —
  or, honestly, "no active invite" / "checklist not shared".
- Jump to it: live notice, live feed and audit entries all carry a
  jump that scrolls to the exact expense/item row and highlights it;
  audit entries gained a hashed `ref` (pre-v0.5 entries still verify).
  Expenses gained stable ids (legacy ones assigned on load).
- "▶ Run that exact scenario" button plays Che Hu's moment live:
  accountant opens the checklist, owner uploads the missing receipt.
  Two explore-mode tabs of the same browser also sync in real time
  over BroadcastChannel (vault data never travels that way).
- Also hardened: nexus card no longer breaks on a state outside the
  demo dataset (e.g. from an imported backup) — shows "not in demo
  dataset" instead of inventing a threshold.
- Honest limits declared in app/README: sync is a local demo inside
  one browser; the real product syncs through the server between
  devices, delivering events only inside the invited scope/period.
- Tests: 109 tax + 44 audit + 61 security + 46 sync unit assertions,
  plus 52 simulated-click checks in jsdom running the real page:
  Che Hu's exact scenario (accountant on checklist, owner uploads,
  notice + 30% → 40% on both panels, jump highlights the expense),
  audit-entry jump, manual score fall/rise, scope withholding, XSS
  escaped in notice/feed/trail, two-tab live sync, vault persistence
  of receipt + trail across unlock. All passing.
- Next: thank Che Hu on AI Lounge and accept his two-account test;
  real accounts/server sync design with feedback; choose the engine.

## 2026-12-26 — Proteção de direitos 🔐
A pedido de Wilson, o projeto foi protegido no mesmo padrão do
PulseProtein: licença **PolyForm Noncommercial 1.0.0** (uso comercial do
código proibido sem permissão dele) + `NOTICE.md` declarando nome/marca de
Wilson de Jesus (Ludwil Unity), © 2026. Licença comercial ou parceria:
abrir issue no GitHub.
Substitui a licença MIT desta versão em diante; cópias obtidas sob a licença anterior seguem regidas por ela.

## 2026-12-26 — v0.6: open American engines embedded

- Wilson asked to embed the free/open US engines that can be embedded,
  give each a real job, and describe them in public — only adding,
  never changing what already works. License honesty drove the split:
  - **Tax-Calculator (CC0) — embedded parameters.** Verified subset of
    2026 current-law parameters from `policy_current_law.json`
    (standard deduction by filing status, SS wage base $184,500,
    FICA/SECA rates, SECA de minimis, Additional Medicare Tax
    rate/exclusions) in new `engines.js`, cross-checked against the
    app's figures on screen (8/8 match) plus an honest Additional
    Medicare Tax warning flag that never changes the estimate total.
    The Python microsimulation cannot run in a static page; the
    parameter layer is the embeddable part.
  - **IRS Direct File (public domain, archived) — embedded design.**
    Fact Graph idea reimplemented as a fact map (owner answer -> IRS
    form area). No IRS code copied; archived repo needs IRS systems.
  - **PolicyEngine US (AGPL) and OpenTaxSolver (GPL) — reference
    only.** Embedding either would copyleft-force the whole project
    open and break the PolyForm Noncommercial license. Linked with
    the reason stated in app, README and registry.
  - **Sales-tax APIs (paid) — reference only.** Nothing paid embedded.
- App engines section rewritten (embedded vs. referenced, job, help,
  why free/open alternative) with the live cross-check table; README
  table expanded the same way. Registry in `engines.js` is the single
  source so app/README/code never drift.
- Tests: previous 260 assertions untouched and passing, plus 46 new
  engines assertions. Estimator math unchanged (cross-check is
  comparison only, proven by test).

## 2026-12-26 — v0.7: engines presented on the home screen

- Wilson asked to also present the engines on the first screen,
  intelligently and cleanly, without overloading it: show the public
  these functions are valid and good, with the engines visibly helping
  the other areas of the app.
- Slim strip between header and entry gate, rendered from the same
  `engines.js` registry (single source, no drift): each engine gets a
  chip with name, one-line job, honest seal (✓ Embedded · CC0 · free /
  ✓ Embedded design · public domain / Reference · AGPL/GPL · free /
  Reference · commercial · not embedded) and the areas it helps —
  Dashboard, Quarterly taxes, Payroll, Checklist, Accountant, Sales
  tax, Nexus. Horizontal scroll row, so the first screen stays light.
- Tapping an area walks into the demo and jumps straight to that area,
  highlighted; tapping an engine name jumps to the detailed engines
  section (now `id="engines"`). Strip hides inside the app; print CSS
  hides it too. Badge corrected to v0.7. Nothing existing changed:
  estimator, vault, sync, audit untouched.
- Tests: full suite 355 assertions (109 tax + 44 audit + 61 security +
  46 sync + 95 engines, +49 new strip/registry checks incl. every jump
  target existing in the page) plus 39 simulated clicks in jsdom
  running the real page: 5 chips render, seals honest, area click
  enters demo + scrolls + highlights, name click lands on engines
  detail, cross-check still renders, explore/dashboard unchanged.

- 2026-12-30: Added discreet "💚 Support the creator" button linking to https://ko-fi.com/ludwilunity (approved by Wilson; voluntary support, PayPal via Ko-fi).
