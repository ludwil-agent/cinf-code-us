const assert = require('assert');
const S = require('../sync.js');
const A = require('../audit.js');
let n = 0;
function eq(actual, expected, msg) { assert.strictEqual(actual, expected, msg + ` (got ${actual}, want ${expected})`); n++; }
function ok(cond, msg) { assert.ok(cond, msg); n++; }

const T0 = Date.UTC(2026, 11, 26, 12, 0, 0);

/* Che Hu's event: owner uploads the missing receipt */
const receipt = S.createEvent({
  seq: 9, at: T0, actor: 'owner', action: 'receipt-uploaded', entity: 'expense',
  summary: 'Repairs and maintenance — Mixer repair (cash) (2026-02-18, receipt on file)',
  before: 'no receipt', after: 'receipt on file', ref: 'exp-bakery-3'
});
eq(receipt.forSide, 'accountant', 'owner change is delivered to the accountant');
eq(receipt.area, 'books', 'expense belongs to the books area');
eq(receipt.ref, 'exp-bakery-3', 'event carries the exact expense ref');
ok(S.describe(receipt).includes('uploaded the missing receipt'), 'notice describes the receipt upload');
ok(S.describe(receipt).includes('Mixer repair'), 'notice names the expense that changed');

/* Other side, both ways; system concerns both */
eq(S.otherSide('owner'), 'accountant', 'owner -> accountant');
eq(S.otherSide('accountant'), 'owner', 'accountant -> owner');
eq(S.otherSide('system'), null, 'system has no single other side');
const toggle = S.createEvent({ actor: 'accountant', action: 'checked', entity: 'checklist', summary: 'Checklist: "Mileage log" marked ready', ref: '2', at: T0 });
eq(toggle.forSide, 'owner', 'accountant change is delivered to the owner');
ok(S.describe(toggle).includes('marked ready'), 'checklist notice wording');

/* Relevance: never notify the actor; accountant only inside scope */
eq(S.isRelevant(receipt, 'owner', ['books']), false, 'actor does not get own notice');
eq(S.isRelevant(receipt, 'accountant', ['books', 'checklist']), true, 'accountant notified inside scope');
eq(S.isRelevant(receipt, 'accountant', ['checklist']), false, 'books not shared -> not delivered');
eq(S.isRelevant(receipt, 'accountant', null), false, 'no active invite -> accountant gets nothing');
eq(S.isRelevant(toggle, 'owner', null), true, 'owner always receives accountant changes');
const inviteGone = S.createEvent({ actor: 'owner', action: 'revoked', entity: 'invite', summary: 'Invite revoked for cpa@example.com (CPA)', at: T0 });
eq(S.isRelevant(inviteGone, 'accountant', null), true, 'access events reach the accountant even with no invite');
const expired = S.createEvent({ actor: 'system', action: 'expired', entity: 'invite', summary: 'Invite expired', at: T0 });
eq(S.isRelevant(expired, 'accountant', null), true, 'system expiry reaches accountant');
eq(S.isRelevant(expired, 'owner', null), true, 'system expiry reaches owner');
eq(S.isRelevant(receipt, 'system', ['books']), false, 'system is not a viewer');
const nexus = S.createEvent({ actor: 'owner', action: 'added', entity: 'nexus', summary: 'Nexus tracking added: FL', ref: 'FL', at: T0 });
eq(S.isRelevant(nexus, 'accountant', ['books']), false, 'sales area not shared -> nexus notice withheld');
eq(S.isRelevant(nexus, 'accountant', ['sales']), true, 'sales shared -> nexus notice delivered');

/* Jump targets land on the exact row, else the card */
const jump = S.jumpTarget(receipt);
eq(jump.cardId, 'vault', 'expense jump lands on the vault card');
eq(jump.ref, 'exp-bakery-3', 'expense jump carries the row ref');
eq(S.jumpTarget(toggle).cardId, 'checklist', 'checklist jump lands on checklist card');
eq(S.jumpTarget(toggle).ref, '2', 'checklist jump carries the item ref');
eq(S.jumpTarget(nexus).cardId, 'nexus', 'nexus jump lands on nexus card');
eq(S.jumpTarget(inviteGone).cardId, 'accountant', 'invite jump lands on accountant card');
eq(S.jumpTarget(null), null, 'no event, no jump');

/* Score delta for the notice */
eq(S.scoreDelta(40, 50).diff, 10, 'score rose by 10');
eq(S.scoreDelta(40, 50).before, 40, 'delta keeps before');
eq(S.scoreDelta(50, 40).diff, -10, 'score can fall too');
eq(S.scoreDelta(50, 50), null, 'no movement, no delta text');
eq(S.scoreDelta(null, 50).before, 0, 'missing before counts as 0');

/* Receipts checklist item is derived from the vault */
eq(S.receiptsReady([]), false, 'no expenses -> receipts not ready');
eq(S.receiptsReady([{ hasReceipt: true }, { hasReceipt: false }]), false, 'one missing -> not ready');
eq(S.receiptsReady([{ hasReceipt: true }, { hasReceipt: true }]), true, 'all receipts -> ready');
eq(S.missingReceipts([{ hasReceipt: false }, { hasReceipt: true }, { hasReceipt: false }]), 2, 'missing count');
eq(S.missingReceipts(null), 0, 'null expenses -> zero missing');

/* Unknown actor/entity fall back safely; text cleaned */
const weird = S.createEvent({ actor: '<script>', action: '  changed\n', entity: 'expense', summary: 'a'.repeat(400), at: T0 });
eq(weird.actor, 'system', 'unknown actor becomes system');
eq(weird.action, 'changed', 'action whitespace cleaned');
ok(weird.summary.length <= 301, 'summary capped');

/* Audit ref: hashed when present, old entries still verify (v0.5) */
let log = [];
log = A.append(log, { actor: 'owner', action: 'added', entity: 'expense', summary: 'old entry, no ref', at: T0 });
log = A.append(log, { actor: 'owner', action: 'receipt-uploaded', entity: 'expense', summary: 'receipt', ref: 'exp-bakery-3', at: T0 + 1000 });
eq(log[0].ref, null, 'pre-v0.5 style entry has null ref');
eq(log[1].ref, 'exp-bakery-3', 'ref stored on entry');
eq(A.verify(log).ok, true, 'mixed old/new chain verifies');
const refTampered = JSON.parse(JSON.stringify(log));
refTampered[1].ref = 'exp-other';
eq(A.verify(refTampered).ok, false, 'tampering the ref breaks the chain');
eq(A.verify(refTampered).brokenAtSeq, 2, 'ref break located');

console.log(`All ${n} sync tests passed.`);
