/* Engines layer tests: embedded CC0 parameters cross-check the app,
   Direct File fact map, license honesty of the registry. */
'use strict';
const assert = require('assert');
const tax = require('../tax.js');
const engines = require('../engines.js');
let n = 0;
function ok(cond, msg) { assert.ok(cond, msg); n++; }
function eq(a, b, msg) { assert.strictEqual(a, b, msg); n++; }

/* Embedded Tax-Calculator parameters (CC0, verified 2026-12-26) */
const p = engines.TAX_CALCULATOR_2026;
eq(p.STD.single, 16100, 'STD single 2026');
eq(p.STD.mjoint, 32200, 'STD married joint 2026');
eq(p.STD.headhh, 24150, 'STD head of household 2026');
eq(p.SS_Earnings_c, 184500, 'SS wage base 2026');
eq(p.FICA_ss_trt_employer + p.FICA_ss_trt_employee, 0.124, 'SS rate both halves');
ok(Math.abs(p.FICA_mc_trt_employer + p.FICA_mc_trt_employee - 0.029) < 1e-9, 'Medicare both halves');
eq(p.SECA_Earnings_deminimus, 400, 'SECA de minimis');
eq(p.AMEDT_rt, 0.009, 'Additional Medicare rate');
eq(p.AMEDT_ec.mjoint, 250000, 'AMEDT exclusion married joint');

/* Cross-check: every app figure matches the embedded engine parameters */
const cc = engines.crossCheck(tax);
eq(cc.checks.length, 8, 'eight cross-checks');
ok(cc.allMatch, 'all cross-checks match: ' + JSON.stringify(cc.checks.filter(c => !c.match)));
cc.checks.forEach(c => ok(c.match, 'match: ' + c.label));

/* Cross-check is comparison only: it must not mutate the tax module */
const before = tax.estimateOwner({ grossReceipts: 120000, expenses: 20000 }).totalFederal;
engines.crossCheck(tax);
eq(tax.estimateOwner({ grossReceipts: 120000, expenses: 20000 }).totalFederal, before,
   'estimate unchanged after cross-check');

/* Additional Medicare flag: honest warning, never changes the total */
let f = engines.additionalMedicareFlag(150000, 'single');
eq(f.applies, false, 'no AMEDT flag under exclusion');
f = engines.additionalMedicareFlag(300000, 'single');
eq(f.applies, true, 'AMEDT flag over exclusion');
eq(f.excess, 100000, 'AMEDT excess');
eq(f.estimatedExtra, 900, 'AMEDT 0.9% of excess');
eq(engines.additionalMedicareFlag(300000, 'married_joint').excess, 50000, 'AMEDT married exclusion');
eq(engines.additionalMedicareFlag(-5, 'single').applies, false, 'negative earnings safe');
ok(/does not add/.test(f.note), 'flag declares it does not change the total');

/* Direct File fact map */
eq(engines.DIRECT_FILE_FACTS.length, 10, 'ten facts mapped');
ok(engines.DIRECT_FILE_FACTS.every(x => x.fact && x.form && x.feeds), 'every fact names its form');
let prog = engines.factGraphProgress([]);
eq(prog.pct, 0, 'no facts answered');
prog = engines.factGraphProgress(['Filing status', 'Gross receipts', 'Net profit']);
eq(prog.answered, 3, 'three facts answered');
eq(prog.missing.length, 7, 'seven facts missing');
eq(engines.factGraphProgress(engines.DIRECT_FILE_FACTS.map(x => x.fact)).pct, 100, 'all facts answered');

/* Registry license honesty */
const byId = {};
engines.ENGINES.forEach(e => { byId[e.id] = e; });
eq(byId['tax-calculator'].embedded, 'embedded-parameters', 'Tax-Calculator parameters embedded (CC0)');
eq(byId['irs-direct-file'].embedded, 'embedded-design', 'Direct File design embedded (public domain)');
eq(byId['policyengine-us'].embedded, 'reference-only', 'PolicyEngine AGPL not embedded');
eq(byId['opentaxsolver'].embedded, 'reference-only', 'OpenTaxSolver GPL not embedded');
eq(byId['sales-tax-apis'].embedded, 'reference-only', 'paid APIs not embedded');
ok(/AGPL/.test(byId['policyengine-us'].whyAlternative), 'AGPL reason stated');
ok(/GPL/.test(byId['opentaxsolver'].whyAlternative), 'GPL reason stated');
ok(/CC0/.test(byId['tax-calculator'].whyAlternative), 'CC0 reason stated');
engines.ENGINES.forEach(e => {
  ok(e.task && e.helps && e.whyAlternative && e.license, 'engine fully described: ' + e.id);
});

/* Home-screen strip fields (v0.7): one-line job, honest seal, areas helped */
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/../index.html', 'utf8');
engines.ENGINES.forEach(e => {
  ok(e.tagline && e.tagline.length <= 70, 'short tagline for home strip: ' + e.id);
  ok(e.seal, 'seal present: ' + e.id);
  ok(Array.isArray(e.helpsAreas) && e.helpsAreas.length >= 2,
     'helps at least two app areas: ' + e.id);
  e.helpsAreas.forEach(a => {
    ok(a.label && a.target, 'area label+target: ' + e.id);
    ok(html.includes('id="' + a.target + '"'),
       'jump target exists in the app: ' + a.target);
  });
  if (e.embedded === 'reference-only') {
    ok(/^Reference/.test(e.seal), 'reference seal never claims embedded: ' + e.id);
  } else {
    ok(/Embedded/.test(e.seal), 'embedded seal says so: ' + e.id);
  }
});
ok(html.includes('id="engineStrip"') && html.includes('id="engineRow"'),
   'home strip present on first screen');
ok(html.indexOf('id="engineStrip"') < html.indexOf('id="gate"'),
   'strip presented before the entry gate');
ok(html.includes('id="engines"'), 'detailed engines section is a jump target');

console.log('All ' + n + ' engines tests passed.');
