/* CINF CODE US — security layer (demo), v0.4
   The owner's data, guarded: only the owner and the invited accountant
   should ever see the business finances.

   What this module really does, in the browser, at zero cost:
   - Encrypted local vault: app data is stored only as AES-GCM-256
     ciphertext, key derived from the owner's password with
     PBKDF2-HMAC-SHA256 (600,000 iterations, random salt, fresh IV on
     every save). Without the password, storage holds nothing readable.
   - Two-step verification (TOTP, RFC 6238): a secret generated on the
     device, kept inside the encrypted vault, demanded at unlock when
     enabled. Honest limit: in this local demo the password decrypts
     first and the code gates the screen after; real 2FA is verified by
     the server before any session exists.
   - Invite scope: the invite defines the period and the areas the
     accountant may see; outside that scope the accountant screen shows
     nothing. Personal finances never enter the workspace at all.
   - Encrypted backup: export/import the whole workspace as ciphertext
     under a backup password.

   What the real product adds (see the Security section in the app and
   README): real accounts, end-to-end encryption where only owner and
   invited accountant hold keys and the server stores ciphertext it
   cannot read, a server-side append-only audit log, account 2FA and
   encrypted backups. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CinfSecurity = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PBKDF2_ITERATIONS = 600000; /* OWASP recommendation for PBKDF2-HMAC-SHA256 */
  var VAULT_VERSION = 1;

  function subtle() {
    var c = (typeof globalThis !== 'undefined' && globalThis.crypto) || null;
    if (!c || !c.subtle) throw new Error('WebCrypto is not available in this browser/context.');
    return c.subtle;
  }
  function randomBytes(n) {
    var bytes = new Uint8Array(n);
    globalThis.crypto.getRandomValues(bytes);
    return bytes;
  }
  function toB64(bytes) {
    var bin = '';
    var arr = new Uint8Array(bytes);
    for (var i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
    return btoa(bin);
  }
  function fromB64(b64) {
    var bin = atob(String(b64 || ''));
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }
  function utf8(str) { return new TextEncoder().encode(str); }
  function fromUtf8(buf) { return new TextDecoder().decode(buf); }

  /* ---------- encrypted vault: AES-GCM + PBKDF2 ---------- */

  function deriveKey(password, saltBytes, iterations) {
    return subtle().importKey('raw', utf8(String(password)), 'PBKDF2', false, ['deriveKey'])
      .then(function (material) {
        return subtle().deriveKey(
          { name: 'PBKDF2', salt: saltBytes, iterations: iterations, hash: 'SHA-256' },
          material,
          { name: 'AES-GCM', length: 256 },
          false,
          ['encrypt', 'decrypt']
        );
      });
  }

  /* Encrypt a JSON-serializable object under an already-derived key.
     A fresh random IV is used on every call. */
  function encryptWithKey(key, data) {
    var iv = randomBytes(12);
    return subtle().encrypt({ name: 'AES-GCM', iv: iv }, key, utf8(JSON.stringify(data)))
      .then(function (cipher) {
        return { iv: toB64(iv), data: toB64(cipher) };
      });
  }

  function decryptWithKey(key, sealed) {
    return subtle().decrypt(
      { name: 'AES-GCM', iv: fromB64(sealed.iv) }, key, fromB64(sealed.data)
    ).then(function (plain) {
      return JSON.parse(fromUtf8(plain));
    }, function () {
      throw new Error('wrong-password-or-corrupt');
    });
  }

  /* Create a fresh vault envelope for `data` under `password`.
     Returns { envelope, key } — keep the key in memory only, to re-seal
     on every save without asking for the password again. */
  function createVault(password, data, opts) {
    opts = opts || {};
    var iterations = opts.iterations || PBKDF2_ITERATIONS;
    var salt = randomBytes(16);
    return deriveKey(password, salt, iterations).then(function (key) {
      return encryptWithKey(key, data).then(function (sealed) {
        return {
          key: key,
          envelope: {
            v: VAULT_VERSION, kind: 'cinf-code-us-vault',
            kdf: 'PBKDF2-HMAC-SHA256', iterations: iterations,
            salt: toB64(salt), cipher: 'AES-GCM-256',
            iv: sealed.iv, data: sealed.data
          }
        };
      });
    });
  }

  /* Re-seal data into an existing envelope (same salt/iterations),
     fresh IV. The envelope metadata is preserved. */
  function resealVault(key, envelope, data) {
    return encryptWithKey(key, data).then(function (sealed) {
      var next = {};
      Object.keys(envelope).forEach(function (k) { next[k] = envelope[k]; });
      next.iv = sealed.iv;
      next.data = sealed.data;
      return next;
    });
  }

  /* Unlock an envelope with a password. Resolves { data, key }.
     Rejects with Error('wrong-password-or-corrupt') — AES-GCM
     authentication means a wrong password or tampered ciphertext
     never yields readable data. */
  function unlockVault(password, envelope) {
    if (!envelope || envelope.kind !== 'cinf-code-us-vault' ||
        !envelope.salt || !envelope.iv || !envelope.data) {
      return Promise.reject(new Error('not-a-vault'));
    }
    var iterations = envelope.iterations || PBKDF2_ITERATIONS;
    return deriveKey(password, fromB64(envelope.salt), iterations).then(function (key) {
      return decryptWithKey(key, envelope).then(function (data) {
        return { data: data, key: key };
      });
    });
  }

  /* ---------- encrypted backup export / import ---------- */

  function exportBackup(password, data, opts) {
    return createVault(password, data, opts).then(function (created) {
      var envelope = created.envelope;
      envelope.kind = 'cinf-code-us-backup';
      envelope.exportedAt = new Date().toISOString();
      return JSON.stringify(envelope, null, 2);
    });
  }

  function importBackup(password, text) {
    var envelope;
    try { envelope = JSON.parse(String(text || '')); } catch (e) {
      return Promise.reject(new Error('not-a-backup'));
    }
    if (!envelope || envelope.kind !== 'cinf-code-us-backup') {
      return Promise.reject(new Error('not-a-backup'));
    }
    envelope.kind = 'cinf-code-us-vault'; /* same sealing, different label */
    return unlockVault(password, envelope).then(function (unlocked) {
      return unlocked.data;
    });
  }

  /* ---------- TOTP two-step verification (RFC 6238) ---------- */

  var B32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

  function base32Encode(bytes) {
    var out = '', bits = 0, value = 0;
    for (var i = 0; i < bytes.length; i++) {
      value = (value << 8) | bytes[i];
      bits += 8;
      while (bits >= 5) {
        out += B32_ALPHABET[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    if (bits > 0) out += B32_ALPHABET[(value << (5 - bits)) & 31];
    return out;
  }

  function base32Decode(str) {
    var clean = String(str || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
    var out = [], bits = 0, value = 0;
    for (var i = 0; i < clean.length; i++) {
      value = (value << 5) | B32_ALPHABET.indexOf(clean[i]);
      bits += 5;
      if (bits >= 8) {
        out.push((value >>> (bits - 8)) & 255);
        bits -= 8;
      }
    }
    return new Uint8Array(out);
  }

  function generateTotpSecret() {
    return base32Encode(randomBytes(20)); /* 160-bit secret, RFC 4226 size */
  }

  function hotp(secretBytes, counter, digits) {
    var msg = new Uint8Array(8);
    var c = counter;
    for (var i = 7; i >= 0; i--) { msg[i] = c & 255; c = Math.floor(c / 256); }
    return subtle().importKey('raw', secretBytes, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
      .then(function (key) { return subtle().sign('HMAC', key, msg); })
      .then(function (sig) {
        var h = new Uint8Array(sig);
        var offset = h[h.length - 1] & 15;
        var binary = ((h[offset] & 127) << 24) | (h[offset + 1] << 16) |
          (h[offset + 2] << 8) | h[offset + 3];
        var mod = Math.pow(10, digits || 6);
        var code = String(binary % mod);
        while (code.length < (digits || 6)) code = '0' + code;
        return code;
      });
  }

  function totpCode(secretBase32, atMs, digits) {
    var counter = Math.floor((atMs == null ? Date.now() : atMs) / 30000);
    return hotp(base32Decode(secretBase32), counter, digits || 6);
  }

  /* Accept the current 30-second window plus one on each side, for
     clock drift — the usual authenticator-app tolerance. */
  function verifyTotp(secretBase32, code, atMs) {
    var clean = String(code || '').replace(/\s/g, '');
    if (!/^\d{6}$/.test(clean)) return Promise.resolve(false);
    var now = atMs == null ? Date.now() : atMs;
    var checks = [-30000, 0, 30000].map(function (delta) {
      return totpCode(secretBase32, now + delta, 6);
    });
    return Promise.all(checks).then(function (codes) {
      return codes.indexOf(clean) !== -1;
    });
  }

  function otpauthUrl(secretBase32, account, issuer) {
    var label = encodeURIComponent((issuer || 'CINF CODE US') + ':' + (account || 'owner'));
    return 'otpauth://totp/' + label +
      '?secret=' + encodeURIComponent(secretBase32) +
      '&issuer=' + encodeURIComponent(issuer || 'CINF CODE US') +
      '&digits=6&period=30';
  }

  /* ---------- invite scope: period + areas ---------- */

  /* Areas the owner can share. Personal finances are not an area and
     never enter the workspace — by design, not by setting. */
  var AREAS = ['books', 'tax', 'sales', 'payroll', 'checklist', 'audit'];
  var AREA_LABELS = {
    books: 'Books (dashboard, expense vault, deductions)',
    tax: 'Tax estimates & quarterly plan',
    sales: 'Sales tax & nexus',
    payroll: 'Payroll',
    checklist: 'Readiness checklist',
    audit: 'Audit trail'
  };

  function normalizeScope(invite) {
    if (!invite) return null;
    var areas = Array.isArray(invite.areas) ? invite.areas.filter(function (a) {
      return AREAS.indexOf(a) !== -1;
    }) : null;
    if (!areas) {
      /* Legacy invites (v0.2/v0.3) stored free-text share labels. */
      var shares = invite.shares || [];
      areas = [];
      if (shares.indexOf('books') !== -1) areas.push('books', 'checklist');
      if (shares.indexOf('tax estimates') !== -1) areas.push('tax');
      if (shares.indexOf('sales tax') !== -1) areas.push('sales');
      areas.push('audit'); /* the trail was always visible to both sides */
    }
    return {
      areas: areas,
      periodFrom: invite.periodFrom || null, /* 'YYYY-MM-DD' or null = open */
      periodTo: invite.periodTo || null
    };
  }

  function inviteStatus(invite, atMs) {
    if (!invite) return 'none';
    if (invite.revoked) return 'revoked';
    if (invite.expiresAt && (atMs == null ? Date.now() : atMs) > invite.expiresAt) return 'expired';
    return 'active';
  }

  /* May the accountant see `area` right now, under this invite? */
  function canSee(invite, area, atMs) {
    if (inviteStatus(invite, atMs) !== 'active') return false;
    var scope = normalizeScope(invite);
    return !!scope && scope.areas.indexOf(area) !== -1;
  }

  /* Is a dated record ('YYYY-MM-DD') inside the invited period?
     Open ends mean no bound on that side. Undated records stay visible
     only when the period is fully open. */
  function inPeriod(invite, dateStr) {
    var scope = normalizeScope(invite);
    if (!scope) return false;
    if (!scope.periodFrom && !scope.periodTo) return true;
    if (!dateStr) return false;
    var d = String(dateStr).slice(0, 10);
    if (scope.periodFrom && d < scope.periodFrom) return false;
    if (scope.periodTo && d > scope.periodTo) return false;
    return true;
  }

  function scopeSummary(invite) {
    var scope = normalizeScope(invite);
    if (!scope) return 'no invite';
    var areas = scope.areas.length
      ? scope.areas.map(function (a) { return AREA_LABELS[a]; }).join('; ')
      : 'no areas shared';
    var period = (scope.periodFrom || scope.periodTo)
      ? 'period ' + (scope.periodFrom || '…') + ' to ' + (scope.periodTo || '…')
      : 'whole tax year';
    return areas + ' · ' + period;
  }

  /* ---------- password strength (guidance only) ---------- */

  function passwordStrength(password) {
    var pw = String(password || '');
    var score = 0;
    if (pw.length >= 8) score++;
    if (pw.length >= 12) score++;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
    if (/\d/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    var labels = ['too short', 'weak', 'fair', 'good', 'strong', 'excellent'];
    return { score: score, label: labels[score], acceptable: pw.length >= 8 };
  }

  return {
    PBKDF2_ITERATIONS: PBKDF2_ITERATIONS,
    AREAS: AREAS,
    AREA_LABELS: AREA_LABELS,
    createVault: createVault,
    resealVault: resealVault,
    unlockVault: unlockVault,
    exportBackup: exportBackup,
    importBackup: importBackup,
    generateTotpSecret: generateTotpSecret,
    totpCode: totpCode,
    verifyTotp: verifyTotp,
    otpauthUrl: otpauthUrl,
    base32Encode: base32Encode,
    base32Decode: base32Decode,
    normalizeScope: normalizeScope,
    inviteStatus: inviteStatus,
    canSee: canSee,
    inPeriod: inPeriod,
    scopeSummary: scopeSummary,
    passwordStrength: passwordStrength
  };
});
