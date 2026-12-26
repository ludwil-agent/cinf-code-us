/* CINF CODE US — tax engine (demo estimator), v0.2
   2026 federal figures: IRS Rev. Proc. 2025-32 (brackets + standard deduction),
   Schedule SE rules (15.3% on 92.35% of net profit, Social Security wage base $184,500 for 2026).
   Mileage 2026: IRS Notice 2026-10 / Announcement 2026-11 (72.5c Jan-Jun, 76c Jul-Dec).
   QBI (Section 199A) 2026 thresholds: $201,750 single / $403,500 married filing jointly,
   $400 minimum deduction with at least $1,000 of active qualified business income.
   Form 1099-NEC threshold for 2026 payments: $2,000 per contractor (due Feb 1, 2027).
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

  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function nonneg(v) { return Math.max(0, num(v)); }
  function round2(n) { return Math.round(n * 100) / 100; }

  function incomeTax(taxable, status) {
    taxable = nonneg(taxable);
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

  /* W-2 wages already taxed for Social Security count toward the wage base,
     so the SE Social Security part only applies to the remaining room. */
  function selfEmploymentTax(netProfit, w2Wages) {
    w2Wages = nonneg(w2Wages);
    var netEarnings = Math.max(0, num(netProfit)) * 0.9235;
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

  /* QBI deduction estimate (Section 199A). Simplified: 20% of qualified
     business income, capped at 20% of taxable income before QBI (capital
     gains assumed zero), $400 minimum with >= $1,000 of active QBI.
     Above the 2026 threshold the real rules phase in wage/property limits
     and the specified-service exclusion (Form 8995-A) — flagged, not modeled. */
  var QBI_THRESHOLD_2026 = { single: 201750, head_household: 201750, married_separate: 201750, married_joint: 403500 };
  function qbiEstimate(qbiIncome, taxableBeforeQbi, status) {
    var qbi = Math.max(0, num(qbiIncome));
    var taxable = nonneg(taxableBeforeQbi);
    var threshold = QBI_THRESHOLD_2026[status] || QBI_THRESHOLD_2026.single;
    var tentative = round2(qbi * 0.20);
    var cap = round2(taxable * 0.20);
    var deduction = Math.min(tentative, cap);
    var minimumApplied = false;
    if (qbi >= 1000 && deduction < 400 && taxable > 0) {
      deduction = Math.min(400, taxable);
      minimumApplied = deduction > Math.min(tentative, cap);
    }
    return {
      deduction: round2(deduction),
      tentative: tentative,
      cap: cap,
      threshold: threshold,
      aboveThreshold: taxable > threshold,
      minimumApplied: minimumApplied
    };
  }

  /* Sole proprietor / single-member LLC estimate (Schedule C -> Schedule SE -> Form 1040).
     w2Wages are coordinated with the SE wage base and added to income;
     otherIncome is added to income only. A Schedule C loss stays visible in
     AGI (it is not clamped to zero). Ignores: credits, capital gains,
     state income tax, Additional Medicare Tax, depreciation, inventory. */
  function estimateOwner(input) {
    input = input || {};
    var gross = nonneg(input.grossReceipts), expenses = nonneg(input.expenses);
    var w2 = nonneg(input.w2Wages), other = num(input.otherIncome);
    var status = input.filingStatus || 'single';
    var netProfit = gross - expenses;
    var se = selfEmploymentTax(netProfit, w2);
    var agi = netProfit - se.halfDeduction + w2 + other;
    var std = STANDARD_DEDUCTION_2026[status] || STANDARD_DEDUCTION_2026.single;
    var taxableBeforeQbi = Math.max(0, agi - std);
    var qbi = qbiEstimate(netProfit, taxableBeforeQbi, status);
    var taxable = Math.max(0, taxableBeforeQbi - qbi.deduction);
    var inc = incomeTax(taxable, status);
    var total = round2(inc.tax + se.total);
    return {
      netProfit: round2(netProfit),
      isLoss: netProfit < 0,
      seTax: se,
      w2Wages: round2(w2),
      agi: round2(agi),
      standardDeduction: std,
      taxableBeforeQbi: round2(taxableBeforeQbi),
      qbi: qbi,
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
    totalFederal = nonneg(totalFederal);
    var each = round2(totalFederal / 4);
    return QUARTERLY_DUE_2026.map(function (q, i) {
      return { label: q.label, due: q.due, covers: q.covers,
               amount: i === 3 ? round2(totalFederal - each * 3) : each };
    });
  }

  /* Safe harbor for estimated taxes: pay the smaller of 90% of this year's
     tax or 100% of last year's tax (110% if last year's AGI was over
     $150,000; $75,000 if married filing separately). Withholding counts as
     paid evenly through the year. */
  function safeHarbor(currentYearTax, priorYearTax, priorYearAgi, withholding, filingStatus) {
    var current = nonneg(currentYearTax);
    var ninety = round2(current * 0.90);
    var agiLimit = filingStatus === 'married_separate' ? 75000 : 150000;
    var priorRate = num(priorYearAgi) > agiLimit ? 1.10 : 1.00;
    var hasPrior = priorYearTax !== null && priorYearTax !== undefined && priorYearTax !== '' && isFinite(parseFloat(priorYearTax));
    var priorOption = hasPrior ? round2(nonneg(priorYearTax) * priorRate) : null;
    var required = priorOption === null ? ninety : Math.min(ninety, priorOption);
    var withheld = nonneg(withholding);
    var stillNeeded = Math.max(0, round2(required - withheld));
    return {
      ninetyPercentCurrent: ninety,
      priorYearOption: priorOption,
      priorYearRate: priorRate,
      requiredTotal: round2(required),
      withholding: round2(withheld),
      stillNeeded: stillNeeded,
      perQuarter: round2(stillNeeded / 4),
      basis: priorOption !== null && priorOption < ninety ? 'prior-year' : 'current-year'
    };
  }

  /* Failure-to-file (5%/month, cap 25%) and failure-to-pay (0.5%/month,
     cap 25%). When both apply in the same month the file penalty is reduced
     by the pay penalty, so the combined maximum is 47.5%. Interest excluded. */
  function latePenaltyEstimate(taxDue, monthsLateFile, monthsLatePay) {
    var due = nonneg(taxDue);
    var mf = Math.max(0, Math.floor(num(monthsLateFile)));
    var mp = Math.max(0, Math.floor(num(monthsLatePay)));
    var filePct = Math.min(25, 5 * mf);
    if (mp > 0) filePct -= Math.min(2.5, 0.5 * Math.min(mf, 5));
    filePct = Math.max(0, filePct);
    var payPct = Math.min(25, 0.5 * mp);
    var filePenalty = round2(due * filePct / 100);
    var payPenalty = round2(due * payPct / 100);
    return {
      filePenalty: filePenalty, filePct: round2(filePct),
      payPenalty: payPenalty, payPct: round2(payPct),
      totalPenalty: round2(filePenalty + payPenalty),
      combinedPct: round2(filePct + payPct)
    };
  }

  /* 2026 standard mileage: two official rates in one year. Parking and
     tolls for business trips are deductible on top. */
  var MILEAGE_2026 = { firstHalfRate: 0.725, secondHalfRate: 0.76 };
  function mileageDeduction(milesFirstHalf, milesSecondHalf, tollsParking) {
    var m1 = nonneg(milesFirstHalf), m2 = nonneg(milesSecondHalf), tp = nonneg(tollsParking);
    var first = m1 * MILEAGE_2026.firstHalfRate;
    var second = m2 * MILEAGE_2026.secondHalfRate;
    return {
      milesFirstHalf: m1, milesSecondHalf: m2,
      firstHalfDeduction: round2(first),
      secondHalfDeduction: round2(second),
      tollsParking: round2(tp),
      total: round2(first + second + tp)
    };
  }

  /* IRS simplified home-office option: $5 per square foot, max 300 sq ft. */
  function homeOfficeSimplified(sqft) {
    var s = nonneg(sqft);
    var counted = Math.min(s, 300);
    return { sqft: s, countedSqft: counted, deduction: round2(counted * 5), capped: s > 300 };
  }

  /* Form 1099-NEC for 2026 payments: required at $2,000+ paid to an
     unincorporated contractor for services; copies due February 1, 2027. */
  var CONTRACTOR_1099_THRESHOLD_2026 = 2000;
  function contractor1099Status(paidThisYear, hasW9) {
    var paid = nonneg(paidThisYear);
    var needs = paid >= CONTRACTOR_1099_THRESHOLD_2026;
    return {
      paid: round2(paid),
      threshold: CONTRACTOR_1099_THRESHOLD_2026,
      needs1099: needs,
      remaining: round2(Math.max(0, CONTRACTOR_1099_THRESHOLD_2026 - paid)),
      pct: round2(paid / CONTRACTOR_1099_THRESHOLD_2026 * 100),
      hasW9: !!hasW9,
      w9Missing: !hasW9,
      due: 'February 1, 2027',
      status: needs ? (hasW9 ? 'file-1099' : 'file-1099-w9-missing')
                    : (paid >= CONTRACTOR_1099_THRESHOLD_2026 * 0.75 ? 'approaching' : 'below')
    };
  }

  /* Payroll failure-to-deposit penalty tiers (IRC 6656): 2% (1-5 days),
     5% (6-15 days), 10% (16+ days), 15% after IRS notice. */
  function payrollDepositPenalty(depositAmount, daysLate, afterNotice) {
    var amount = nonneg(depositAmount);
    var days = Math.max(0, Math.floor(num(daysLate)));
    var rate = 0;
    if (days > 0) rate = afterNotice ? 0.15 : (days <= 5 ? 0.02 : (days <= 15 ? 0.05 : 0.10));
    return { deposit: round2(amount), daysLate: days, rate: rate, penalty: round2(amount * rate) };
  }

  /* Tax reserve planner: how much to set aside per week so the next
     estimated payment is covered, instead of spending it from operations. */
  function taxReservePlan(estimatedTax, alreadyReserved, weeksUntilDue, expectedProfit) {
    var tax = nonneg(estimatedTax), reserved = nonneg(alreadyReserved);
    var weeks = Math.max(0, num(weeksUntilDue));
    var shortfall = Math.max(0, round2(tax - reserved));
    var profit = num(expectedProfit);
    return {
      estimatedTax: round2(tax),
      alreadyReserved: round2(reserved),
      shortfall: shortfall,
      pctReserved: tax > 0 ? round2(Math.min(100, reserved / tax * 100)) : 100,
      weeksUntilDue: weeks,
      perWeek: weeks > 0 ? round2(shortfall / weeks) : shortfall,
      perMonth: round2(shortfall / Math.max(1, weeks / 4.345)),
      suggestedPctOfProfit: profit > 0 ? round2(tax / profit * 100) : null,
      covered: shortfall === 0
    };
  }

  /* Schedule C expense categories (lines of the form) for the expense vault. */
  var SCHEDULE_C_CATEGORIES = [
    'Advertising', 'Car and truck expenses', 'Contract labor', 'Depreciation',
    'Insurance', 'Interest', 'Legal and professional services', 'Office expenses',
    'Rent or lease', 'Repairs and maintenance', 'Supplies', 'Taxes and licenses',
    'Travel and meals', 'Utilities', 'Wages', 'Other expenses'
  ];

  function summarizeExpenses(expenses) {
    var total = 0, missingReceiptTotal = 0, missingReceiptCount = 0, byCategory = {};
    (expenses || []).forEach(function (e) {
      if (!e) return;
      var amt = nonneg(e.amount);
      total += amt;
      var cat = e.category || 'Other expenses';
      byCategory[cat] = round2((byCategory[cat] || 0) + amt);
      if (!e.hasReceipt) { missingReceiptTotal += amt; missingReceiptCount++; }
    });
    return {
      count: (expenses || []).length,
      total: round2(total),
      missingReceiptTotal: round2(missingReceiptTotal),
      missingReceiptCount: missingReceiptCount,
      byCategory: byCategory
    };
  }

  /* Owner document checklist -> readiness score for the accountant. */
  function readinessScore(items) {
    var list = items || [];
    var done = list.filter(function (i) { return i && i.done; }).length;
    return {
      total: list.length,
      done: done,
      missing: list.filter(function (i) { return i && !i.done; }).map(function (i) { return i.label; }),
      pct: list.length ? round2(done / list.length * 100) : 0
    };
  }

  var DEADLINES_2026_2027 = [
    { date: 'April 15, 2026', what: 'Q1 2026 estimated tax (Form 1040-ES)' },
    { date: 'June 15, 2026', what: 'Q2 2026 estimated tax' },
    { date: 'September 15, 2026', what: 'Q3 2026 estimated tax' },
    { date: 'January 15, 2027', what: 'Q4 2026 estimated tax' },
    { date: 'February 1, 2027', what: 'Forms 1099-NEC to contractors and IRS (2026 payments of $2,000+)' },
    { date: 'April 15, 2027', what: '2026 Form 1040 + Schedule C/SE filing and payment deadline' }
  ];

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
    amount = nonneg(amount);
    var rate = (useAvgCombined && st.avgCombined !== null) ? st.avgCombined : st.rate;
    return { state: st, rateUsed: rate, tax: round2(amount * rate / 100), total: round2(amount * (1 + rate / 100)) };
  }

  function nexusStatus(stateCode, salesIntoState) {
    var st = STATES.filter(function (s) { return s.code === stateCode; })[0];
    salesIntoState = nonneg(salesIntoState);
    if (!st || !st.nexus) return { state: st, status: 'no-state-sales-tax', pct: 0, sales: round2(salesIntoState) };
    var pct = round2(salesIntoState / st.nexus * 100);
    return { state: st, pct: pct, sales: round2(salesIntoState),
             remaining: round2(Math.max(0, st.nexus - salesIntoState)),
             status: salesIntoState >= st.nexus ? 'threshold-reached' : (pct >= 75 ? 'approaching' : 'below') };
  }

  /* Multi-state nexus: every state the owner sells into, worst first. */
  function nexusMulti(entries) {
    return (entries || []).map(function (e) {
      return nexusStatus(e && e.code, e && e.sales);
    }).sort(function (a, b) { return b.pct - a.pct; });
  }

  /* Employer payroll estimate: employer share of FICA = 6.2% Social Security
     (up to the 2026 wage base, per employee) + 1.45% Medicare. Excludes FUTA/SUTA.
     Employee count is a whole number; negatives are rejected to zero. */
  function employerPayroll(annualWagesPerEmployee, employees) {
    var w = nonneg(annualWagesPerEmployee);
    var n = Math.max(0, Math.floor(num(employees)));
    var ss = Math.min(w, SS_WAGE_BASE_2026) * 0.062;
    var med = w * 0.0145;
    return { perEmployee: round2(ss + med), socialSecurity: round2(ss), medicare: round2(med),
             employees: n, total: round2((ss + med) * n) };
  }

  return {
    STANDARD_DEDUCTION_2026: STANDARD_DEDUCTION_2026,
    BRACKETS_2026: BRACKETS_2026,
    SS_WAGE_BASE_2026: SS_WAGE_BASE_2026,
    QBI_THRESHOLD_2026: QBI_THRESHOLD_2026,
    MILEAGE_2026: MILEAGE_2026,
    CONTRACTOR_1099_THRESHOLD_2026: CONTRACTOR_1099_THRESHOLD_2026,
    SCHEDULE_C_CATEGORIES: SCHEDULE_C_CATEGORIES,
    DEADLINES_2026_2027: DEADLINES_2026_2027,
    STATES: STATES,
    incomeTax: incomeTax,
    selfEmploymentTax: selfEmploymentTax,
    qbiEstimate: qbiEstimate,
    estimateOwner: estimateOwner,
    quarterlyPlan: quarterlyPlan,
    safeHarbor: safeHarbor,
    latePenaltyEstimate: latePenaltyEstimate,
    mileageDeduction: mileageDeduction,
    homeOfficeSimplified: homeOfficeSimplified,
    contractor1099Status: contractor1099Status,
    payrollDepositPenalty: payrollDepositPenalty,
    taxReservePlan: taxReservePlan,
    summarizeExpenses: summarizeExpenses,
    readinessScore: readinessScore,
    salesTax: salesTax,
    nexusStatus: nexusStatus,
    nexusMulti: nexusMulti,
    employerPayroll: employerPayroll
  };
});
