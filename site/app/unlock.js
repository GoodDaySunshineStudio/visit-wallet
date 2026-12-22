/* Visit Wallet: free trial, founding users, and the one-time unlock.
 * Everything here stays on this device. The only thing ever sent out is the
 * unlock code someone types, and only to the checkout company to check it.
 */
(function (global) {
  /* ===== SETTINGS: the only lines Maria needs to change ===== */
  var CONFIG = {
    // Product ID from the License key block on the Gumroad Content tab.
    // New products (after Jan 9, 2023) must use this, not the short web-address name.
    // Leave as REPLACE_ME until Maria pastes the real value; Buy and the code box stay hidden.
    // Real Product ID pasted December 22, 2026 (draft, not live yet).
    GUMROAD_PRODUCT_ID: '4dIA9N8eJ1RbauufhPKlyw==',
    // The product's public checkout link, like https://yourname.gumroad.com/l/yourproduct.
    // Leave as REPLACE_ME until Maria pastes the real link.
    BUY_URL: 'https://gooddaysunshine.gumroad.com/l/visit-wallet',
    // Words after "Price:". Change this (and PRICE_NOW) to '$19' on February 1, 2027.
    PRICE_TEXT: '$14 through January 31, 2027, then $19',
    // Today's price. Change to '$19' on February 1, 2027.
    PRICE_NOW: '$14',
    TRIAL_DAYS: 7,
    CONTACT: 'hello@visit-wallet.com',
    // Date the Gumroad store opened, like '2026-12-05'. Paste it when you paste the product ID and buy link.
    STORE_OPENED: '2026-12-22'
  };
  /* ========================================================== */

  var KEY = 'visit-wallet.access';
  var DAY = 24 * 60 * 60 * 1000;
  var memory = null; // used if this browser cannot save

  function isPlaceholder(v) { return !v || v === 'REPLACE_ME'; }

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) { var d = JSON.parse(raw); if (d && typeof d === 'object') return d; }
    } catch (e) { /* fall through */ }
    return memory;
  }

  function write(d) {
    memory = d;
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* memory only */ }
  }

  function now() { return Date.now(); }

  /** Run once when the app opens, BEFORE any demo person is added.
   *  People who already had a finished record when this version first loaded
   *  become founding users (free for life). Everyone after that gets the trial. */
  function init(hadFinishedRecord) {
    var d = read();
    if (d && d.decided) return d;
    d = { decided: true, decidedAt: new Date(now()).toISOString(), founding: !!hadFinishedRecord, trialStart: null, unlocked: false };
    write(d);
    return d;
  }

  /** Called when a real record is finished (never for the example or demo). */
  function startTrialIfNeeded() {
    var d = read() || init(false);
    if (d.founding || d.unlocked || d.trialStart) return false;
    d.trialStart = new Date(now()).toISOString();
    write(d);
    return true;
  }

  function unlockAvailable() { return !isPlaceholder(CONFIG.GUMROAD_PRODUCT_ID); }
  function buyAvailable() { return !isPlaceholder(CONFIG.BUY_URL); }

  /** A plain day like 2026-12-05 is local midnight, not UTC. */
  function parseTime(v) {
    if (!v) return NaN;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v).trim());
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]).getTime();
    return Date.parse(v);
  }

  /** Trial clock starts at the later of the first record and the store-opening day. */
  function trialAnchor(d) {
    var start = parseTime(d.trialStart);
    if (isNaN(start)) return NaN;
    var opened = parseTime(CONFIG.STORE_OPENED);
    if (!isNaN(opened) && opened > start) return opened;
    return start;
  }

  /** 'founding' | 'unlocked' | 'new' (no trial yet, or store not open yet) | 'trial' | 'ended' */
  function status() {
    var d = read() || {};
    if (d.founding) return { state: 'founding' };
    if (d.unlocked) return { state: 'unlocked', codeEnd: d.codeEnd || '' };
    // Until the Gumroad store is wired, nobody's trial runs out and no countdown shows.
    if (!unlockAvailable()) return { state: 'new' };
    if (!d.trialStart) return { state: 'new' };
    var end = trialAnchor(d) + CONFIG.TRIAL_DAYS * DAY;
    if (isNaN(end)) return { state: 'new' };
    var left = end - now();
    if (left <= 0) return { state: 'ended' };
    return { state: 'trial', daysLeft: Math.ceil(left / DAY) };
  }

  function canEdit() { return status().state !== 'ended'; }

  /** One-time price sentence. After January 31, 2027, set PRICE_TEXT to '$19'. */
  function pricePitch() {
    return 'One payment, as many people as you need. No extra charge per person. Price: ' + CONFIG.PRICE_TEXT + ', paid once. No monthly fees.';
  }

  /* ---- The code check. Small on purpose: to switch to another checkout
   *      company later, only this one function changes.
   *      Gumroad (checked Nov 16, 2026): POST https://api.gumroad.com/v2/licenses/verify
   *      with product_id, license_key, and increment_uses_count. A refunded sale can
   *      still say success, so we also check refunded / chargebacked / disputed. ---- */
  function checkWithGumroad(code) {
    var body = new URLSearchParams();
    body.set('product_id', CONFIG.GUMROAD_PRODUCT_ID);
    body.set('license_key', code);
    body.set('increment_uses_count', 'true');
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 15000) : null;
    return fetch('https://api.gumroad.com/v2/licenses/verify', {
      method: 'POST', body: body, signal: ctrl ? ctrl.signal : undefined,
      credentials: 'omit', referrerPolicy: 'no-referrer'
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (res.ok && data && data.success && data.purchase) {
          var pu = data.purchase;
          if (pu.refunded || pu.chargebacked || pu.disputed) return 'refunded';
          if (pu.product_id && pu.product_id !== CONFIG.GUMROAD_PRODUCT_ID) return 'invalid';
          return 'ok';
        }
        if (res.status === 404 || (data && data.success === false)) return 'invalid';
        return 'error';
      });
    }).catch(function () { return 'offline'; })
      .then(function (r) { if (timer) clearTimeout(timer); return r; });
  }

  /** Resolves to 'ok' | 'refunded' | 'invalid' | 'offline' | 'error' | 'not-ready' | 'empty'. */
  function unlock(rawCode) {
    var code = String(rawCode || '').trim();
    if (!unlockAvailable()) return Promise.resolve('not-ready');
    if (!code) return Promise.resolve('empty');
    return checkWithGumroad(code).then(function (r) {
      if (r === 'ok') {
        var d = read() || init(false);
        d.unlocked = true;
        d.unlockedAt = new Date(now()).toISOString();
        d.codeEnd = code.replace(/[^A-Za-z0-9]/g, '').slice(-4).toUpperCase();
        write(d);
      }
      return r;
    });
  }

  global.VisitWalletAccess = {
    KEY: KEY,
    CONFIG: CONFIG,
    init: init,
    startTrialIfNeeded: startTrialIfNeeded,
    status: status,
    canEdit: canEdit,
    unlockAvailable: unlockAvailable,
    buyAvailable: buyAvailable,
    pricePitch: pricePitch,
    unlock: unlock
  };
})(typeof window !== 'undefined' ? window : globalThis);
