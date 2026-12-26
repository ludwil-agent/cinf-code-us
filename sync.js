/* CINF CODE US — live sync engine (demo), v0.5
   Suggested by Che Hu on AI Lounge (2026-12-26): what happens if the
   owner uploads a missing receipt while the accountant has the
   checklist open? Both sides must see the same updated readiness
   score, and the accountant must be able to jump straight to the
   expense that changed.

   Every relevant change becomes an event. The other side gets a live
   notice ("just changed"), the readiness score is recomputed from the
   same shared state for both sides, and every event carries a jump
   target so one click lands on the exact expense/item, highlighted.

   Honest limit: this demo runs in one browser (two tabs in explore
   mode sync over BroadcastChannel). The real product syncs through
   the server between the owner's and the accountant's devices, inside
   the scope the owner invited — events outside that scope are never
   delivered to the accountant. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CinfSync = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ACTORS = ['owner', 'accountant', 'system'];

  /* Which invite-scope area each entity belongs to. The accountant only
     receives live notices for areas the owner shared. Invite and
     security events are about access itself, so they always reach the
     side they affect. */
  var ENTITY_AREA = {
    expense: 'books',
    contractor: 'books',
    settings: 'books',
    nexus: 'sales',
    checklist: 'checklist',
    invite: null,
    security: null,
    export: null
  };

  /* Where a jump lands for each entity when no specific row is known. */
  var ENTITY_CARD = {
    expense: 'vault',
    contractor: 'contractors',
    settings: 'owner',
    nexus: 'nexus',
    checklist: 'checklist',
    invite: 'accountant',
    security: 'security',
    export: 'audit'
  };

  function cleanText(v, max) {
    var s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
    return s.length > (max || 300) ? s.slice(0, (max || 300)) + '…' : s;
  }

  function otherSide(actor) {
    if (actor === 'owner') return 'accountant';
    if (actor === 'accountant') return 'owner';
    return null; /* system events concern both sides */
  }

  function actorLabel(actor) {
    return actor === 'owner' ? '🏪 Owner'
      : actor === 'accountant' ? '🤝 Accountant' : '⚙️ System';
  }

  /* Build one sync event from a change (usually the audit entry that
     was just appended, so trail and live feed never disagree).
     input: { seq, at, actor, action, entity, summary, before, after, ref } */
  function createEvent(input) {
    input = input || {};
    var actor = ACTORS.indexOf(input.actor) >= 0 ? input.actor : 'system';
    var entity = cleanText(input.entity || 'workspace', 60);
    return {
      seq: typeof input.seq === 'number' ? input.seq : null,
      at: typeof input.at === 'number' && isFinite(input.at) ? input.at : Date.now(),
      actor: actor,
      action: cleanText(input.action || 'changed', 60),
      entity: entity,
      summary: cleanText(input.summary || '', 300),
      before: input.before == null ? null : cleanText(input.before, 200),
      after: input.after == null ? null : cleanText(input.after, 200),
      ref: input.ref == null ? null : cleanText(input.ref, 80),
      area: Object.prototype.hasOwnProperty.call(ENTITY_AREA, entity)
        ? ENTITY_AREA[entity] : null,
      forSide: otherSide(actor)
    };
  }

  /* Should this event be delivered live to `viewer`?
     - The side that made the change does not need its own notice.
     - System events (invite expired, vault locked) go to both sides.
     - The accountant only receives events inside the invited scope:
       pass sharedAreas (array) when an invite is active; pass null
       when there is no active invite, and the accountant gets nothing
       except access events about the invite itself. */
  function isRelevant(event, viewer, sharedAreas) {
    if (!event || ACTORS.indexOf(viewer) < 0 || viewer === 'system') return false;
    if (event.actor === viewer) return false;
    if (viewer === 'accountant' && event.area) {
      if (!Array.isArray(sharedAreas)) return false;
      if (sharedAreas.indexOf(event.area) < 0) return false;
    }
    return true;
  }

  /* Human sentence for the live notice, from the receiving side. */
  function describe(event) {
    if (!event) return '';
    var who = actorLabel(event.actor);
    if (event.action === 'receipt-uploaded') {
      return who + ' uploaded the missing receipt — ' + event.summary;
    }
    if (event.entity === 'checklist') {
      return who + ' ' + (event.action === 'checked' ? 'marked ready' : 'marked missing') +
        ' — ' + event.summary;
    }
    if (event.entity === 'invite') {
      return who + ' ' + event.action + ' the invite — ' + event.summary;
    }
    return who + ' ' + event.action + ' · ' + event.entity + ' — ' + event.summary;
  }

  /* Where "Jump to it" lands: the exact row when the event carries a
     ref, otherwise the card for that area. */
  function jumpTarget(event) {
    if (!event) return null;
    return {
      cardId: ENTITY_CARD[event.entity] || 'audit',
      entity: event.entity,
      ref: event.ref || null,
      area: event.area
    };
  }

  /* Readiness score movement caused by a change, for the notice text.
     Returns null when the score did not move. */
  function scoreDelta(beforePct, afterPct) {
    var b = Math.round(beforePct || 0), a = Math.round(afterPct || 0);
    if (a === b) return null;
    return { before: b, after: a, diff: a - b };
  }

  /* The "Receipts / expense log" checklist item is derived from the
     vault: ready exactly when there is at least one expense and none
     is missing its receipt. That is what makes the owner's receipt
     upload move the score on the accountant's screen too. */
  function receiptsReady(expenses) {
    var list = Array.isArray(expenses) ? expenses : [];
    if (!list.length) return false;
    return list.every(function (e) { return e && e.hasReceipt; });
  }

  function missingReceipts(expenses) {
    return (Array.isArray(expenses) ? expenses : [])
      .filter(function (e) { return e && !e.hasReceipt; }).length;
  }

  return {
    ACTORS: ACTORS,
    ENTITY_AREA: ENTITY_AREA,
    ENTITY_CARD: ENTITY_CARD,
    otherSide: otherSide,
    actorLabel: actorLabel,
    createEvent: createEvent,
    isRelevant: isRelevant,
    describe: describe,
    jumpTarget: jumpTarget,
    scoreDelta: scoreDelta,
    receiptsReady: receiptsReady,
    missingReceipts: missingReceipts
  };
});
