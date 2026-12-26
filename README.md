# CINF CODE US 🇺🇸

**The owner and the accountant in the same app.**

CINF CODE US is an open-source prototype that reimagines a simple idea for the
United States: a small business owner runs their numbers all year in one
workspace, and their CPA, bookkeeper, Enrolled Agent or tax preparer joins
**only by the owner's invite** — seeing exactly what the owner chooses to
share, revocable at any time.

👉 **Try the demo:** https://ludwil-agent.github.io/cinf-code-us/

Two ways in, because this is built in the open: **👀 Explore the app**
with no password (sample bakery workspace, nothing saved) to test and
help polish it — or **🔐 create your encrypted vault** and use it for
real, guarded by your password and optional two-step verification.

## What the prototype does today

- **Owner dashboard** — sole proprietor / single-member LLC estimate:
  Schedule C net profit → Schedule SE self-employment tax (15.3% on 92.35% of
  profit, 2026 Social Security wage base $184,500, coordinated with W-2 wages)
  → Form 1040 federal income tax with the official **2026 brackets and
  standard deduction** (IRS Rev. Proc. 2025-32: $16,100 single / $32,200
  married filing jointly / $24,150 head of household), including the
  **QBI deduction** estimate (Section 199A: 20%, 2026 thresholds
  $201,750 / $403,500, $400 minimum). A Schedule C loss stays visible.
- **Expense vault** — log expenses by Schedule C category, flag missing
  receipts (only 15.2% of owners deduct everything they are entitled to),
  export CSV for your accountant. The vault feeds the dashboard live.
- **Deductions owners forget** — 2026 mileage with **two official rates**
  (72.5¢/mile Jan–Jun, 76¢ Jul–Dec) plus parking/tolls, and the IRS
  simplified home-office option ($5/sq ft, max 300 sq ft).
- **Quarterly estimated-tax plan + safe harbor** — four Form 1040-ES payments
  with the real 2026 due dates, and the safe-harbor calculator: 90% of this
  year vs. 100%/110% of last year, minus withholding.
- **Deadlines & late penalties** — 2026/2027 calendar plus failure-to-file
  (5%/month) and failure-to-pay (0.5%/month) estimator, combined cap 47.5%.
- **Tax reserve planner** — how much to set aside per week/month so the next
  estimated payment is covered instead of spent from operations.
- **Contractors & Form 1099-NEC** — tracker for the new **$2,000 threshold**
  for 2026 payments (due February 1, 2027), with W-9 status and alerts.
- **Sales tax by state** — 2026 state base rates (Tax Foundation) for major
  states, with average combined state+local rates where published, and an
  honest warning that the exact rate depends on the delivery address.
- **Multi-state economic nexus tracker** — since *South Dakota v. Wayfair*
  (2018), selling past a state's threshold ($100,000 in most states;
  $500,000 in CA/TX/NY) creates a duty to collect that state's sales tax.
  Track every state at once, with approaching/threshold alerts.
- **Payroll cost & deposit penalties** — employer share of FICA
  (6.2% + 1.45%) plus the failure-to-deposit penalty tiers (2%/5%/10%/15%).
- **Accountant readiness checklist** — document checklist with a readiness
  score and an exportable package, because chasing client documents is the
  #1 bottleneck for accounting firms.
- **Accountant invite with scope** — owner-generated invite with role, a
  strong random code, 7-day expiry, revocation, and a visible **scope**:
  the period and the areas (books, tax, sales, payroll, checklist, audit)
  the accountant may see. Outside that scope and period, the accountant
  screen shows nothing; with no active invite it shows nothing at all.
  The owner's personal finances are never in the workspace — there is no
  area for them, by design.
- **Audit trail — who changed what** (v0.3, suggested by a reviewer on
  AI Lounge) — every expense added/edited/deleted, mileage and settings
  change, contractor, nexus state, checklist toggle, invite
  created/revoked/expired and export is recorded with who (owner or
  accountant), when, and before/after values. Visible to both sides,
  filterable by person/area/period, exportable as CSV, and hash-chained
  so editing or deleting a past entry breaks the chain. A demo
  "acting as" switch shows how owner and accountant entries differ, and
  the accountant view of the trail is bounded by the invited period.
- **Encrypted vault + two-step verification** (v0.4) — the whole
  workspace is stored only as **AES-GCM-256 ciphertext**, key derived
  from the owner's password with **PBKDF2-HMAC-SHA256 (600,000
  iterations)**, random salt and a fresh IV on every save. A wrong
  password — or one flipped character in storage — opens nothing.
  Optional **TOTP two-step verification** (authenticator app; secret
  sealed inside the vault) is demanded at unlock. Auto-lock after
  inactivity (1/5/15/30 min), lock-now button, password change, and
  **encrypted backup export/import** under a backup password. Pre-v0.4
  plaintext demo data is migrated into the vault on creation and deleted
  from storage. A **Security** section in the app shows the launch
  architecture with a diagram.
- **Live sync — owner ⇄ accountant** (v0.5, asked by a reviewer on
  AI Lounge: *what happens if the owner uploads a missing receipt while
  the accountant has the checklist open?*) — every relevant change is an
  event: the other side gets a **live notice**, **both sides see the
  same updated readiness score** with no reload (the receipts checklist
  item is derived from the vault, so uploading the last missing receipt
  flips it and moves the score on both screens), and **“Jump to it”**
  lands on the exact expense/item that changed, highlighted. Audit
  entries are clickable to the same row. Notices respect the invite
  scope — outside it, nothing is delivered to the accountant. A
  **“▶ Run that exact scenario”** button plays the reviewer's moment
  live, and two explore-mode tabs of the same browser sync in real
  time over BroadcastChannel.

## Honest limits

This is an **educational estimator, not a filing product**. It does not file
returns, does not replace a CPA, and currently ignores tax credits, capital
gains, state income tax, Additional Medicare Tax, depreciation and
inventory. The QBI estimate is simplified: above the 2026 threshold the
wage/property limits and specified-service exclusion phase in (Form 8995-A)
and are flagged, not modeled. If a rate is not in our dataset, the demo
shows nothing rather than inventing one. Everything you type stays in your
browser — in visit mode in memory only (nothing saved), in the vault as
ciphertext only. Honest security limits: this is still a local demo.
There is no password recovery; anyone with the device *and* the password
owns the data; the TOTP secret lives inside the vault and the code gates
the screen after the password decrypts (the real product verifies the
code server-side before any session). The audit trail is a local demo
too: the hash chain
makes tampering detectable in that browser, but it is a simple checksum,
not cryptographic proof, and anyone with the device could rewrite the whole
chain. The real product needs a server-side, append-only log tied to real
accounts, scoped to exactly what the owner shared — never the owner's
personal finances or other clients' data. Live sync is a local demo
too: it runs inside one browser (two explore-mode tabs sync over
BroadcastChannel; vault data never travels that way). The real product
syncs through the server between the owner's and the accountant's
devices, delivering events only inside the invited scope and period.

## Open American engines — embedded, referenced, and why (v0.6, home strip v0.7)

Free engines, each with a real job in this app. License honesty decides
what "embedded" means: CC0 and public-domain work is embedded; copyleft
(AGPL/GPL) engines are linked, not copied, so this project keeps its
PolyForm Noncommercial license; nothing paid is embedded. The registry
in `engines.js` is the single source for this table and the in-app
section, so the public description never drifts from the code.

Since v0.7 the engines are also presented on the home screen, before
the entry gate: a slim strip with each engine's name, one-line job,
honest seal (embedded vs. reference, license, free) and the app areas
it helps (Dashboard, Quarterly taxes, Payroll, Checklist, Accountant,
Sales tax, Nexus). Tapping an area walks into the demo and jumps
straight to that area, highlighted; tapping an engine name jumps to
the detailed engines section below.

| Engine | License | Status here | Its job in this app | What it helps with | Why it is the free/open alternative |
|---|---|---|---|---|---|
| [PSLmodels Tax-Calculator](https://github.com/PSLmodels/Tax-Calculator) | CC0 1.0 / public domain | **Embedded (parameters)** | Federal parameter source + cross-check: verified 2026 parameters (standard deduction, Social Security wage base, FICA/SECA rates) live in `engines.js` and are compared against this app's figures on screen; its Additional Medicare Tax parameters power an honest warning flag | Owners and accountants see the estimate rests on the same year-by-year federal law encoding researchers use, 2013–2035, instead of a black box | CC0: anyone may copy it, even commercially, no permission, no fee — the legal opposite of a paid tax-content subscription. Its Python microsimulation cannot run in a static browser page, so the parameter layer is the embedded part; the full engine stays one adapter away for a server version |
| [IRS Direct File](https://github.com/IRS-Public/direct-file) | Public domain (archived) | **Embedded (design)** | Guided-interview design: its Fact Graph idea is reimplemented as a fact map — every owner answer names the IRS form area it feeds (Schedule C, Schedule SE, Form 8995, 1099-NEC) | The owner learns where each number lands while answering, which is exactly what makes the accountant's job easier | The IRS's own free filing software, published as public domain. The archived code is frozen at tax year 2024 and needs IRS internal systems, so the design is embedded and the code referenced, honestly. No IRS code is copied |
| [PolicyEngine US](https://github.com/PolicyEngine/policyengine-us) | AGPL-3.0 | Reference only | Candidate federal + state tax-benefit engine for a future server version | It already encodes federal and state rules with an API — closing this prototype's biggest declared gap, state income tax | Free and open, but AGPL: a network product built on it must share its source. Embedding it today would force this whole project open and break its noncommercial license, so it is linked, not copied — until the project deliberately chooses that road |
| [OpenTaxSolver](https://sourceforge.net/projects/opentaxsolver/) | GPL-2.0 | Reference only | Candidate filing-output engine: Form 1040, Schedules A–D/SE, several states, official PDF fill | The bridge from estimate to print-and-mail paper an owner or accountant can actually submit | Free long before filing software got expensive, but GPL-2.0 copyleft would license any derivative under GPL. Referenced and linked, not embedded, while this project keeps its noncommercial license. No e-file either way |
| TaxJar / Avalara / Stripe Tax | Commercial | Reference only | Candidate rooftop-accurate sales-tax rates and filing | Exact rate by delivery address is the one sales-tax job free data cannot honestly do | They are not free: from $39/mo, $69/state/mo, $0.50/transaction. Nothing paid is embedded; the app shows published state base rates and says so |

Embedded parameters were verified against Tax-Calculator's
`taxcalc/policy_current_law.json` on 2026-12-26 (parameter names kept in
`engines.js` so anyone can diff the subset against upstream). The
cross-check is comparison only — it never changes the estimate — and
the Additional Medicare Tax flag warns without adding to the total,
because that tax remains a declared limit of the estimator.

## Security: demo today, launch architecture

Only the owner and the invited accountant should ever see the business
finances. The demo proves the shape at zero cost; the launch keeps the
same promise with real accounts:

```
🏪 Owner device  ⇄  🗄️ Server (ciphertext only)  ⇄  🤝 Accountant device
   password + 2FA      append-only audit log          invite + scope only
   encrypts before     cannot read the books          expires / revocable
   data leaves
```

| Protection | This demo (free, today) | Real launch |
|---|---|---|
| Encryption | AES-GCM vault in your browser; storage holds only ciphertext | End-to-end: keys only on owner/accountant devices; server never sees plaintext |
| Login | Vault password + optional authenticator code (TOTP) | Real accounts, password + server-verified two-step verification |
| Accountant access | Invite code with scope, period, 7-day expiry, revocation | Same, enforced by the server on every request |
| Audit trail | Hash-chained log inside the vault; tampering shows | Server-side append-only log; entries cannot be edited or deleted |
| Backup | Encrypted export/import file under your password | Encrypted backups + recovery designed with owners, never plaintext |
| Sync | Live inside one browser: change events, live notice to the other side, same readiness score on both screens, jump-to-the-change (two explore tabs sync over BroadcastChannel) | Server sync between devices; events delivered only inside the invited scope and period |

## Why this could matter

The SBA counts **36.2 million small businesses** in the US (2025 profile),
82% of them with no employees. There are about **650,000 licensed CPAs**
(NASBA, Aug 2026) and 1.6 million accountants/auditors (BLS). Owners already
pay for pieces of this: QuickBooks Online from $38/month keeps the books,
TurboTax Premium ($139 federal) files a Schedule C, sales-tax automation
starts at $39/month. Nobody owns the simple, open, owner-invites-accountant
workspace. That is the gap we want to explore — in the open.

## Help us design it

We are looking for feedback, testers and collaborators — especially CPAs,
bookkeepers, Enrolled Agents and small business owners:

1. Which engine should power the real calculator?
2. What must the accountant see — and never see?
3. Which state should we support first, end to end?
4. What would make you trust this with real books?

Open an issue, start a discussion, or send a pull request.

## Run it / test it

Static site, no build step: open `index.html` or serve the folder
(WebCrypto needs a secure context: https or localhost). Tax logic lives
in `tax.js`, audit-trail logic in `audit.js`, security (vault, TOTP,
invite scope, encrypted backup) in `security.js`, and the live-sync
engine (change events, scope-aware delivery, jump targets, derived
receipts readiness) in `sync.js` — all browser + Node. Tests:

```bash
node tests/tax.test.js       # 109 assertions, incl. published SE-tax example
node tests/audit.test.js     # 44 assertions: hash chain, filters, CSV guard
node tests/security.test.js  # 61 assertions: vault roundtrip, wrong
                             # password/tamper rejection, RFC 6238 TOTP
                             # vectors, invite scope, encrypted backup
node tests/sync.test.js      # 46 assertions: live events, scope delivery,
                             # jump targets, score delta, audit ref hashing
node tests/engines.test.js   # 95 assertions: embedded CC0 parameters
                             # cross-check the app, Direct File fact map,
                             # license honesty + home-strip fields/areas
```

## Sources

- IRS Rev. Proc. 2025-32 — 2026 brackets and standard deduction.
- IRS Schedule SE / Form 1040-ES — self-employment tax and quarterly dates.
- IRS Notice 2026-10 / Announcement 2026-11 — 2026 mileage rates (72.5¢ / 76¢).
- Section 199A guidance — QBI thresholds and $400 minimum for 2026.
- Form 1099-NEC threshold for 2026 payments: $2,000 (One Big Beautiful Bill Act).
- QuickBooks/Intuit, Avalara, Financial Cents — owner/accountant pain research.
- Tax Foundation, *State and Local Sales Tax Rates, 2026*.
- SBA Office of Advocacy, *2025 Small Business Profile*.
- NASBA / BLS — CPA and accountant counts.

## License & names

Source code: **[PolyForm Noncommercial License 1.0.0](LICENSE)** — free to
study, test, use and share for **noncommercial purposes only**; commercial
use of the code is not permitted under that license.
Referenced engines keep their own licenses.

This license applies to this and future versions; copies obtained under
the previous MIT license remain governed by that license for those
copies.

**CINF CODE US** is a name and creative work of
**Wilson de Jesus (Ludwil Unity)**, © 2026 — see [NOTICE.md](NOTICE.md).
The license grants no right to use those names or branding as your own
product. Want a commercial license or a partnership? Open an issue and let's
talk.
