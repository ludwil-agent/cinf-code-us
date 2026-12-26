# CINF CODE US 🇺🇸

**The owner and the accountant in the same app.**

CINF CODE US is an open-source prototype that reimagines a simple idea for the
United States: a small business owner runs their numbers all year in one
workspace, and their CPA, bookkeeper, Enrolled Agent or tax preparer joins
**only by the owner's invite** — seeing exactly what the owner chooses to
share, revocable at any time.

👉 **Try the demo:** https://ludwil-agent.github.io/cinf-code-us/

## What the prototype does today

- **Owner dashboard** — sole proprietor / single-member LLC estimate:
  Schedule C net profit → Schedule SE self-employment tax (15.3% on 92.35% of
  profit, 2026 Social Security wage base $184,500) → Form 1040 federal income
  tax with the official **2026 brackets and standard deduction**
  (IRS Rev. Proc. 2025-32: $16,100 single / $32,200 married filing jointly /
  $24,150 head of household).
- **Quarterly estimated-tax plan** — four Form 1040-ES payments with the real
  2026 due dates (Apr 15, Jun 15, Sep 15, 2026 and Jan 15, 2027) and the
  safe-harbor rule explained.
- **Sales tax by state** — 2026 state base rates (Tax Foundation) for major
  states, with average combined state+local rates where published, and an
  honest warning that the exact rate depends on the delivery address.
- **Economic nexus tracker** — since *South Dakota v. Wayfair* (2018), selling
  past a state's threshold ($100,000 in most states; $500,000 in CA/TX/NY)
  creates a duty to collect that state's sales tax.
- **Payroll cost** — employer share of FICA (6.2% + 1.45%).
- **Accountant invite area** — owner-generated invite link with role and
  sharing choices (demo, generated locally in the browser).

## Honest limits

This is an **educational estimator, not a filing product**. It does not file
returns, does not replace a CPA, and currently ignores tax credits, the QBI
deduction, state income tax, Additional Medicare Tax, depreciation and
inventory. If a rate is not in our dataset, the demo shows nothing rather
than inventing one.

## American engines we want to build on

We reference these projects; we do not copy code without a compatible license:

| Engine | License | What it gives us | Caveat |
|---|---|---|---|
| [IRS Direct File](https://github.com/IRS-Public/direct-file) | Public domain (archived) | The IRS's own free filing software; interview design + Fact Graph | Frozen at tax year 2024; not runnable off the shelf |
| [PSLmodels Tax-Calculator](https://github.com/PSLmodels/Tax-Calculator) | CC0 / public domain | Federal income & payroll tax law as parameters, 2013–2035 | Microsimulation model, needs an adapter |
| [PolicyEngine US](https://github.com/PolicyEngine/policyengine-us) | AGPL-3.0 | Federal + state tax-benefit rules engine and API | AGPL: network use requires sharing source |
| [OpenTaxSolver](https://sourceforge.net/projects/opentaxsolver/) | GPL-2.0 | Form 1040, Schedules A–D/SE, several states, PDF fill | Print-and-mail; no e-file |
| TaxJar / Avalara / Stripe Tax | Commercial | Rooftop-accurate sales-tax rates, filing | Paid: from $39/mo, $69/state/mo, $0.50/transaction |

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

Static site, no build step: open `index.html` or serve the folder.
Tax logic lives in `tax.js` (browser + Node). Tests:

```bash
node tests/tax.test.js   # 39 assertions, incl. published SE-tax example
```

## Sources

- IRS Rev. Proc. 2025-32 — 2026 brackets and standard deduction.
- IRS Schedule SE / Form 1040-ES — self-employment tax and quarterly dates.
- Tax Foundation, *State and Local Sales Tax Rates, 2026*.
- SBA Office of Advocacy, *2025 Small Business Profile*.
- NASBA / BLS — CPA and accountant counts.

## License

MIT — see [LICENSE](LICENSE). Referenced engines keep their own licenses.
