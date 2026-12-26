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
eq(est.taxableBeforeQbi, 76835.22, 'taxable before QBI = AGI - std');
eq(est.qbi.deduction, 15367.04, 'QBI capped at 20% of taxable before QBI');
eq(est.taxableIncome, 61468.18, 'taxable after QBI deduction');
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

// --- v0.2: review fixes ---
// W-2 wages coordinate with the SE wage base (no double Social Security)
eq(T.selfEmploymentTax(100000, 184500).socialSecurity, 0, 'W-2 at wage base -> no SE Social Security');
eq(T.selfEmploymentTax(100000, 100000).socialSecurity, 10478, 'SE SS only on remaining wage-base room'); // (184500-100000)*12.4%
const estW2 = T.estimateOwner({ grossReceipts: 60000, expenses: 10000, w2Wages: 184500, filingStatus: 'single' });
eq(estW2.seTax.socialSecurity, 0, 'estimate passes w2Wages to SE engine');
eq(estW2.w2Wages, 184500, 'estimate reports W-2 wages');
// Schedule C loss stays visible in AGI (not clamped to zero)
const estLoss = T.estimateOwner({ grossReceipts: 20000, expenses: 35000, filingStatus: 'single' });
eq(estLoss.netProfit, -15000, 'loss net profit');
eq(estLoss.isLoss, true, 'loss flagged');
eq(estLoss.agi, -15000, 'loss flows into AGI');
eq(estLoss.taxableIncome, 0, 'no taxable income in loss year');
eq(estLoss.totalFederal, 0, 'no federal tax in loss year');
// Negatives rejected, fractional employees floored
eq(T.salesTax('CA', -100, false).tax, 0, 'negative sale amount -> 0');
eq(T.nexusStatus('FL', -5000).pct, 0, 'negative nexus sales -> 0%');
eq(T.employerPayroll(-60000, 3).total, 0, 'negative wages -> 0');
eq(T.employerPayroll(60000, 2.7).employees, 2, 'fractional employees floored');
eq(T.employerPayroll(60000, -2).total, 0, 'negative employees -> 0');
eq(T.estimateOwner({ grossReceipts: -5, expenses: -5 }).netProfit, 0, 'negative receipts/expenses clamped');

// --- v0.2: the 10 pains ---
// 1. Expense vault summary
const vault = T.summarizeExpenses([
  { category: 'Supplies', amount: 2850, hasReceipt: true },
  { category: 'Utilities', amount: 1240, hasReceipt: true },
  { category: 'Repairs and maintenance', amount: 760, hasReceipt: false },
  { category: 'Supplies', amount: -50, hasReceipt: false }
]);
eq(vault.total, 4850, 'vault total (negative clamped)');
eq(vault.missingReceiptCount, 2, 'vault missing-receipt count');
eq(vault.missingReceiptTotal, 760, 'vault missing-receipt total');
eq(vault.byCategory['Supplies'], 2850, 'vault by category');
// 2. Mileage: two official 2026 rates + tolls/parking
const miles = T.mileageDeduction(1200, 800, 60);
eq(miles.firstHalfDeduction, 870, 'mileage Jan-Jun at 72.5c');
eq(miles.secondHalfDeduction, 608, 'mileage Jul-Dec at 76c');
eq(miles.total, 1538, 'mileage total with tolls');
eq(T.mileageDeduction(-100, 0, 0).total, 0, 'negative miles clamped');
// 3. 1099-NEC tracker ($2,000 threshold for 2026)
eq(T.contractor1099Status(2400, false).status, 'file-1099-w9-missing', '1099 needed, W-9 missing');
eq(T.contractor1099Status(2000, true).needs1099, true, '1099 at exactly $2,000');
eq(T.contractor1099Status(1999.99, true).needs1099, false, 'no 1099 below $2,000');
eq(T.contractor1099Status(1600, true).status, 'approaching', '1099 approaching at 80%');
eq(T.contractor1099Status(900, true).remaining, 1100, '1099 remaining to threshold');
eq(T.contractor1099Status(2400, true).due, 'February 1, 2027', '1099 due date');
// 4. Safe harbor 90/100/110 + late penalties
const sh1 = T.safeHarbor(30000, 24000, 95000, 0, 'single');
eq(sh1.requiredTotal, 24000, 'safe harbor picks 100% of prior year');
eq(sh1.basis, 'prior-year', 'safe harbor basis prior');
eq(sh1.perQuarter, 6000, 'safe harbor per quarter');
const sh2 = T.safeHarbor(30000, 24000, 200000, 0, 'single');
eq(sh2.priorYearRate, 1.10, 'safe harbor 110% when prior AGI over $150k');
eq(sh2.requiredTotal, 26400, 'safe harbor 110% amount');
const sh3 = T.safeHarbor(20000, 24000, 95000, 5000, 'single');
eq(sh3.requiredTotal, 18000, 'safe harbor picks 90% of current year');
eq(sh3.stillNeeded, 13000, 'safe harbor minus withholding');
const pen = T.latePenaltyEstimate(10000, 3, 3);
eq(pen.filePenalty, 1350, 'failure-to-file 3 months (reduced by pay penalty)');
eq(pen.payPenalty, 150, 'failure-to-pay 3 months');
eq(pen.totalPenalty, 1500, 'combined late penalty');
eq(T.latePenaltyEstimate(10000, 12, 60).combinedPct, 47.5, 'combined penalty capped at 47.5%');
eq(T.latePenaltyEstimate(10000, 0, 0).totalPenalty, 0, 'no penalty when on time');
// 5. QBI estimate
eq(T.qbiEstimate(100000, 76835.22, 'single').deduction, 15367.04, 'QBI capped by taxable income');
eq(T.qbiEstimate(50000, 200000, 'single').deduction, 10000, 'QBI full 20% under threshold');
eq(T.qbiEstimate(50000, 200000, 'single').aboveThreshold, false, 'QBI under threshold flag');
eq(T.qbiEstimate(50000, 250000, 'single').aboveThreshold, true, 'QBI above threshold flagged');
eq(T.qbiEstimate(1500, 50000, 'single').deduction, 400, 'QBI $400 minimum');
eq(T.qbiEstimate(1500, 50000, 'single').minimumApplied, true, 'QBI minimum flag');
eq(T.qbiEstimate(-5000, 50000, 'single').deduction, 0, 'no QBI on a loss');
eq(T.QBI_THRESHOLD_2026.married_joint, 403500, 'QBI MFJ threshold 2026');
// 6. Home office simplified
eq(T.homeOfficeSimplified(120).deduction, 600, 'home office 120 sq ft');
eq(T.homeOfficeSimplified(450).deduction, 1500, 'home office capped at 300 sq ft');
eq(T.homeOfficeSimplified(450).capped, true, 'home office capped flag');
// 7. Multi-state nexus
const multi = T.nexusMulti([{ code: 'FL', sales: 76000 }, { code: 'TX', sales: 400000 }, { code: 'CA', sales: 600000 }]);
eq(multi[0].state.code, 'CA', 'nexus multi sorted worst first');
eq(multi[0].status, 'threshold-reached', 'nexus CA reached');
eq(multi[1].status, 'approaching', 'nexus TX approaching');
eq(multi[2].remaining, 24000, 'nexus FL remaining');
// 8. Readiness score
const ready = T.readinessScore([{ label: 'A', done: true }, { label: 'B', done: false }, { label: 'C', done: true }, { label: 'D', done: false }]);
eq(ready.pct, 50, 'readiness pct');
eq(ready.missing.length, 2, 'readiness missing list');
// 9. Tax reserve planner
const reserve = T.taxReservePlan(20000, 3000, 10, 100000);
eq(reserve.shortfall, 17000, 'reserve shortfall');
eq(reserve.perWeek, 1700, 'reserve per week');
eq(reserve.pctReserved, 15, 'reserve pct');
eq(reserve.suggestedPctOfProfit, 20, 'reserve share of profit');
eq(T.taxReservePlan(5000, 6000, 4, 0).covered, true, 'reserve covered');
// 10. Payroll deposit penalty tiers
eq(T.payrollDepositPenalty(5000, 3, false).penalty, 100, 'deposit penalty 2% tier');
eq(T.payrollDepositPenalty(5000, 10, false).penalty, 250, 'deposit penalty 5% tier');
eq(T.payrollDepositPenalty(5000, 20, false).penalty, 500, 'deposit penalty 10% tier');
eq(T.payrollDepositPenalty(5000, 20, true).penalty, 750, 'deposit penalty 15% after notice');
eq(T.payrollDepositPenalty(5000, 0, false).penalty, 0, 'no deposit penalty on time');

console.log(`All ${n} tests passed.`);
