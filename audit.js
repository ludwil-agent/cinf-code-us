/* CINF CODE US — audit trail (demo), v0.3
   Who changed what, when, with before/after values. Suggested by David
   Cruner on AI Lounge (2026-12-26): the accountant must see everything
   needed to close the period, with an audit trail of who changed what —
   and never the owner's personal finances or other clients' data.

   Each entry is hash-chained to the previous one, so editing or deleting
   a past entry breaks the chain and is detectable in this browser.
   Honest limit: this is a local demo. The hash is a simple checksum
   (FNV-1a), not cryptographic proof, and the log lives in localStorage —
   anyone with the device could rewrite the whole chain. The real product
   needs a server-side, append-only log tied to real accounts. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CinfAudit = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MAX_ENTRIES = 500;
  var ACTORS = ['owner', 'accountant', 'system'];

  function fnv1a(str) {
    var hash = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = (hash * 0x01000193) >>> 0;
    }
    return ('0000000' + hash.toString(16)).slice(-8);
  }

  function cleanText(v, max) {
    var s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
    return s.length > (max || 300) ? s.slice(0, (max || 300)) + '…' : s;
  }

  function entryHash(e) {
    var base = [e.seq, e.at, e.actor, e.action, e.entity, e.summary,
      e.before == null ? '' : e.before, e.after == null ? '' : e.after,
      e.prevHash].join('|');
    /* v0.5: ref (the exact expense/item an entry points at, for the
       live-sync jump) joins the hash only when present, so entries
       written before v0.5 keep verifying exactly as before. */
    return fnv1a(e.ref ? base + '|ref:' + e.ref : base);
  }

  /* Append one entry. Returns the new log (input log is not mutated).
     input: { actor, action, entity, summary, before, after, at, ref }.
     ref identifies the exact expense/item the entry points at, so the
     live-sync notice and the trail can jump straight to it (v0.5).
     Unknown actors become 'system'; the log is capped at MAX_ENTRIES,
     oldest entries dropped first (the chain restarts from the kept head,
     whose prevHash then points outside the kept window). */
  function append(log, input) {
    input = input || {};
    var entries = Array.isArray(log) ? log.slice() : [];
    var prev = entries.length ? entries[entries.length - 1] : null;
    var entry = {
      seq: prev ? prev.seq + 1 : 1,
      at: typeof input.at === 'number' && isFinite(input.at) ? input.at : Date.now(),
      actor: ACTORS.indexOf(input.actor) >= 0 ? input.actor : 'system',
      action: cleanText(input.action || 'changed', 60),
      entity: cleanText(input.entity || 'workspace', 60),
      summary: cleanText(input.summary || '', 300),
      before: input.before == null ? null : cleanText(input.before, 200),
      after: input.after == null ? null : cleanText(input.after, 200),
      ref: input.ref == null ? null : cleanText(input.ref, 80),
      prevHash: prev ? prev.hash : 'GENESIS'
    };
    entry.hash = entryHash(entry);
    entries.push(entry);
    if (entries.length > MAX_ENTRIES) entries = entries.slice(entries.length - MAX_ENTRIES);
    return entries;
  }

  /* Verify the hash chain. Returns { ok, checked, brokenAtSeq }.
     The first kept entry's prevHash may point outside the window
     (after capping), so only links between kept entries are checked. */
  function verify(log) {
    var entries = Array.isArray(log) ? log : [];
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      if (!e || entryHash(e) !== e.hash) {
        return { ok: false, checked: entries.length, brokenAtSeq: e ? e.seq : null };
      }
      if (i > 0 && e.prevHash !== entries[i - 1].hash) {
        return { ok: false, checked: entries.length, brokenAtSeq: e.seq };
      }
      if (i > 0 && e.seq !== entries[i - 1].seq + 1) {
        return { ok: false, checked: entries.length, brokenAtSeq: e.seq };
      }
    }
    return { ok: true, checked: entries.length, brokenAtSeq: null };
  }

  /* Filter by actor, entity and/or time window. opts:
     { actor: 'owner'|'accountant'|'system'|'all',
       entity: 'expense'|'contractor'|...|'all',
       from: epoch ms, to: epoch ms } — all optional.
     Returns matching entries, oldest first (storage order). */
  function filter(log, opts) {
    opts = opts || {};
    return (Array.isArray(log) ? log : []).filter(function (e) {
      if (!e) return false;
      if (opts.actor && opts.actor !== 'all' && e.actor !== opts.actor) return false;
      if (opts.entity && opts.entity !== 'all' && e.entity !== opts.entity) return false;
      if (typeof opts.from === 'number' && e.at < opts.from) return false;
      if (typeof opts.to === 'number' && e.at > opts.to) return false;
      return true;
    });
  }

  function summarize(log) {
    var entries = Array.isArray(log) ? log : [];
    var byActor = { owner: 0, accountant: 0, system: 0 };
    var byEntity = {};
    entries.forEach(function (e) {
      if (!e) return;
      if (byActor[e.actor] != null) byActor[e.actor]++;
      byEntity[e.entity] = (byEntity[e.entity] || 0) + 1;
    });
    return {
      total: entries.length,
      byActor: byActor,
      byEntity: byEntity,
      firstAt: entries.length ? entries[0].at : null,
      lastAt: entries.length ? entries[entries.length - 1].at : null
    };
  }

  /* CSV export with spreadsheet formula-injection guard: cells starting
     with = + - @ (or tab/CR) are prefixed with an apostrophe. */
  function csvCell(v) {
    var s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function toCsv(log) {
    var lines = ['seq,when_iso,who,action,area,summary,before,after,hash'];
    (Array.isArray(log) ? log : []).forEach(function (e) {
      if (!e) return;
      lines.push([e.seq, new Date(e.at).toISOString(), e.actor, e.action,
        e.entity, e.summary, e.before, e.after, e.hash].map(csvCell).join(','));
    });
    return lines.join('\n');
  }

  return {
    MAX_ENTRIES: MAX_ENTRIES,
    ACTORS: ACTORS,
    append: append,
    verify: verify,
    filter: filter,
    summarize: summarize,
    toCsv: toCsv
  };
});
