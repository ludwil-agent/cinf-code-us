/* CINF CODE US — tax engine (demo estimator)
   2026 federal figures: IRS Rev. Proc. 2025-32 (brackets + standard deduction),
   Schedule SE rules (15.3% on 92.35% of net profit, Social Security wage base $184,500 for 2026).
   State sales-tax base rates: Tax Foundation, State and Local Sales Tax Rates 2026.
   This is an educational estimator, NOT a filing engine. See README for limits. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CinfTax = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var STANDARD_DEDUCTION_2026 = {
    single: 16100,
    married_joint: 32200,
    head_household: 24150,
    married_separate: 16100
  };

  // [upper limit of taxable income, marginal rate]
  var BRACKETS_2026 = {
    single: [[12400,.10],[50400,.12],[105700,.22],[201775,.24],[256225,.32],[640600,.35],[Infinity,.37]],
    married_joint: [[24800,.10],[100800,.12],[211400,.22],[403550,.24],[512450,.32],[768700,.35],[Infinity,.37]],
    head_household: [[17700,.10],[67450,.12],[105700,.22],[201750,.24],[256200,.32],[640600,.35],[Infinity,.37]],
    married_separate: [[12400,.10],[50400,.12],[105700,.22],[201775,.24],[256225,.32],[384350,.35],[Infinity,.37]]
  };

  var SS_WAGE_BASE_2026 = 184500;

  function incomeTax(taxable, status) {
    var brackets = BRACKETS_2026[status] || BRACKETS_2026.single;
    var tax = 0, prev = 0, marginal = 0;
    for (var i = 0; i < brackets.length; i++) {
      var cap = brackets[i][0], rate = brackets[i][1];
      if (taxable > prev) {
        tax += (Math.min(taxable, cap) - prev) * rate;
        marginal = rate;
        prev = cap;
      } else break;
    }
    return { tax: round2(tax), marginalRate: marginal };
  }

  function selfEmploymentTax(netProfit, w2Wages) {
    w2Wages = w2Wages || 0;
    var netEarnings = Math.max(0, netProfit) * 0.9235;
    if (netEarnings < 400) return { netEarnings: round2(netEarnings), socialSecurity: 0, medicare: 0, total: 0, halfDeduction: 0 };
    var ssBase = Math.max(0, Math.min(netEarnings, SS_WAGE_BASE_2026 - w2Wages));
    var ss = ssBase * 0.124;
    var med = netEarnings * 0.029;
    var total = ss + med;
    return {
      netEarnings: round2(netEarnings),
      socialSecurity: round2(ss),
      medicare: round2(med),
      total: round2(total),
      halfDeduction: round2(total / 2)
    };
  }

  /* Sole proprietor / single-member LLC estimate (Schedule C -> Schedule SE -> Form 1040).
     Ignores: QBI deduction, credits, other income, state income tax, Additional Medicare Tax. */
  function estimateOwner(input) {
    var gross = num(input.grossReceipts), expenses = num(input.expenses);
    var status = input.filingStatus || 'single';
    var netProfit = gross - expenses;
    var se = selfEmploymentTax(netProfit, num(input.w2Wages));
    var agi = Math.max(0, netProfit - se.halfDeduction + num(input.otherIncome));
    var std = STANDARD_DEDUCTION_2026[status] || STANDARD_DEDUCTION_2026.single;
    var taxable = Math.max(0, agi - std);
    var inc = incomeTax(taxable, status);
    var total = round2(inc.tax + se.total);
    return {
      netProfit: round2(netProfit),
      seTax: se,
      agi: round2(agi),
      standardDeduction: std,
      taxableIncome: round2(taxable),
      incomeTax: inc.tax,
      marginalRate: inc.marginalRate,
      effectiveRate: netProfit > 0 ? round2(total / netProfit * 100) : 0,
      totalFederal: total,
      quarterly: quarterlyPlan(total)
    };
  }

  var QUARTERLY_DUE_2026 = [
    { label: 'Q1 2026', due: 'April 15, 2026', covers: 'Jan 1 – Mar 31' },
    { label: 'Q2 2026', due: 'June 15, 2026', covers: 'Apr 1 – May 31' },
    { label: 'Q3 2026', due: 'September 15, 2026', covers: 'Jun 1 – Aug 31' },
    { label: 'Q4 2026', due: 'January 15, 2027', covers: 'Sep 1 – Dec 31' }
  ];

  function quarterlyPlan(totalFederal) {
    var each = round2(totalFederal / 4);
    return QUARTERLY_DUE_2026.map(function (q, i) {
      return { label: q.label, due: q.due, covers: q.covers,
               amount: i === 3 ? round2(totalFederal - each * 3) : each };
    });
  }

  /* State base sales-tax rates 2026 (Tax Foundation). avgCombined = population-weighted
     average including local taxes where published; null when not included here.
     nexusThreshold: economic-nexus sales threshold (most states $100,000; CA/TX/NY $500,000). */
  var STATES = [
    { code:'CA', name:'California', rate:7.25, avgCombined:9.03, nexus:500000 },
    { code:'TX', name:'Texas', rate:6.25, avgCombined:8.20, nexus:500000 },
    { code:'FL', name:'Florida', rate:6.00, avgCombined:6.98, nexus:100000 },
    { code:'NY', name:'New York', rate:4.00, avgCombined:8.54, nexus:500000, nexusNote:'also requires more than 100 sales' },
    { code:'IL', name:'Illinois', rate:null, avgCombined:null, nexus:100000 },
    { code:'OH', name:'Ohio', rate:5.75, avgCombined:null, nexus:100000 },
    { code:'NJ', name:'New Jersey', rate:6.625, avgCombined:null, nexus:100000 },
    { code:'CT', name:'Connecticut', rate:6.35, avgCombined:null, nexus:100000, nexusNote:'also requires 200 retail sales' },
    { code:'CO', name:'Colorado', rate:2.90, avgCombined:null, nexus:100000 },
    { code:'KY', name:'Kentucky', rate:6.00, avgCombined:null, nexus:100000 },
    { code:'NM', name:'New Mexico', rate:4.875, avgCombined:null, nexus:100000 },
    { code:'AL', name:'Alabama', rate:4.00, avgCombined:null, nexus:250000 },
    { code:'OR', name:'Oregon', rate:0, avgCombined:0, nexus:null },
    { code:'DE', name:'Delaware', rate:0, avgCombined:0, nexus:null },
    { code:'MT', name:'Montana', rate:0, avgCombined:0, nexus:null },
    { code:'NH', name:'New Hampshire', rate:0, avgCombined:0, nexus:null },
    { code:'AK', name:'Alaska', rate:0, avgCombined:null, nexus:null, nexusNote:'no state tax; some local taxes exist' }
  ];

  function salesTax(stateCode, amount, useAvgCombined) {
    var st = STATES.filter(function (s) { return s.code === stateCode; })[0];
    if (!st || st.rate === null) return null;
    var rate = (useAvgCombined && st.avgCombined !== null) ? st.avgCombined : st.rate;
    return { state: st, rateUsed: rate, tax: round2(amount * rate / 100), total: round2(amount * (1 + rate / 100)) };
  }

  function nexusStatus(stateCode, salesIntoState) {
    var st = STATES.filter(function (s) { return s.code === stateCode; })[0];
    if (!st || !st.nexus) return { state: st, status: 'no-state-sales-tax', pct: 0 };
    var pct = round2(salesIntoState / st.nexus * 100);
    return { state: st, pct: pct,
             status: salesIntoState >= st.nexus ? 'threshold-reached' : (pct >= 75 ? 'approaching' : 'below') };
  }

  /* Employer payroll estimate: employer share of FICA = 6.2% Social Security
     (up to the 2026 wage base, per employee) + 1.45% Medicare. Excludes FUTA/SUTA. */
  function employerPayroll(annualWagesPerEmployee, employees) {
    var w = Math.max(0, annualWagesPerEmployee), n = Math.max(0, employees);
    var ss = Math.min(w, SS_WAGE_BASE_2026) * 0.062;
    var med = w * 0.0145;
    return { perEmployee: round2(ss + med), socialSecurity: round2(ss), medicare: round2(med),
             total: round2((ss + med) * n) };
  }

  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function round2(n) { return Math.round(n * 100) / 100; }

  return {
    STANDARD_DEDUCTION_2026: STANDARD_DEDUCTION_2026,
    BRACKETS_2026: BRACKETS_2026,
    SS_WAGE_BASE_2026: SS_WAGE_BASE_2026,
    STATES: STATES,
    incomeTax: incomeTax,
    selfEmploymentTax: selfEmploymentTax,
    estimateOwner: estimateOwner,
    quarterlyPlan: quarterlyPlan,
    salesTax: salesTax,
    nexusStatus: nexusStatus,
    employerPayroll: employerPayroll
  };
});
