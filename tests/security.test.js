const assert = require('assert');
const S = require('../security.js');
let n = 0;
function eq(actual, expected, msg) { assert.strictEqual(actual, expected, msg + ` (got ${actual}, want ${expected})`); n++; }
function ok(cond, msg) { assert.ok(cond, msg); n++; }

/* Fast iterations for tests only; production default is 600,000. */
const FAST = { iterations: 1000 };
const DATA = {
  expenses: [{ date: '2026-01-12', category: 'Supplies', amount: 2850, purpose: 'Flour <b>secret</b>', hasReceipt: true }],
  biz: 'Maple Street Bakery',
  nested: { deep: [1, 2, 3] }
};

(async function main() {
  eq(S.PBKDF2_ITERATIONS, 600000, 'production PBKDF2 iterations are 600k (OWASP)');

  /* --- vault roundtrip: nothing readable in storage --- */
  const created = await S.createVault('correct horse battery', DATA, FAST);
  const env = created.envelope;
  eq(env.kind, 'cinf-code-us-vault', 'envelope kind');
  eq(env.cipher, 'AES-GCM-256', 'cipher declared');
  eq(env.kdf, 'PBKDF2-HMAC-SHA256', 'kdf declared');
  const stored = JSON.stringify(env);
  ok(stored.indexOf('Maple Street Bakery') === -1, 'business name not readable in stored envelope');
  ok(stored.indexOf('Flour') === -1, 'expense purpose not readable in stored envelope');
  ok(stored.indexOf('2850') === -1, 'amount not readable in stored envelope');
  const unlocked = await S.unlockVault('correct horse battery', env);
  eq(JSON.stringify(unlocked.data), JSON.stringify(DATA), 'unlock returns the exact data');

  /* --- wrong password never opens --- */
  let wrongErr = null;
  try { await S.unlockVault('wrong password', env); } catch (e) { wrongErr = e; }
  ok(wrongErr && wrongErr.message === 'wrong-password-or-corrupt', 'wrong password is rejected');

  /* --- tampered ciphertext never opens --- */
  const tampered = JSON.parse(stored);
  tampered.data = (tampered.data[0] === 'A' ? 'B' : 'A') + tampered.data.slice(1);
  let tamperErr = null;
  try { await S.unlockVault('correct horse battery', tampered); } catch (e) { tamperErr = e; }
  ok(tamperErr, 'tampered ciphertext is rejected by AES-GCM authentication');

  /* --- not a vault --- */
  let notVaultErr = null;
  try { await S.unlockVault('x', { kind: 'something-else' }); } catch (e) { notVaultErr = e; }
  ok(notVaultErr && notVaultErr.message === 'not-a-vault', 'foreign envelope rejected');

  /* --- fresh salt and IV every time --- */
  const again = await S.createVault('correct horse battery', DATA, FAST);
  ok(again.envelope.salt !== env.salt, 'each vault gets a fresh salt');
  ok(again.envelope.iv !== env.iv, 'each sealing gets a fresh IV');
  ok(again.envelope.data !== env.data, 'same data + password still seals differently');

  /* --- reseal with the in-memory key, fresh IV, same salt --- */
  const updated = Object.assign({}, DATA, { biz: 'Maple Street Bakery LLC' });
  const resealed = await S.resealVault(created.key, env, updated);
  eq(resealed.salt, env.salt, 'reseal keeps the salt');
  ok(resealed.iv !== env.iv, 'reseal uses a fresh IV');
  const reopened = await S.unlockVault('correct horse battery', resealed);
  eq(reopened.data.biz, 'Maple Street Bakery LLC', 'resealed vault opens with new data');

  /* --- encrypted backup export / import --- */
  const backupText = await S.exportBackup('backup-pass-123', DATA, FAST);
  ok(backupText.indexOf('Maple Street Bakery') === -1, 'backup file holds no readable data');
  eq(JSON.parse(backupText).kind, 'cinf-code-us-backup', 'backup kind labeled');
  const imported = await S.importBackup('backup-pass-123', backupText);
  eq(JSON.stringify(imported), JSON.stringify(DATA), 'backup imports back to the exact data');
  let backupWrong = null;
  try { await S.importBackup('nope-nope', backupText); } catch (e) { backupWrong = e; }
  ok(backupWrong, 'backup with wrong password is rejected');
  let backupJunk = null;
  try { await S.importBackup('backup-pass-123', '{"hello":"world"}'); } catch (e) { backupJunk = e; }
  ok(backupJunk && backupJunk.message === 'not-a-backup', 'non-backup JSON rejected');
  let backupGarbage = null;
  try { await S.importBackup('backup-pass-123', 'not json at all'); } catch (e) { backupGarbage = e; }
  ok(backupGarbage && backupGarbage.message === 'not-a-backup', 'garbage text rejected');

  /* --- TOTP: RFC 6238 test vectors ---
     Secret ASCII "12345678901234567890" = base32 GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ */
  const RFC_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  eq(await S.totpCode(RFC_SECRET, 59000, 8), '94287082', 'RFC 6238 vector T=59s (8 digits)');
  eq(await S.totpCode(RFC_SECRET, 59000, 6), '287082', 'RFC 6238 vector T=59s (6 digits)');
  eq(await S.totpCode(RFC_SECRET, 1111111109000, 8), '07081804', 'RFC 6238 vector T=1111111109s');
  eq(await S.totpCode(RFC_SECRET, 1234567890000, 8), '89005924', 'RFC 6238 vector T=1234567890s');
  eq(await S.verifyTotp(RFC_SECRET, '287082', 59000), true, 'verify accepts current window');
  eq(await S.verifyTotp(RFC_SECRET, '287082', 89000), true, 'verify accepts one window of drift');
  eq(await S.verifyTotp(RFC_SECRET, '287082', 149000), false, 'verify rejects stale code');
  eq(await S.verifyTotp(RFC_SECRET, '000000', 59000), false, 'verify rejects wrong code');
  eq(await S.verifyTotp(RFC_SECRET, 'abcdef', 59000), false, 'verify rejects non-numeric code');
  eq(await S.verifyTotp(RFC_SECRET, '28708', 59000), false, 'verify rejects short code');
  const secret = S.generateTotpSecret();
  ok(/^[A-Z2-7]{32}$/.test(secret), 'generated secret is 32 base32 chars (160-bit)');
  ok(S.generateTotpSecret() !== secret, 'secrets are random');
  const codeNow = await S.totpCode(secret, Date.now(), 6);
  eq(await S.verifyTotp(secret, codeNow, Date.now()), true, 'generated secret verifies its own code');
  ok(S.otpauthUrl(secret, 'owner@bakery.example').indexOf('otpauth://totp/') === 0, 'otpauth URL built');
  ok(S.otpauthUrl(secret, 'owner@bakery.example').indexOf('secret=' + secret) !== -1, 'otpauth URL carries the secret');

  /* --- base32 roundtrip --- */
  const raw = new Uint8Array([0, 1, 2, 250, 251, 252, 104, 105]);
  eq(Buffer.from(S.base32Decode(S.base32Encode(raw))).toString('hex'),
     Buffer.from(raw).toString('hex'), 'base32 encode/decode roundtrip');

  /* --- invite scope: areas, period, expiry, revocation --- */
  const now = Date.UTC(2026, 11, 26);
  const invite = {
    email: 'cpa@example.com', role: 'CPA', revoked: false,
    expiresAt: now + 7 * 24 * 3600 * 1000,
    areas: ['books', 'checklist', 'audit'],
    periodFrom: '2026-01-01', periodTo: '2026-06-30'
  };
  eq(S.inviteStatus(invite, now), 'active', 'fresh invite is active');
  eq(S.canSee(invite, 'books', now), true, 'accountant sees shared books');
  eq(S.canSee(invite, 'payroll', now), false, 'accountant cannot see unshared payroll');
  eq(S.canSee(invite, 'sales', now), false, 'accountant cannot see unshared sales tax');
  eq(S.canSee(Object.assign({}, invite, { revoked: true }), 'books', now), false, 'revoked invite sees nothing');
  eq(S.canSee(invite, 'books', now + 8 * 24 * 3600 * 1000), false, 'expired invite sees nothing');
  eq(S.canSee(null, 'books', now), false, 'no invite sees nothing');
  eq(S.inPeriod(invite, '2026-03-15'), true, 'date inside invited period');
  eq(S.inPeriod(invite, '2026-09-01'), false, 'date after invited period hidden');
  eq(S.inPeriod(invite, '2025-12-31'), false, 'date before invited period hidden');
  eq(S.inPeriod(invite, null), false, 'undated record hidden when period is bounded');
  const openInvite = Object.assign({}, invite, { periodFrom: null, periodTo: null });
  eq(S.inPeriod(openInvite, '2030-01-01'), true, 'open period shows every date');
  ok(S.scopeSummary(invite).indexOf('2026-01-01') !== -1, 'scope summary names the period');

  /* Legacy v0.2/v0.3 invite labels still map to areas */
  const legacy = { email: 'cpa@example.com', revoked: false, expiresAt: now + 1000, shares: ['books', 'tax estimates'] };
  eq(S.canSee(legacy, 'books', now), true, 'legacy books share maps to books area');
  eq(S.canSee(legacy, 'tax', now), true, 'legacy tax share maps to tax area');
  eq(S.canSee(legacy, 'sales', now), false, 'legacy unshared sales stays hidden');
  eq(S.canSee(legacy, 'audit', now), true, 'legacy invite keeps audit visible to both sides');

  /* Unknown areas are dropped, never granted */
  const sneaky = Object.assign({}, invite, { areas: ['books', 'personal-finances', 'everything'] });
  eq(S.canSee(sneaky, 'personal-finances', now), false, 'personal finances are never an area');
  eq(S.normalizeScope(sneaky).areas.join(','), 'books', 'unknown areas dropped from scope');

  /* --- password strength guidance --- */
  eq(S.passwordStrength('short').acceptable, false, 'short password not acceptable');
  eq(S.passwordStrength('longenough').acceptable, true, '8+ chars acceptable');
  ok(S.passwordStrength('Correct-Horse-42!').score > S.passwordStrength('password').score,
     'mixed long password scores higher');

  console.log('All ' + n + ' security tests passed.');
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
