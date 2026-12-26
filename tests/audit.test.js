const assert = require('assert');
const A = require('../audit.js');
let n = 0;
function eq(actual, expected, msg) { assert.strictEqual(actual, expected, msg + ` (got ${actual}, want ${expected})`); n++; }
function ok(cond, msg) { assert.ok(cond, msg); n++; }

const T0 = Date.UTC(2026, 11, 26, 12, 0, 0);
let log = [];
log = A.append(log, { actor: 'owner', action: 'added', entity: 'expense', summary: 'Expense: Supplies — flour', after: '$2,850.00', at: T0 });
log = A.append(log, { actor: 'accountant', action: 'edited', entity: 'expense', summary: 'Expense: Supplies — flour', before: '$2,850.00', after: '$2,800.00', at: T0 + 60000 });
log = A.append(log, { actor: 'owner', action: 'created', entity: 'invite', summary: 'Invite created for cpa@example.com (CPA)', at: T0 + 120000 });

// Sequence, actors, before/after preserved
eq(log.length, 3, 'three entries appended');
eq(log[0].seq, 1, 'first seq is 1');
eq(log[2].seq, 3, 'seq increments');
eq(log[1].actor, 'accountant', 'accountant actor recorded');
eq(log[1].before, '$2,850.00', 'before value kept');
eq(log[1].after, '$2,800.00', 'after value kept');
eq(log[0].before, null, 'missing before is null');
eq(log[0].prevHash, 'GENESIS', 'first entry chains from GENESIS');
eq(log[1].prevHash, log[0].hash, 'second entry chains to first');
ok(/^[0-9a-f]{8}$/.test(log[0].hash), 'hash is 8 hex chars');

// Input log is not mutated
const before = log.length;
A.append(log, { actor: 'owner', action: 'added', entity: 'mileage', summary: 'x', at: T0 });
eq(log.length, before, 'append does not mutate input log');

// Unknown actor falls back to system; text is cleaned/capped
const weird = A.append([], { actor: '<script>alert(1)</script>', action: '  added\n\n', entity: 'expense', summary: 'a'.repeat(400), at: T0 });
eq(weird[0].actor, 'system', 'unknown actor becomes system');
eq(weird[0].action, 'added', 'action whitespace cleaned');
ok(weird[0].summary.length <= 301, 'summary capped');

// Hash chain verification: intact, tampered, deleted, reordered
eq(A.verify(log).ok, true, 'intact chain verifies');
eq(A.verify(log).checked, 3, 'verify counts entries');
eq(A.verify([]).ok, true, 'empty log verifies');
const tampered = JSON.parse(JSON.stringify(log));
tampered[1].after = '$1.00';
eq(A.verify(tampered).ok, false, 'edited past entry breaks chain');
eq(A.verify(tampered).brokenAtSeq, 2, 'break located at tampered seq');
const deleted = [log[0], log[2]];
eq(A.verify(deleted).ok, false, 'deleted entry breaks chain');
const reordered = [log[1], log[0], log[2]];
eq(A.verify(reordered).ok, false, 'reordered entries break chain');

// Filters: actor, entity, period
eq(A.filter(log, { actor: 'owner' }).length, 2, 'filter by owner');
eq(A.filter(log, { actor: 'accountant' }).length, 1, 'filter by accountant');
eq(A.filter(log, { actor: 'all' }).length, 3, 'filter actor all');
eq(A.filter(log, { entity: 'expense' }).length, 2, 'filter by entity');
eq(A.filter(log, { entity: 'invite' }).length, 1, 'filter invite entity');
eq(A.filter(log, { from: T0 + 60000 }).length, 2, 'filter from timestamp');
eq(A.filter(log, { to: T0 + 60000 }).length, 2, 'filter to timestamp');
eq(A.filter(log, { actor: 'owner', entity: 'expense' }).length, 1, 'combined filter');
eq(A.filter(log, {}).length, 3, 'empty filter returns all');
eq(A.filter(null, {}).length, 0, 'null log filters to empty');

// Summary counts
const sum = A.summarize(log);
eq(sum.total, 3, 'summary total');
eq(sum.byActor.owner, 2, 'summary owner count');
eq(sum.byActor.accountant, 1, 'summary accountant count');
eq(sum.byEntity.expense, 2, 'summary entity count');
eq(sum.firstAt, T0, 'summary first timestamp');
eq(sum.lastAt, T0 + 120000, 'summary last timestamp');

// Cap: oldest dropped, chain still verifies inside the kept window
let big = [];
for (let i = 0; i < A.MAX_ENTRIES + 25; i++) {
  big = A.append(big, { actor: 'owner', action: 'added', entity: 'expense', summary: 'e' + i, at: T0 + i });
}
eq(big.length, A.MAX_ENTRIES, 'log capped at MAX_ENTRIES');
eq(big[0].seq, 26, 'oldest entries dropped first');
eq(A.verify(big).ok, true, 'capped window still verifies');

// CSV export: header, quoting, formula-injection guard
const csvLog = A.append([], {
  actor: 'owner', action: 'added', entity: 'expense',
  summary: '=HYPERLINK("http://evil.example","click"), with comma and "quotes"',
  after: '$10.00', at: T0
});
const csv = A.toCsv(csvLog);
ok(csv.startsWith('seq,when_iso,who,action,area,summary,before,after,hash'), 'csv header');
ok(csv.includes('"\'=HYPERLINK(""http://evil.example"",""click""), with comma and ""quotes"""'),
  'csv formula cell guarded and quotes doubled');
ok(csv.includes('"2026-12-26T12:00:00.000Z"'), 'csv ISO timestamp');
eq(A.toCsv([]).split('\n').length, 1, 'empty csv is header only');

console.log(`All ${n} audit tests passed.`);
