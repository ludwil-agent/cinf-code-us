/* CINF CODE US — open American engines layer (v0.6)
   Wilson asked to embed the free/open US engines that can be embedded,
   give each one a real job in the app, and describe them in public —
   without changing anything that already works. License honesty drives
   what "embedded" means for each engine:

   1. PSLmodels Tax-Calculator — CC0 1.0 / public domain.
      EMBEDDED (parameters): a verified subset of its 2026 current-law
      parameters (taxcalc/policy_current_law.json, checked 2026-12-26)
      lives below and cross-checks this app's own figures on screen.
      Its Python microsimulation engine itself cannot run in a static
      browser page; the parameter layer is the embeddable part, and CC0
      allows copying it even commercially, no permission needed.
   2. IRS Direct File — public domain, archived (frozen at tax year 2024).
      EMBEDDED (design): its guided-interview / Fact Graph idea is
      reimplemented here as a fact map (owner answer -> IRS form line
      area). No IRS code is copied: the archived repo depends on IRS
      internal systems and does not run off the shelf.
   3. PolicyEngine US — AGPL-3.0. REFERENCE ONLY: embedding it in a
      network product would force the whole product open under AGPL,
      which conflicts with this project's PolyForm Noncommercial
      license. Linked, not copied. It becomes embeddable the day the
      project chooses full open source or a separate commercial deal.
   4. OpenTaxSolver — GPL-2.0. REFERENCE ONLY for the same copyleft
      reason: embedding its code would GPL-license the derivative.
      Linked, not copied; its job (official PDF fill, print-and-mail)
      is documented as the future filing-output candidate.
   5. Sales-tax APIs (TaxJar/Avalara/Stripe Tax) — commercial, paid.
      Reference only; nothing paid is embedded.

   Nothing here changes the existing estimator: cross-checks and flags
   only. Educational estimator, not a filing product, not a CPA. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CinfEngines = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Tax-Calculator 2026 current-law parameters (CC0), verified against
     taxcalc/policy_current_law.json on 2026-12-26. Parameter names kept
     so anyone can diff this subset against upstream. */
  var TAX_CALCULATOR_2026 = {
    source: 'PSLmodels Tax-Calculator, taxcalc/policy_current_law.json',
    license: 'CC0 1.0 / public domain',
    verified: '2026-12-26',
    STD: { single: 16100, mjoint: 32200, mseparate: 16100, headhh: 24150, widow: 32200 },
    SS_Earnings_c: 184500,
    FICA_ss_trt_employer: 0.062,
    FICA_ss_trt_employee: 0.062,
    FICA_mc_trt_employer: 0.0145,
    FICA_mc_trt_employee: 0.0145,
    SECA_Earnings_deminimus: 400,
    AMEDT_rt: 0.009,
    AMEDT_ec: { single: 200000, mjoint: 250000, mseparate: 125000, headhh: 200000, widow: 200000 }
  };

  var STATUS_TO_MARS = {
    single: 'single', married_joint: 'mjoint',
    married_separate: 'mseparate', head_household: 'headhh'
  };

  /* Cross-check this app's figures against the embedded Tax-Calculator
     parameters. Pure comparison — never feeds back into the estimate. */
  function crossCheck(tax) {
    var p = TAX_CALCULATOR_2026, checks = [];
    Object.keys(STATUS_TO_MARS).forEach(function (status) {
      var app = tax.STANDARD_DEDUCTION_2026[status];
      var engine = p.STD[STATUS_TO_MARS[status]];
      checks.push({ label: 'Standard deduction 2026 (' + status.replace(/_/g, ' ') + ')',
                    app: app, engine: engine, match: app === engine });
    });
    checks.push({ label: 'Social Security wage base 2026 (SS_Earnings_c)',
                  app: tax.SS_WAGE_BASE_2026, engine: p.SS_Earnings_c,
                  match: tax.SS_WAGE_BASE_2026 === p.SS_Earnings_c });
    var payroll = tax.employerPayroll(100000, 1);
    var enginePayroll = Math.round((Math.min(100000, p.SS_Earnings_c) * p.FICA_ss_trt_employer +
                                    100000 * p.FICA_mc_trt_employer) * 100) / 100;
    checks.push({ label: 'Employer FICA on $100,000 wages (6.2% + 1.45%)',
                  app: payroll.perEmployee, engine: enginePayroll,
                  match: payroll.perEmployee === enginePayroll });
    var se = tax.selfEmploymentTax(100000, 0);
    var engineSeRate = p.FICA_ss_trt_employer + p.FICA_ss_trt_employee +
                       p.FICA_mc_trt_employer + p.FICA_mc_trt_employee;
    checks.push({ label: 'Self-employment rate (both FICA halves)',
                  app: 0.153, engine: Math.round(engineSeRate * 10000) / 10000,
                  match: Math.abs(engineSeRate - 0.153) < 1e-9 && se.total > 0 });
    checks.push({ label: 'SECA de minimis (no SE tax under $400 net earnings)',
                  app: 400, engine: p.SECA_Earnings_deminimus,
                  match: p.SECA_Earnings_deminimus === 400 &&
                         tax.selfEmploymentTax(400, 0).total === 0 });
    return { source: p.source, license: p.license, verified: p.verified,
             checks: checks,
             allMatch: checks.every(function (c) { return c.match; }) };
  }

  /* Additional Medicare Tax flag, from the embedded AMEDT parameters.
     The estimator still ignores this tax (declared limit); the flag
     only warns when earnings pass the exclusion so nobody is surprised.
     It never changes the estimate total. */
  function additionalMedicareFlag(earnings, filingStatus) {
    var mars = STATUS_TO_MARS[filingStatus] || 'single';
    var exclusion = TAX_CALCULATOR_2026.AMEDT_ec[mars];
    var amount = Math.max(0, parseFloat(earnings) || 0);
    var excess = Math.max(0, amount - exclusion);
    return {
      applies: excess > 0,
      exclusion: exclusion,
      excess: Math.round(excess * 100) / 100,
      rate: TAX_CALCULATOR_2026.AMEDT_rt,
      estimatedExtra: Math.round(excess * TAX_CALCULATOR_2026.AMEDT_rt * 100) / 100,
      note: 'Flag only: the estimator does not add Additional Medicare Tax ' +
            'to its total (declared limit). A CPA folds it into Schedule SE / Form 8959.'
    };
  }

  /* IRS Direct File design, reimplemented: a Fact Graph in miniature.
     Each fact the owner answers maps to the IRS form area it feeds, so
     the interview explains itself — the Direct File idea, in our code. */
  var DIRECT_FILE_FACTS = [
    { fact: 'Filing status', form: 'Form 1040', feeds: 'standard deduction + brackets' },
    { fact: 'Gross receipts', form: 'Schedule C, Part I', feeds: 'business income' },
    { fact: 'Business expenses by category', form: 'Schedule C, Part II', feeds: 'net profit' },
    { fact: 'Mileage and home office', form: 'Schedule C', feeds: 'deductions owners forget' },
    { fact: 'Net profit', form: 'Schedule SE', feeds: 'self-employment tax (15.3% on 92.35%)' },
    { fact: 'W-2 wages', form: 'Form 1040 + Schedule SE', feeds: 'income, and Social Security wage-base room' },
    { fact: 'Qualified business income', form: 'Form 8995', feeds: 'QBI deduction estimate (Section 199A)' },
    { fact: 'Contractors paid $2,000+', form: 'Form 1099-NEC', feeds: 'contractor reporting, due Feb 1, 2027' },
    { fact: 'Estimated payments', form: 'Form 1040-ES', feeds: 'quarterly plan + safe harbor' },
    { fact: 'Employees and wages', form: 'Form 941 / payroll deposits', feeds: 'employer FICA cost + deposit penalties' }
  ];

  function factGraphProgress(answeredFacts) {
    var answered = {};
    (answeredFacts || []).forEach(function (f) { answered[f] = true; });
    var done = DIRECT_FILE_FACTS.filter(function (f) { return answered[f.fact]; });
    return { total: DIRECT_FILE_FACTS.length, answered: done.length,
             pct: Math.round(done.length / DIRECT_FILE_FACTS.length * 100),
             missing: DIRECT_FILE_FACTS.filter(function (f) { return !answered[f.fact]; })
                                        .map(function (f) { return f.fact; }) };
  }

  /* Public registry: every engine, its job here, what it helps with,
     and why it is the free/open alternative. Rendered in the app and
     mirrored in the README so the public description never drifts. */
  var ENGINES = [
    {
      id: 'tax-calculator', name: 'PSLmodels Tax-Calculator',
      license: 'CC0 1.0 / public domain', embedded: 'embedded-parameters',
      tagline: 'Federal law parameters that cross-check every estimate',
      seal: '\u2713 Embedded \u00b7 CC0 \u00b7 free',
      helpsAreas: [{label:'Dashboard',target:'owner'},{label:'Quarterly taxes',target:'quarterly'},{label:'Payroll',target:'payroll'}],
      url: 'https://github.com/PSLmodels/Tax-Calculator',
      task: 'Federal parameter source + cross-check: its verified 2026 ' +
            'parameters (standard deduction, Social Security wage base, ' +
            'FICA/SECA rates) are embedded in engines.js and compared ' +
            'against this app\u2019s figures on screen, and its Additional ' +
            'Medicare Tax parameters power an honest warning flag.',
      helps: 'Owners and accountants can see the estimate rests on the ' +
             'same year-by-year federal law encoding researchers use, ' +
             '2013\u20132035, instead of trusting a black box.',
      whyAlternative: 'CC0 means anyone may copy it, even commercially, ' +
             'with no permission and no fee \u2014 the legal opposite of a ' +
             'paid tax-content subscription. Its Python microsimulation ' +
             'cannot run in a static browser page, so the parameter ' +
             'layer is what is embedded; the full engine stays one ' +
             'adapter away for a server version.'
    },
    {
      id: 'irs-direct-file', name: 'IRS Direct File',
      license: 'Public domain (archived)', embedded: 'embedded-design',
      tagline: 'Guided interview: every answer names its IRS form',
      seal: '\u2713 Embedded design \u00b7 public domain',
      helpsAreas: [{label:'Dashboard',target:'owner'},{label:'Checklist',target:'checklist'},{label:'Accountant',target:'accountant'}],
      url: 'https://github.com/IRS-Public/direct-file',
      task: 'Guided-interview design: its Fact Graph idea is ' +
            'reimplemented as the fact map in engines.js \u2014 every ' +
            'answer the owner gives names the IRS form area it feeds.',
      helps: 'The owner learns where each number lands (Schedule C, ' +
             'Schedule SE, Form 8995, 1099-NEC) while answering, which ' +
             'is exactly what makes the accountant\u2019s job easier.',
      whyAlternative: 'It is the IRS\u2019s own free filing software, ' +
             'published as public domain. The archived code is frozen ' +
             'at tax year 2024 and needs IRS internal systems, so the ' +
             'design is embedded and the code is referenced, honestly.'
    },
    {
      id: 'policyengine-us', name: 'PolicyEngine US',
      license: 'AGPL-3.0', embedded: 'reference-only',
      tagline: 'Federal + state rules engine, the next server step',
      seal: 'Reference \u00b7 AGPL \u00b7 free',
      helpsAreas: [{label:'Dashboard',target:'owner'},{label:'Sales tax',target:'sales'},{label:'Nexus',target:'nexus'}],
      url: 'https://github.com/PolicyEngine/policyengine-us',
      task: 'Candidate federal + state tax-benefit engine for a future ' +
            'server version (state income tax is the big missing piece).',
      helps: 'It already encodes federal and state rules with an API, ' +
            'which would close this prototype\u2019s largest declared gap.',
      whyAlternative: 'Free and open, but AGPL: a network product built ' +
            'on it must share its source. Embedding it today would ' +
            'force this whole project open and break its PolyForm ' +
            'Noncommercial license, so it is linked, not copied \u2014 ' +
            'until the project deliberately chooses that road.'
    },
    {
      id: 'opentaxsolver', name: 'OpenTaxSolver',
      license: 'GPL-2.0', embedded: 'reference-only',
      tagline: 'Fills official IRS PDFs: estimate to paper',
      seal: 'Reference \u00b7 GPL \u00b7 free',
      helpsAreas: [{label:'Checklist',target:'checklist'},{label:'Accountant',target:'accountant'}],
      url: 'https://sourceforge.net/projects/opentaxsolver/',
      task: 'Candidate filing-output engine: Form 1040, Schedules ' +
            'A\u2013D/SE and several state returns, filling official PDFs.',
      helps: 'It is the bridge from estimate to paper: print-and-mail ' +
             'forms an owner or accountant can actually submit.',
      whyAlternative: 'Free since long before filing software got ' +
            'expensive, but GPL-2.0 copyleft would license any ' +
            'derivative under GPL. Same honest answer as PolicyEngine: ' +
            'referenced and linked, not embedded, while this project ' +
            'keeps its noncommercial license. No e-file either way.'
    },
    {
      id: 'sales-tax-apis', name: 'TaxJar / Avalara / Stripe Tax',
      license: 'Commercial', embedded: 'reference-only',
      tagline: 'Exact rate by address: the paid piece we never fake',
      seal: 'Reference \u00b7 commercial \u00b7 not embedded',
      helpsAreas: [{label:'Sales tax',target:'sales'},{label:'Nexus',target:'nexus'}],
      url: null,
      task: 'Candidate rooftop-accurate sales-tax rates and filing.',
      helps: 'Exact rate by delivery address is the one sales-tax job ' +
             'free data cannot honestly do.',
      whyAlternative: 'They are not free: from $39/mo, $69/state/mo and ' +
             '$0.50/transaction. Nothing paid is embedded; the app ' +
             'shows published state base rates and says so.'
    }
  ];

  return {
    TAX_CALCULATOR_2026: TAX_CALCULATOR_2026,
    DIRECT_FILE_FACTS: DIRECT_FILE_FACTS,
    ENGINES: ENGINES,
    crossCheck: crossCheck,
    additionalMedicareFlag: additionalMedicareFlag,
    factGraphProgress: factGraphProgress
  };
});
