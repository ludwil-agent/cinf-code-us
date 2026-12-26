const assert = require('assert');
const T = require('../tax.js');
let n = 0;
function eq(actual, expected, msg) { assert.strictEqual(actual, expected, msg + ` (got ${actual}, want ${expected})`); n++; }

// 2026 brackets (Rev. Proc. 2025-32), single
eq(T.incomeTax(0, 'single').tax, 0, 'zero taxable');
eq(T.incomeTax(12400, 'single').tax, 1240, 'top of 10% bracket single');
eq(T.incomeTax(50400, 'single').tax, 5800, 'top of 12% bracket single');
eq(T.incomeTax(105700, 'single').tax, 17966, 'top of 22% bracket single');
eq(T.incomeTax(24800, 'married_joint').tax, 2480, 'top of 10% bracket MFJ');
eq(T.incomeTax(100800, 'married_joint').tax, 11600, 'top of 12% bracket MFJ');
eq(T.incomeTax(17700, 'head_household').tax, 1770, 'top of 10% bracket HoH');
eq(T.incomeTax(60000, 'single').marginalRate, 0.22, 'marginal rate at 60k single');

// Standard deduction 2026
eq(T.STANDARD_DEDUCTION_2026.single, 16100, 'std single');
eq(T.STANDARD_DEDUCTION_2026.married_joint, 32200, 'std MFJ');
eq(T.STANDARD_DEDUCTION_2026.head_household, 24150, 'std HoH');

// Self-employment tax: published worked example, $100,000 profit, no W-2 wages
const se = T.selfEmploymentTax(100000, 0);
eq(se.netEarnings, 92350, 'SE net earnings 92.35%');
eq(se.socialSecurity, 11451.40, 'SE Social Security part');
eq(se.medicare, 2678.15, 'SE Medicare part');
eq(se.total, 14129.55, 'SE total');
eq(T.selfEmploymentTax(300, 0).total, 0, 'SE under $400 net earnings = 0');
// Wage-base cap: profit $300,000 -> SS part capped at 184,500 * 12.4%
eq(T.selfEmploymentTax(300000, 0).socialSecurity, 22878, 'SE SS capped at wage base');

// Full owner estimate: $120k receipts, $20k expenses, single
const est = T.estimateOwner({ grossReceipts: 120000, expenses: 20000, filingStatus: 'single' });
eq(est.netProfit, 100000, 'net profit');
eq(est.seTax.total, 14129.55, 'estimate SE tax');
eq(est.agi, 92935.22, 'AGI after half-SE deduction'); // 100000 - 7064.78
eq(est.taxableIncome, Math.round((est.agi - 16100) * 100) / 100, 'taxable = AGI - std');
assert.ok(est.totalFederal > est.incomeTax, 'total includes SE tax'); n++;
eq(est.quarterly.length, 4, 'four quarterly payments');
const qSum = Math.round(est.quarterly.reduce((a, q) => a + q.amount, 0) * 100) / 100;
eq(qSum, est.totalFederal, 'quarterly payments sum to total');
eq(est.quarterly[0].due, 'April 15, 2026', 'Q1 due date');
eq(est.quarterly[3].due, 'January 15, 2027', 'Q4 due date');

// Sales tax (Tax Foundation 2026 base rates)
eq(T.salesTax('CA', 100, false).tax, 7.25, 'CA base 7.25%');
eq(T.salesTax('TX', 100, false).tax, 6.25, 'TX base 6.25%');
eq(T.salesTax('NY', 100, false).tax, 4.00, 'NY base 4%');
eq(T.salesTax('NY', 100, true).tax, 8.54, 'NY avg combined 8.54%');
eq(T.salesTax('OR', 100, false).tax, 0, 'OR no sales tax');
eq(T.salesTax('IL', 100, false), null, 'IL rate not in dataset -> null, never invented');

// Nexus thresholds
eq(T.nexusStatus('FL', 100000).status, 'threshold-reached', 'FL $100k threshold');
eq(T.nexusStatus('CA', 100000).status, 'below', 'CA threshold is $500k');
eq(T.nexusStatus('TX', 400000).status, 'approaching', 'TX 80% of $500k');
eq(T.nexusStatus('OR', 999999).status, 'no-state-sales-tax', 'OR no state sales tax');

// Employer payroll: $60,000 wages, 3 employees -> 7.65% each
const pay = T.employerPayroll(60000, 3);
eq(pay.perEmployee, 4590, 'employer FICA per employee');
eq(pay.total, 13770, 'employer FICA total');
// Above wage base: SS capped
eq(T.employerPayroll(300000, 1).socialSecurity, 11439, 'employer SS capped 184500*6.2%');

console.log(`All ${n} tests passed.`);
