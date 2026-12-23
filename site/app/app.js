/* Visit Wallet MVP.1 — locked screens + local persistence. No cloud. */
var wallet = VisitWalletStore.empty();
var pending = { open: '', visitLine: '', nextAppointment: null, file: null };
var setupRole = 'patient';
var medsReturnTo = 'master';
var medsDraft = [];
var pharmacyDraft = [];
var listEditKey = '';
var listEditDraft = [];
var listEditReplaceIdx = -1;
var exampleMode = false;
// Multi-person: which person on this device is open, and who was open
// before "Add a person" (so Back can return to them).
var walletId = null;
var addPersonReturnId = null;

var LIST_EDIT_META = {
  allergies: {
    title: 'Allergies',
    sub: 'Add one allergy at a time',
    label: 'Allergy',
    placeholder: 'e.g. Penicillin (rash)',
    empty: 'No allergies yet',
    openStyle: false
  },
  problems: {
    title: 'Active Problems',
    sub: 'Add one problem at a time',
    label: 'Problem',
    placeholder: 'e.g. Type 2 diabetes',
    empty: 'No problems yet',
    openStyle: false
  },
  pastConditions: {
    title: 'Past / resolved conditions',
    sub: 'Conditions that are resolved or no longer active',
    label: 'Past / resolved condition',
    placeholder: 'e.g. Lymphoma – resolved',
    empty: 'None listed yet',
    openStyle: false
  },
  openItems: {
    title: 'Things still waiting.',
    sub: 'Things still unclear or not confirmed',
    label: 'Thing still waiting',
    placeholder: 'e.g. Urology referral – waiting on results',
    empty: 'Nothing still waiting',
    openStyle: true
  },
  specialists: {
    title: 'Key Specialists & Procedures',
    sub: 'Add one specialist or procedure at a time',
    label: 'Specialist or procedure',
    placeholder: 'e.g. Urology – Dr. Chen – last seen 07/28/2026',
    empty: 'None listed yet',
    openStyle: false
  },
  labs: {
    title: 'Recent Key Labs',
    sub: 'Add one lab result at a time',
    label: 'Lab result',
    placeholder: 'e.g. 08/05/2026 – A1c 7.1%',
    empty: 'No labs yet',
    openStyle: false
  },
  shots: {
    title: 'Shots',
    sub: 'Add one shot at a time. Every box is optional.',
    label: 'What shot (optional)',
    placeholder: 'e.g. Tetanus',
    empty: 'No shots yet',
    openStyle: false
  },
  imaging: {
    title: 'Imaging / Scans',
    sub: 'Add one imaging line at a time',
    label: 'Imaging / scan',
    placeholder: 'e.g. 07/18/2026 – MRI left ankle',
    empty: 'No imaging yet',
    openStyle: false
  },
  visits: {
    title: 'Recent Visits',
    sub: 'Add or edit one visit line at a time',
    label: 'Visit',
    placeholder: 'e.g. 09/10/2026 – Cardiology · Dr. Lee – meds adjusted',
    empty: 'No visits yet',
    openStyle: false
  }
};

function show(id) {
  document.querySelectorAll('.screen').forEach(function (el) { el.classList.remove('active'); });
  document.getElementById(id).classList.add('active');
  window.scrollTo(0, 0);
}

function showToast(msg) {
  var t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg || '';
  t.style.display = 'block';
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(function () { t.style.display = 'none'; }, 3200);
}

function soon() {
  showToast('Coming next — not built yet');
}

function persist() {
  if (exampleMode) {
    // Example (Daisy) must never write to localStorage.
    return true;
  }
  var ok = VisitWalletStore.saveActive(wallet, walletId);
  if (!walletId) walletId = VisitWalletStore.getActiveId();
  var banner = document.getElementById('storage-banner');
  if (banner) banner.hidden = ok;
  return ok;
}

function updateExampleBanners() {
  document.querySelectorAll('.example-banner').forEach(function (el) {
    el.hidden = !exampleMode;
  });
  var backup = document.getElementById('home-backup');
  if (backup) backup.hidden = !!exampleMode;
  var recordOpen = document.getElementById('record-open');
  if (recordOpen) recordOpen.hidden = !!exampleMode;
}

/* ---- People on this device (multi-wallet) ---- */

function personLabel(w) {
  return VisitWalletStore.displayName(w);
}

function possessive(label) {
  return label + '\u2019s';
}

/** "Mary's record", or "the record for Mary B. · Tuesdays" when the label has a note or birth year. */
function recordOf(label) {
  return label.indexOf(' \u00b7 ') >= 0 ? 'the record for ' + label : possessive(label) + ' record';
}
/** "Mary's information", or "the information for Mary B. · Tuesdays". */
function infoOf(label) {
  return label.indexOf(' \u00b7 ') >= 0 ? 'the information for ' + label : possessive(label) + ' information';
}

/** Name used to tell people apart (Home line, Whose record? and, since v19, Start over). */
function pickerLabel(id, w) {
  return VisitWalletStore.pickLabelFor(id, w);
}

/* ---- Free trial, founding users and the unlock (v19) ---- */

var accessReturnTo = null;

function isRealPerson(id) {
  return !exampleMode && id && id !== 'demo-maggie';
}

function renderAccessLine() {
  var el = document.getElementById('access-line');
  if (!el) return;
  el.textContent = '';
  var st = VisitWalletAccess.status();
  var text = '';
  var linkLabel = '';
  if (st.state === 'trial') {
    text = st.daysLeft <= 1 ? 'Free trial: last day' : 'Free trial: ' + st.daysLeft + ' days left';
    linkLabel = 'Buy or enter code';
  } else if (st.state === 'ended') {
    text = 'Free trial ended \u00b7 Your records are safe';
    linkLabel = 'Buy or enter code';
  } else if (st.state === 'founding') {
    text = 'Founding user \u00b7 free for life. Thank you!';
  }
  el.hidden = !text || !!exampleMode;
  if (!text) return;
  el.appendChild(document.createTextNode(text));
  // "I have a code" only shows once unlocking actually works (Gumroad set up), like Welcome.
  if (linkLabel && VisitWalletAccess.unlockAvailable()) {
    el.appendChild(document.createTextNode(' \u00b7 '));
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'link-btn';
    b.textContent = linkLabel;
    b.onclick = openUnlock;
    el.appendChild(b);
  }
}

function fillPriceText() {
  var pitch = VisitWalletAccess.pricePitch();
  document.querySelectorAll('[data-price-pitch]').forEach(function (el) {
    el.textContent = pitch;
  });
  document.querySelectorAll('[data-price]').forEach(function (el) {
    el.textContent = VisitWalletAccess.CONFIG.PRICE_TEXT + '.';
  });
  document.querySelectorAll('[data-price-now]').forEach(function (el) {
    el.textContent = VisitWalletAccess.CONFIG.PRICE_NOW;
  });
}

function rememberReturn() {
  var cur = document.querySelector('.screen.active');
  var id = cur && cur.id;
  if (id && id !== 'unlock' && id !== 'trial-ended') accessReturnTo = id;
}

/** Adding and editing pause after the trial. Viewing, printing and copies never do. */
function needsUnlock() {
  if (exampleMode || VisitWalletAccess.canEdit()) return false;
  rememberReturn();
  fillPriceText();
  renderTrialEnded();
  show('trial-ended');
  return true;
}

/** Trial-ended card: only offer what actually works today. Before Gumroad is set up,
 *  no code button, no price pitch; just calm read-only wording. */
function renderTrialEnded() {
  var canCode = VisitWalletAccess.unlockAvailable();
  var canBuy = VisitWalletAccess.buyAvailable();
  var offer = canCode || canBuy;
  document.querySelectorAll('#trial-ended .te-offer').forEach(function (el) { el.hidden = !offer; });
  var paused = document.getElementById('te-paused');
  if (paused) paused.hidden = offer;
  var code = document.getElementById('te-code');
  if (code) code.hidden = !canCode;
  if (code) code.className = canBuy ? 'secondary-btn' : 'primary-btn';
  var buyWrap = document.getElementById('te-buy-wrap');
  if (buyWrap) buyWrap.hidden = !canBuy;
  var buy = document.getElementById('te-buy');
  if (buy && canBuy) buy.href = VisitWalletAccess.CONFIG.BUY_URL;
  var back = document.getElementById('te-back');
  if (back) back.className = offer ? 'secondary-btn' : 'primary-btn';
}

function leaveAccessScreen() {
  var back = accessReturnTo;
  accessReturnTo = null;
  renderAll();
  if (back && document.getElementById(back) && back !== 'setup-who' && back !== 'setup-form' && back !== 'setup-quick') show(back);
  else show(wallet && wallet.setupComplete && !exampleMode ? 'home' : 'welcome');
}

function setUnlockMessage(text, kind) {
  var m = document.getElementById('unlock-message');
  if (!m) return;
  m.textContent = text || '';
  m.className = 'unlock-message' + (kind ? ' is-' + kind : '');
}

function renderUnlock() {
  var st = VisitWalletAccess.status();
  fillPriceText();
  var status = '';
  // While the store is not open, status() is 'new' and no countdown or ended line should appear.
  if (!VisitWalletAccess.unlockAvailable()) status = 'Visit Wallet';
  else if (st.state === 'trial') status = st.daysLeft <= 1 ? 'Free trial: last day' : 'Free trial: ' + st.daysLeft + ' days left';
  else if (st.state === 'ended') status = 'Free trial ended \u00b7 your records are safe';
  else if (st.state === 'new') status = 'Free for 7 days after your first record';
  else status = 'Visit Wallet';
  setText('unlock-status', status);
  var founding = st.state === 'founding';
  var done = st.state === 'unlocked';
  document.getElementById('unlock-founding').hidden = !founding;
  document.getElementById('unlock-done').hidden = !done;
  document.getElementById('unlock-offer').hidden = founding || done;
  setText('unlock-done-code', st.codeEnd ? 'Code ending in ' + st.codeEnd + '.' : '');
  var ready = VisitWalletAccess.unlockAvailable();
  document.getElementById('unlock-not-ready').hidden = ready;
  document.getElementById('unlock-form').hidden = !ready;
  var canBuy = VisitWalletAccess.buyAvailable();
  var buyWrap = document.getElementById('unlock-buy-wrap');
  if (buyWrap) buyWrap.hidden = !canBuy;
  var buy = document.getElementById('unlock-buy');
  if (buy && canBuy) buy.href = VisitWalletAccess.CONFIG.BUY_URL;
}

function openUnlock() {
  rememberReturn();
  setUnlockMessage('', '');
  renderUnlock();
  show('unlock');
}

function checkUnlockCode() {
  var input = document.getElementById('unlock-code');
  var btn = document.getElementById('unlock-check');
  var code = input ? input.value : '';
  if (btn) btn.disabled = true;
  setUnlockMessage('Checking your code\u2026', '');
  VisitWalletAccess.unlock(code).then(function (r) {
    if (btn) btn.disabled = false;
    var contact = VisitWalletAccess.CONFIG.CONTACT;
    if (r === 'ok') {
      if (input) input.value = '';
      renderUnlock();
      renderAccessLine();
      showToast('Unlocked. Thank you!');
      return;
    }
    var msg = {
      'not-ready': 'Unlocking isn\u2019t available yet. Your records are not affected.',
      empty: 'Please type the code from your receipt email.',
      invalid: 'We couldn\u2019t find that code. Please check it against your receipt email and try again.',
      refunded: 'After a refund, an unlock code stops working, so this code can\u2019t unlock this phone or tablet. If that seems wrong, write to ' + contact + '.',
      offline: 'We couldn\u2019t reach the internet to check your code. Please try again when you\u2019re connected. Your records are safe.',
      error: 'Something went wrong while checking. Please try again in a few minutes, or write to ' + contact + '.'
    }[r] || 'Please try again.';
    setUnlockMessage(msg, 'problem');
  });
}

function renderRecordOpen() {
  setText('record-open-name', pickerLabel(walletId, wallet));
  // Smart button: one person on this device -> "Add a person";
  // two or more -> "Switch" (opens the Whose record? list).
  var btn = document.getElementById('record-open-btn');
  if (btn) {
    var many = completePeople().length >= 2;
    btn.textContent = many ? 'Switch' : 'Add a person';
    btn.setAttribute('data-mode', many ? 'switch' : 'add');
  }
}

function homePersonButton() {
  if (exampleMode) return;
  if (completePeople().length >= 2) openSwitch();
  else addPersonFlow();
}

function openWallet(id) {
  var w = VisitWalletStore.getWallet(id);
  if (!w) return false;
  exampleMode = false;
  VisitWalletStore.setActive(id);
  walletId = id;
  wallet = w;
  addPersonReturnId = null;
  renderAll();
  show('home');
  return true;
}

function completePeople() {
  return VisitWalletStore.listWallets().filter(function (p) { return p.setupComplete; });
}

function openSwitch() {
  if (exampleMode) return;
  var list = document.getElementById('switch-list');
  if (list) {
    list.textContent = '';
    completePeople().forEach(function (p) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice' + (p.id === walletId ? ' selected' : '');
      btn.appendChild(document.createTextNode(p.pickLabel));
      var small = document.createElement('small');
      var bits = [];
      if (p.name && p.name !== p.label) bits.push(p.name);
      if (p.dob) bits.push('DOB ' + p.dob);
      if (p.id === walletId) bits.push('Open now');
      small.textContent = bits.join(' \u00b7 ') || 'Tap to open';
      btn.appendChild(small);
      btn.onclick = function () {
        openWallet(p.id);
        showToast('Record open: ' + p.pickLabel);
      };
      list.appendChild(btn);
    });
  }
  show('switch');
}

function resetSetupForm() {
  ['s-name', 's-pref', 's-note', 's-dob', 's-phone', 's-address', 's-actor', 's-actor-phone', 's-rel',
    's-ec', 's-ec-rel', 's-ec-phone', 's-ins', 's-ins-id', 's-pharm', 's-pharm-phone', 's-allergies'
  ].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.value = '';
  });
  var no = document.querySelector('input[name="invite"][value="no"]');
  if (no) no.checked = true;
  medsDraft = [];
}

function beginNewPerson() {
  exampleMode = false;
  // Drop any half-finished blank person first; finished people are never touched.
  VisitWalletStore.pruneIncomplete();
  var added = VisitWalletStore.addPerson();
  walletId = added.id;
  wallet = added.wallet;
  resetSetupForm();
  renderAll();
  show('setup-who');
}

function addPersonFlow() {
  if (needsUnlock()) return;
  if (exampleMode) return;
  addPersonReturnId = walletId;
  beginNewPerson();
}

function cancelAddPerson() {
  var back = addPersonReturnId;
  addPersonReturnId = null;
  if (walletId && wallet && !wallet.setupComplete) {
    VisitWalletStore.removeWallet(walletId);
  }
  if (back && openWallet(back)) return;
  var people = completePeople();
  if (people.length && openWallet(people[0].id)) return;
  walletId = null;
  wallet = VisitWalletStore.empty();
  renderAll();
  show('welcome');
}

function startExample() {
  var existing = VisitWalletStore.getActive();
  if (VisitWalletStore.hasCompleteWallet()) {
    // Never replace a real wallet with Daisy.
    exampleMode = false;
    if (!existing.setupComplete) {
      walletId = completePeople()[0].id;
      existing = VisitWalletStore.getWallet(walletId);
      VisitWalletStore.setActive(walletId);
    } else {
      walletId = VisitWalletStore.getActiveId();
    }
    wallet = existing;
    renderAll();
    show('home');
    return;
  }
  exampleMode = true;
  wallet = VisitWalletStore.daisy();
  // Do not call persist() — Daisy stays in memory only.
  renderAll();
  show('packet');
}

function exitExample() {
  exampleMode = false;
  // Drop Daisy from memory; never leave sample data in the live wallet.
  walletId = VisitWalletStore.getActiveId();
  wallet = VisitWalletStore.getActive();
  if (wallet.setupComplete) {
    renderAll();
    show('home');
    return;
  }
  renderAll();
  show('welcome');
}

function startMyRecord() {
  if (needsUnlock()) return;
  // Always begin a blank wallet — never carry Daisy or leftover sample data.
  // Never erases other people on this device.
  addPersonReturnId = null;
  beginNewPerson();
}

function backFromSetupWho() {
  if (exampleMode) {
    exitExample();
    return;
  }
  if (addPersonReturnId || VisitWalletStore.hasCompleteWallet()) {
    cancelAddPerson();
    return;
  }
  show('welcome');
}

function formatDOB(iso) {
  if (!iso) return '';
  var p = iso.split('-');
  if (p.length !== 3) return iso;
  return p[1] + '/' + p[2] + '/' + p[0];
}

function formatVisitDate(iso) {
  if (!iso) return '';
  return formatDOB(iso) || iso;
}

function formatPlainDate(iso) {
  if (!iso) return '';
  var p = String(iso).split('-');
  if (p.length !== 3) return iso;
  var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var mi = parseInt(p[1], 10) - 1;
  var day = parseInt(p[2], 10);
  if (mi < 0 || mi > 11 || !day) return iso;
  return months[mi] + ' ' + day + ', ' + p[0];
}

function nextAppointmentLine(next) {
  next = next || {};
  var dateLabel = formatPlainDate(next.date);
  var who = (next.who || '').trim();
  if (!dateLabel && !who) return '';
  if (dateLabel && who) return 'Next: ' + dateLabel + ' — ' + who;
  if (dateLabel) return 'Next: ' + dateLabel;
  return 'Next: ' + who;
}

function buildVisitLine(date, provider, specialty, changed) {
  var dateLabel = formatVisitDate(date);
  var whoParts = [];
  if (specialty) whoParts.push(specialty);
  if (provider) whoParts.push(provider);
  var who = whoParts.join(' · ');
  var note = (changed || '').trim();
  var parts = [];
  if (dateLabel) parts.push(dateLabel);
  if (who) parts.push(who);
  if (note) parts.push(note);
  else if (!who) parts.push('Visit recorded');
  return parts.join(' – ');
}

/* Strip legacy "Provider TBD" and tidy leftover dashes for display. */
function sanitizeVisitDisplayLine(line) {
  var s = String(line == null ? '' : line);
  s = s.replace(/\bProvider\s+TBD\b/gi, '');
  s = s.replace(/\s*[–—-]\s*[–—-]\s*/g, ' – ');
  s = s.replace(/^\s*[–—-]\s*/, '');
  s = s.replace(/\s*[–—-]\s*$/, '');
  s = s.replace(/\s{2,}/g, ' ').trim();
  return s;
}

function todayPrepared() {
  var d = new Date();
  var mm = String(d.getMonth() + 1).padStart(2, '0');
  var dd = String(d.getDate()).padStart(2, '0');
  return mm + '/' + dd + '/' + d.getFullYear();
}

function formatUpdated(iso) {
  if (!iso) return '';
  var d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  var mm = String(d.getMonth() + 1).padStart(2, '0');
  var dd = String(d.getDate()).padStart(2, '0');
  return mm + '/' + dd + '/' + d.getFullYear();
}

function formatPhone(value) {
  return VisitWalletStore.formatPhone(value);
}

function emergencyDisplay(patient) {
  var p = patient || {};
  var parts = [];
  if (p.emergencyName) parts.push(p.emergencyName);
  if (p.emergencyRelationship) parts.push(p.emergencyRelationship);
  if (p.emergencyPhone) parts.push(p.emergencyPhone);
  if (parts.length) return parts.join(' · ');
  return p.emergency || '';
}

function setText(id, text) {
  var el = document.getElementById(id);
  if (el) el.textContent = text == null ? '' : text;
}

/* ---- Shots (v22): a plain list. No schedule, no reminders, no advice. ---- */
var MONTHS = ['january','february','march','april','may','june','july','august','september','october','november','december'];

function shotLine(s) {
  if (!s) return '';
  if (typeof s === 'string') return s;
  return [s.what, s.date, s.note].filter(function (x) { return x && String(x).trim(); }).join(' – ');
}

/** Sort key from a partial date: "August 2026", "08/2026", "2019", "8/5/2026". 0 = unknown. */
function shotDateKey(d) {
  var t = String(d || '').toLowerCase();
  var y = t.match(/(19|20)\d\d/);
  if (!y) return 0;
  var m = 0;
  for (var i = 0; i < 12; i++) { if (t.indexOf(MONTHS[i].slice(0, 3)) >= 0) { m = i + 1; break; } }
  if (!m) { var n = t.match(/^\s*(\d{1,2})[\/\-.]/); if (n && +n[1] >= 1 && +n[1] <= 12) m = +n[1]; }
  return +y[0] * 100 + m;
}

/** The one shot for the Doctor Packet: newest dated one, else the last one added. */
function packetShot(list) {
  var shots = (list || []).filter(function (s) { return s && (s.what || s.date); });
  if (!shots.length) return null;
  var best = null, bestKey = 0;
  shots.forEach(function (s) { var k = shotDateKey(s.date); if (k > bestKey) { best = s; bestKey = k; } });
  return best || shots[shots.length - 1];
}

function shotPacketLine(list) {
  var s = packetShot(list);
  if (!s) return '';
  // v23: the shot name prints exactly as typed ("Tdap", "Shingrix", "flu").
  var what = String(s.what || '').trim();
  var when = String(s.date || '').trim();
  var known = shotHasYear(when);
  if (what && known) return 'Last ' + what + ': ' + when + '.';
  // No year in "when" (blank, "not sure", "a while ago"): say the date is not known.
  // Only the first letter is raised, because the name starts the sentence.
  if (what) return what.charAt(0).toUpperCase() + what.slice(1) + ' (date not known).';
  if (known) return 'Last shot: ' + when + '.';
  return 'Shot listed (date not known).';
}

/** True when "when" has a year we can recognise: "2019", "August 2026", "8/5/26", "Aug '24". */
function shotHasYear(d) {
  var t = String(d || '');
  return /(^|\D)(19|20)\d\d(\D|$)/.test(t) || /\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d\d(\D|$)/.test(t) || /['\u2019]\d\d(\D|$)/.test(t);
}

function renderShots() {
  fillList('mr-shots', (wallet.shots || []).map(shotLine));
  var lineText = shotPacketLine(wallet.shots);
  var wrap = document.getElementById('pkt-shot-wrap');
  if (wrap) wrap.hidden = !lineText;
  setText('pkt-shot', lineText);
}

function fillList(id, items, displayFn) {
  var ul = document.getElementById(id);
  if (!ul) return;
  ul.textContent = '';
  var list = items || [];
  if (!list.length) {
    var empty = document.createElement('li');
    empty.textContent = 'None listed';
    ul.appendChild(empty);
    return;
  }
  for (var i = 0; i < list.length; i++) {
    var li = document.createElement('li');
    var raw = list[i];
    li.textContent = displayFn ? displayFn(raw) : raw;
    ul.appendChild(li);
  }
}

function joinDots(items) {
  if (!items || !items.length) return 'None listed';
  return items.join(' · ');
}

function ensureInsurance() {
  wallet.insurance = VisitWalletStore.normalizeInsurance(wallet.insurance);
  return wallet.insurance;
}

function insuranceSlotLine(slot, label) {
  if (!slot) return '';
  var bits = [];
  if (slot.plan) bits.push(slot.plan);
  if (slot.id) bits.push('ID: ' + slot.id);
  if (slot.group) bits.push('Group: ' + slot.group);
  if (slot.phone) bits.push(slot.phone);
  if (!bits.length) return '';
  return (label ? label + ': ' : '') + bits.join(' · ');
}

function insurancePacketLine() {
  var ins = ensureInsurance();
  var lines = [];
  var p = insuranceSlotLine(ins.primary, 'Primary');
  var s = insuranceSlotLine(ins.secondary, 'Secondary');
  if (p) lines.push(p);
  if (s) lines.push(s);
  return lines.length ? lines.join('\n') : 'None listed';
}

function pharmacyPacketLine() {
  var list = wallet.pharmacies || [];
  if (!list.length) return 'None listed';
  var p = list[0];
  return [p.name, p.phone].filter(Boolean).join(' · ') || 'None listed';
}

function preparedLine() {
  var source = 'Source documents available on request';
  if (wallet.role === 'patient') {
    var self = wallet.patient.pref || wallet.patient.name || 'Patient';
    return 'Prepared by ' + self + ' · ' + source;
  }
  var actor = (wallet.actor && wallet.actor.name) ? wallet.actor.name : 'Caregiver';
  var rel = wallet.actor && wallet.actor.relationship;
  var label = rel ? actor + ' (' + rel + ')' : actor + ' (caregiver)';
  return 'Prepared by ' + label + ' · ' + source;
}

function listLines(items) {
  if (!items || !items.length) return ['None listed'];
  return items.slice();
}

function buildPacketText() {
  ensureInsurance();
  var lines = [];
  lines.push('Give this page to the doctor.');
  lines.push('Patient-controlled record · For appointment use');
  lines.push('');

  lines.push('Patient');
  lines.push(wallet.patient.name || 'Patient');
  var metaParts = [];
  if (wallet.patient.pref) metaParts.push('Preferred: ' + wallet.patient.pref);
  if (wallet.patient.dob) metaParts.push('DOB ' + wallet.patient.dob);
  if (wallet.patient.phone) metaParts.push(wallet.patient.phone);
  if (metaParts.length) lines.push(metaParts.join(' · '));
  lines.push('Prepared ' + todayPrepared());
  lines.push('');

  lines.push('Insurance');
  var ins = ensureInsurance();
  var pIns = insuranceSlotLine(ins.primary, 'Primary');
  var sIns = insuranceSlotLine(ins.secondary, 'Secondary');
  if (!pIns && !sIns) lines.push('None listed');
  else {
    if (pIns) lines.push(pIns);
    if (sIns) lines.push(sIns);
  }
  lines.push('');

  lines.push('Pharmacy');
  lines.push(pharmacyPacketLine());
  lines.push('');

  lines.push('Allergies');
  lines.push(joinDots(wallet.allergies));
  lines.push('');

  lines.push('Current Medicines');
  listLines(wallet.meds).forEach(function (m) { lines.push('• ' + m); });
  lines.push('');

  lines.push('Active Problems');
  listLines(wallet.problems).forEach(function (m) { lines.push('• ' + m); });
  lines.push('');

  lines.push('Things still waiting.');
  listLines(wallet.openItems).forEach(function (m) { lines.push('• ' + m); });
  lines.push('');

  lines.push('Recent Key Labs');
  listLines(wallet.labs).forEach(function (m) { lines.push('• ' + m); });
  lines.push('');

  var shotText = shotPacketLine(wallet.shots);
  if (shotText) { lines.push(shotText); lines.push(''); }

  lines.push('Recent Imaging');
  listLines(wallet.imaging).forEach(function (m) { lines.push('• ' + m); });
  lines.push('');

  lines.push('Recent Relevant Visits');
  listLines(wallet.visits).forEach(function (m) { lines.push('• ' + sanitizeVisitDisplayLine(m)); });
  var fileNames = (wallet.files || []).map(function (f) { return f.name; }).filter(Boolean);
  if (fileNames.length) {
    lines.push('Attached: ' + fileNames.join(' · '));
  }
  var nextLine = nextAppointmentLine(wallet.nextAppointment);
  if (nextLine) lines.push(nextLine);
  lines.push('');

  lines.push(preparedLine());
  lines.push('');
  lines.push('This is not medical advice.');
  return lines.join('\n');
}

function pdfEscape(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function buildSimplePdfBlob(text) {
  var rawLines = String(text || '').split('\n');
  var wrapped = [];
  var maxChars = 90;
  for (var i = 0; i < rawLines.length; i++) {
    var line = rawLines[i];
    if (!line.length) {
      wrapped.push('');
      continue;
    }
    while (line.length > maxChars) {
      var cut = line.lastIndexOf(' ', maxChars);
      if (cut < 40) cut = maxChars;
      wrapped.push(line.slice(0, cut));
      line = line.slice(cut).replace(/^\s+/, '');
    }
    wrapped.push(line);
  }

  var pageHeight = 792;
  var pageWidth = 612;
  var margin = 48;
  var fontSize = 10;
  var leading = 13;
  var yStart = pageHeight - margin;
  var maxY = margin;
  var pages = [];
  var current = [];
  var y = yStart;
  for (var li = 0; li < wrapped.length; li++) {
    if (y < maxY) {
      pages.push(current);
      current = [];
      y = yStart;
    }
    current.push({ text: wrapped[li], y: y });
    y -= leading;
  }
  if (current.length) pages.push(current);
  if (!pages.length) pages.push([{ text: '', y: yStart }]);

  var objs = [];
  objs.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  var kids = [];
  for (var pi = 0; pi < pages.length; pi++) {
    kids.push((3 + pi * 2) + ' 0 R');
  }
  objs.push('2 0 obj\n<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + pages.length + ' >>\nendobj\n');

  var fontObjNum = 3 + pages.length * 2;
  for (var pgi = 0; pgi < pages.length; pgi++) {
    var pageObj = 3 + pgi * 2;
    var contentObj = pageObj + 1;
    var contentParts = ['BT', '/F1 ' + fontSize + ' Tf', leading + ' TL'];
    var pageLines = pages[pgi];
    for (var j = 0; j < pageLines.length; j++) {
      var t = pdfEscape(pageLines[j].text);
      if (j === 0) {
        contentParts.push(margin + ' ' + pageLines[j].y + ' Td');
        contentParts.push('(' + t + ') Tj');
      } else {
        contentParts.push('T*');
        contentParts.push('(' + t + ') Tj');
      }
    }
    contentParts.push('ET');
    var stream = contentParts.join('\n');
    objs.push(pageObj + ' 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pageWidth + ' ' + pageHeight + '] /Contents ' + contentObj + ' 0 R /Resources << /Font << /F1 ' + fontObjNum + ' 0 R >> >> >>\nendobj\n');
    objs.push(contentObj + ' 0 obj\n<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream\nendobj\n');
  }
  objs.push(fontObjNum + ' 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n');

  var pdf = '%PDF-1.4\n';
  var offsets = [0];
  for (var oi = 0; oi < objs.length; oi++) {
    offsets.push(pdf.length);
    pdf += objs[oi];
  }
  var xrefStart = pdf.length;
  pdf += 'xref\n0 ' + (objs.length + 1) + '\n';
  pdf += '0000000000 65535 f \n';
  for (var xi = 1; xi < offsets.length; xi++) {
    var off = String(offsets[xi]);
    while (off.length < 10) off = '0' + off;
    pdf += off + ' 00000 n \n';
  }
  pdf += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\n';
  pdf += 'startxref\n' + xrefStart + '\n%%EOF';
  return new Blob([pdf], { type: 'application/pdf' });
}

function copyPacketFallback(text) {
  var done = function () {
    showToast('Packet text copied — paste into Messages or email');
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(function () {
      fallbackCopy(text, done);
    });
  } else {
    fallbackCopy(text, done);
  }
}

function fallbackCopy(text, done) {
  try {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    if (done) done();
  } catch (e) {
    alert('Could not copy. Please select the packet text manually.');
  }
}

function sharePacket() {
  var text = buildPacketText();
  var title = 'Give this page to the doctor.';
  var safeName = safeFilenamePart(wallet.patient.pref || wallet.patient.name || 'packet');
  var base = 'visit-wallet-' + safeName + '-packet';

  function tryShareWithFiles() {
    var files = [];
    try {
      files.push(new File([text], base + '.txt', { type: 'text/plain' }));
    } catch (e1) { /* File ctor may be missing */ }
    try {
      var pdfBlob = buildSimplePdfBlob(text);
      files.push(new File([pdfBlob], base + '.pdf', { type: 'application/pdf' }));
    } catch (e2) { /* ignore pdf build errors */ }

    if (!files.length || !navigator.canShare) return false;
    var payload = { title: title, text: text, files: files };
    try {
      if (!navigator.canShare(payload)) {
        payload = { title: title, text: text, files: [files[0]] };
        if (!navigator.canShare(payload)) return false;
      }
    } catch (e3) {
      return false;
    }
    navigator.share(payload).catch(function (err) {
      if (err && err.name === 'AbortError') return;
      copyPacketFallback(text);
    });
    return true;
  }

  if (navigator.share) {
    if (tryShareWithFiles()) return;
    navigator.share({ title: title, text: text }).catch(function (err) {
      if (err && err.name === 'AbortError') return;
      copyPacketFallback(text);
    });
    return;
  }
  copyPacketFallback(text);
}

function printPacket() {
  window.print();
}

function downloadPdfBlob(blob, filename) {
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(url); }, 2500);
  showToast('PDF saved');
}

function savePacketPdf() {
  var text = buildPacketText();
  var safeName = safeFilenamePart(wallet.patient.pref || wallet.patient.name || 'packet');
  var filename = 'visit-wallet-' + safeName + '-packet.pdf';
  var blob;
  try {
    blob = buildSimplePdfBlob(text);
  } catch (e) {
    showToast('Could not build PDF');
    return;
  }

  var file = null;
  try {
    file = new File([blob], filename, { type: 'application/pdf' });
  } catch (e1) { /* File ctor may be missing */ }

  if (file && navigator.canShare) {
    try {
      var payload = { files: [file], title: 'Give this page to the doctor.' };
      if (navigator.canShare(payload)) {
        navigator.share(payload).then(function () {
          showToast('PDF ready');
        }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          downloadPdfBlob(blob, filename);
        });
        return;
      }
    } catch (e2) { /* fall through to download */ }
  }

  downloadPdfBlob(blob, filename);
}

function renderPharmacyMaster() {
  var el = document.getElementById('mr-pharmacy');
  if (!el) return;
  el.textContent = '';
  var list = wallet.pharmacies || [];
  if (!list.length) {
    el.textContent = 'None listed';
    return;
  }
  for (var i = 0; i < list.length; i++) {
    var p = list[i];
    var line = document.createElement('div');
    if (i === 0) {
      line.textContent = p.name || 'Pharmacy';
      el.appendChild(line);
      if (p.phone) {
        var phone = document.createElement('div');
        phone.className = 'patient-meta';
        phone.textContent = p.phone;
        el.appendChild(phone);
      }
    } else {
      line.className = 'patient-meta';
      line.textContent = 'Secondary: ' + [p.name, p.phone].filter(Boolean).join(' · ');
      el.appendChild(line);
    }
  }
}

function renderInsuranceMaster() {
  var el = document.getElementById('mr-insurance');
  if (!el) return;
  el.textContent = '';
  var ins = ensureInsurance();
  var primaryLine = insuranceSlotLine(ins.primary, '');
  var secondaryLine = insuranceSlotLine(ins.secondary, '');
  if (!primaryLine && !secondaryLine) {
    el.textContent = 'None listed';
    return;
  }
  if (primaryLine) {
    var pTitle = document.createElement('div');
    pTitle.textContent = 'Primary';
    el.appendChild(pTitle);
    var pMeta = document.createElement('div');
    pMeta.className = 'patient-meta';
    pMeta.textContent = primaryLine;
    el.appendChild(pMeta);
  }
  if (secondaryLine) {
    var sTitle = document.createElement('div');
    sTitle.className = primaryLine ? 'patient-meta' : '';
    if (primaryLine) sTitle.style.marginTop = '8px';
    sTitle.textContent = 'Secondary';
    el.appendChild(sTitle);
    var sMeta = document.createElement('div');
    sMeta.className = 'patient-meta';
    sMeta.textContent = secondaryLine;
    el.appendChild(sMeta);
  }
}

function renderInsurancePacket() {
  var el = document.getElementById('pkt-insurance');
  if (!el) return;
  el.textContent = '';
  var ins = ensureInsurance();
  var p = insuranceSlotLine(ins.primary, 'Primary');
  var s = insuranceSlotLine(ins.secondary, 'Secondary');
  if (!p && !s) {
    el.textContent = 'None listed';
    return;
  }
  if (p) {
    var d1 = document.createElement('div');
    d1.textContent = p;
    el.appendChild(d1);
  }
  if (s) {
    var d2 = document.createElement('div');
    d2.className = 'patient-meta';
    d2.textContent = s;
    el.appendChild(d2);
  }
}

function renderPatient() {
  var homeLabel = wallet.patient.pref || (wallet.patient.name ? wallet.patient.name.split(' ')[0] : 'Patient');
  setText('home-name', homeLabel || 'Patient');

  setText('pkt-name', wallet.patient.name || 'Patient');
  var metaParts = [];
  if (wallet.patient.pref) metaParts.push('Preferred: ' + wallet.patient.pref);
  if (wallet.patient.dob) metaParts.push('DOB ' + wallet.patient.dob);
  if (wallet.patient.phone) metaParts.push(wallet.patient.phone);
  setText('pkt-meta', metaParts.join(' · '));
  setText('pkt-prepared', 'Prepared ' + todayPrepared());

  var nameLine = document.getElementById('mr-name-line');
  if (nameLine) {
    nameLine.textContent = '';
    var strong = document.createElement('strong');
    strong.textContent = wallet.patient.name || 'Patient';
    nameLine.appendChild(strong);
    if (wallet.patient.pref) {
      nameLine.appendChild(document.createTextNode(' (' + wallet.patient.pref + ')'));
    }
  }
  setText('mr-dob', wallet.patient.dob ? ('DOB ' + wallet.patient.dob) : '');
  setText('mr-address', wallet.patient.address || '');
  setText('mr-phone', wallet.patient.phone || '');
  var ecLine = emergencyDisplay(wallet.patient);
  setText('mr-ec', ecLine ? ('Emergency: ' + ecLine) : '');
}

function renderAll() {
  updateExampleBanners();
  renderAccessLine();
  ensureInsurance();
  renderPatient();
  renderRecordOpen();
  renderInsurancePacket();
  setText('pkt-pharmacy', pharmacyPacketLine());
  setText('pkt-allergies', joinDots(wallet.allergies));
  setText('pkt-prepared-by', preparedLine());

  renderInsuranceMaster();
  renderPharmacyMaster();
  setText('mr-allergies', joinDots(wallet.allergies));

  fillList('pkt-meds', wallet.meds);
  fillList('mr-meds', wallet.meds);
  fillList('pkt-problems', wallet.problems);
  fillList('mr-problems', wallet.problems);
  fillList('pkt-past', wallet.pastConditions);
  fillList('mr-past', wallet.pastConditions);
  fillList('open-list', wallet.openItems);
  fillList('mr-open-list', wallet.openItems);
  fillList('pkt-labs', wallet.labs);
  fillList('mr-labs', wallet.labs);
  renderShots();
  fillList('pkt-imaging', wallet.imaging);
  fillList('mr-imaging', wallet.imaging);
  fillList('visits-list', wallet.visits, sanitizeVisitDisplayLine);
  fillList('mr-visits', wallet.visits, sanitizeVisitDisplayLine);
  fillList('mr-specialists', wallet.specialists);
  renderFilesMaster();
  renderFilesPacket();

  if (!wallet.nextAppointment) wallet.nextAppointment = { date: '', who: '' };
  var nextLine = nextAppointmentLine(wallet.nextAppointment);
  setText('pkt-next', nextLine);
  setText('mr-next', nextLine);

  var updated = formatUpdated(wallet.updatedAt);
  setText('mr-updated', updated ? ('Last updated ' + updated) : '');

  var banner = document.getElementById('storage-banner');
  if (banner) banner.hidden = VisitWalletStore.canPersist();
}

function openQR() {
  var name = wallet.patient.name || 'Patient';
  var pref = wallet.patient.pref;
  var label = name + (pref ? ' (' + pref + ')' : '');
  var payload = 'Visit Wallet – Give this page to the doctor.\nPatient: ' + name +
    '\nPreferred: ' + (pref || '—') +
    '\nPhone: ' + (wallet.patient.phone || '—') +
    '\n(Demo QR — real app would open read-only packet)';
  var url = 'https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=10&data=' + encodeURIComponent(payload);
  document.getElementById('qr-img').src = url;
  document.getElementById('qr-sub').textContent = label + ' · Visit Wallet';
  document.getElementById('qr-modal').classList.add('open');
}

function closeQR() {
  document.getElementById('qr-modal').classList.remove('open');
}

function isImageMime(mime, name) {
  if (mime && mime.indexOf('image/') === 0) return true;
  var n = String(name || '').toLowerCase();
  return /\.(jpe?g|png|gif|webp|bmp|heic|heif)$/.test(n);
}

function pickVisitFile() {
  var input = document.getElementById('v-file');
  if (!input) return;
  input.value = '';
  input.click();
}

function updateVisitFileUI() {
  var info = document.getElementById('v-file-info');
  var nameEl = document.getElementById('v-file-name');
  if (!info || !nameEl) return;
  if (pending.file && pending.file.name) {
    nameEl.textContent = pending.file.name;
    info.hidden = false;
  } else {
    nameEl.textContent = '';
    info.hidden = true;
  }
}

function clearVisitFile() {
  pending.file = null;
  var input = document.getElementById('v-file');
  if (input) input.value = '';
  updateVisitFileUI();
}

function onVisitFileChange(ev) {
  var input = ev && ev.target;
  var file = input && input.files && input.files[0];
  if (!file) return;

  var maxNonImage = Math.floor(1.5 * 1024 * 1024);
  var mime = file.type || '';
  var name = file.name || 'file';

  if (!isImageMime(mime, name) && file.size > maxNonImage) {
    alert('That file is too large for this device (max about 1.5 MB). Try a smaller file or a photo.');
    input.value = '';
    return;
  }

  if (isImageMime(mime, name)) {
    compressImageFile(file, function (err, result) {
      if (err || !result) {
        alert(err || 'Could not read that photo.');
        input.value = '';
        return;
      }
      pending.file = {
        name: result.name,
        mime: result.mime,
        dataUrl: result.dataUrl
      };
      updateVisitFileUI();
    });
    return;
  }

  var reader = new FileReader();
  reader.onload = function () {
    pending.file = {
      name: name,
      mime: mime || 'application/octet-stream',
      dataUrl: String(reader.result || '')
    };
    updateVisitFileUI();
  };
  reader.onerror = function () {
    alert('Could not read that file.');
    input.value = '';
  };
  reader.readAsDataURL(file);
}

function compressImageFile(file, cb) {
  var reader = new FileReader();
  reader.onerror = function () { cb('Could not read that photo.'); };
  reader.onload = function () {
    var img = new Image();
    img.onerror = function () { cb('Could not open that photo.'); };
    img.onload = function () {
      try {
        var maxEdge = 1280;
        var w = img.width || 1;
        var h = img.height || 1;
        var scale = 1;
        if (w > maxEdge || h > maxEdge) {
          scale = maxEdge / Math.max(w, h);
        }
        var tw = Math.max(1, Math.round(w * scale));
        var th = Math.max(1, Math.round(h * scale));
        var canvas = document.createElement('canvas');
        canvas.width = tw;
        canvas.height = th;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, tw, th);
        var dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        var outName = String(file.name || 'photo.jpg').replace(/\.[^.]+$/, '') + '.jpg';
        cb(null, { name: outName, mime: 'image/jpeg', dataUrl: dataUrl });
      } catch (e) {
        cb('Could not shrink that photo for saving.');
      }
    };
    img.src = String(reader.result || '');
  };
  reader.readAsDataURL(file);
}

function renderFilesPacket() {
  var el = document.getElementById('pkt-files');
  if (!el) return;
  el.textContent = '';
  var files = wallet.files || [];
  if (!files.length) return;

  var hasPhoto = false;
  var hasFile = false;
  var thumbs = document.createElement('div');
  thumbs.className = 'pkt-thumbs';

  for (var i = 0; i < files.length; i++) {
    var f = files[i];
    var isImg = isImageMime(f.mime, f.name);
    if (isImg) {
      hasPhoto = true;
      if (f.dataUrl) {
        var img = document.createElement('img');
        img.className = 'pkt-thumb';
        img.src = f.dataUrl;
        img.alt = f.name || 'Photo';
        thumbs.appendChild(img);
      }
    } else {
      hasFile = true;
    }
  }

  if (thumbs.childNodes.length) el.appendChild(thumbs);

  var ask = document.createElement('div');
  ask.className = 'patient-meta pkt-ask-line';
  if (hasPhoto) {
    ask.textContent = 'Photo attached — ask to see on this phone.';
  } else if (hasFile) {
    ask.textContent = 'File attached — ask to see on this phone.';
  }
  if (ask.textContent) el.appendChild(ask);
}


function openAddVisit() {
  if (needsUnlock()) return;
  updateVisitFileUI();
  show('add');
}

function cancelAddVisit() {
  show('home');
}


function renderFilesMaster() {
  var el = document.getElementById('mr-files');
  if (!el) return;
  el.textContent = '';
  var files = wallet.files || [];
  if (!files.length) {
    var empty = document.createElement('div');
    empty.className = 'patient-meta';
    empty.textContent = 'None on this device yet';
    el.appendChild(empty);
    return;
  }
  for (var i = 0; i < files.length; i++) {
    (function (file) {
      var row = document.createElement('div');
      row.className = 'file-row';
      var isImg = (file.mime || '').indexOf('image/') === 0;

      if (isImg) {
        var thumb = document.createElement('img');
        thumb.className = 'file-thumb';
        thumb.src = file.dataUrl;
        thumb.alt = file.name || 'Photo';
        thumb.onclick = function () { openFileModal(file); };
        row.appendChild(thumb);
      }

      var meta = document.createElement('div');
      var link = document.createElement(isImg ? 'button' : 'a');
      if (isImg) {
        link.type = 'button';
        link.className = 'file-link';
        link.textContent = file.name || 'Photo';
        link.onclick = function () { openFileModal(file); };
      } else {
        link.className = 'file-link';
        link.href = file.dataUrl;
        link.download = file.name || 'file';
        link.target = '_blank';
        link.rel = 'noopener';
        link.textContent = file.name || 'File';
        link.onclick = function (ev) {
          // Prefer new tab for PDFs/text when download attr is ignored
          try {
            if (!link.download) {
              ev.preventDefault();
              window.open(file.dataUrl, '_blank');
            }
          } catch (e) { /* ignore */ }
        };
      }
      meta.appendChild(link);
      if (file.note) {
        var note = document.createElement('span');
        note.className = 'file-note';
        note.textContent = file.note;
        meta.appendChild(note);
      }
      row.appendChild(meta);
      el.appendChild(row);
    })(files[i]);
  }
}

function openFileModal(file) {
  if (!file) return;
  var modal = document.getElementById('file-modal');
  var img = document.getElementById('file-modal-img');
  var title = document.getElementById('file-modal-title');
  if (!modal || !img) return;
  if (title) title.textContent = file.name || 'Photo';
  img.src = file.dataUrl || '';
  img.alt = file.name || 'Attached photo';
  modal.classList.add('open');
}

function closeFileModal() {
  var modal = document.getElementById('file-modal');
  var img = document.getElementById('file-modal-img');
  if (modal) modal.classList.remove('open');
  if (img) img.src = '';
}

function saveVisit() {
  if (needsUnlock()) return;
  var date = document.getElementById('v-date').value;
  var provider = document.getElementById('v-provider').value.trim();
  var specialty = document.getElementById('v-specialty').value.trim();
  var changed = document.getElementById('v-changed').value.trim();
  var open = document.getElementById('v-open').value.trim();
  var nextDate = document.getElementById('v-next-date').value;
  var nextWho = document.getElementById('v-next-who').value.trim();

  if (!date && !provider) {
    alert('Add at least a date or provider.');
    return;
  }

  pending.visitLine = buildVisitLine(date, provider, specialty, changed);
  pending.open = open;
  pending.nextAppointment = (nextDate || nextWho)
    ? { date: nextDate || '', who: nextWho || '' }
    : null;

  document.getElementById('prompt-visit-text').textContent = pending.visitLine;
  var openCard = document.getElementById('prompt-open');
  if (open) {
    document.getElementById('prompt-open-text').textContent = open;
    openCard.style.display = 'block';
  } else {
    openCard.style.display = 'none';
  }
  show('prompts');
}

function acceptOpen() {
  if (pending.open) {
    wallet.openItems.unshift(pending.open);
    persist();
    renderAll();
  }
  document.getElementById('prompt-open').style.display = 'none';
  pending.open = '';
}

function skipPrompt(which) {
  if (which === 'open') {
    document.getElementById('prompt-open').style.display = 'none';
    pending.open = '';
  }
}

function acceptVisit() {
  if (!wallet.files) wallet.files = [];
  if (!wallet.attachments) wallet.attachments = [];
  if (!wallet.visits) wallet.visits = [];

  var snap = {
    visits: wallet.visits.slice(),
    attachments: wallet.attachments.slice(),
    files: wallet.files.slice(),
    nextAppointment: wallet.nextAppointment
      ? { date: wallet.nextAppointment.date || '', who: wallet.nextAppointment.who || '' }
      : { date: '', who: '' }
  };

  var changed = false;
  if (pending.visitLine) {
    wallet.visits.unshift(pending.visitLine);
    changed = true;
  }
  if (pending.nextAppointment) {
    wallet.nextAppointment = {
      date: pending.nextAppointment.date || '',
      who: pending.nextAppointment.who || ''
    };
    changed = true;
  }
  if (pending.file && pending.file.dataUrl) {
    var f = pending.file;
    var note = pending.visitLine
      ? ('With visit: ' + pending.visitLine)
      : ('With visit: ' + todayPrepared());
    var item = {
      id: 'f-' + Date.now() + '-' + Math.floor(Math.random() * 10000),
      name: f.name || 'file',
      mime: f.mime || 'application/octet-stream',
      dataUrl: f.dataUrl,
      note: note,
      createdAt: new Date().toISOString()
    };
    wallet.files.unshift(item);
    changed = true;
  }

  if (changed) {
    if (!persist()) {
      wallet.visits = snap.visits;
      wallet.attachments = snap.attachments;
      wallet.files = snap.files;
      wallet.nextAppointment = snap.nextAppointment;
      if (pending.file) {
        pending.file = null;
        updateVisitFileUI();
      }
      renderAll();
      alert('This device could not save (storage may be full). Try a smaller photo, or remove older files. Your record was not changed.');
      return;
    }
    renderAll();
  }
  finishSave();
}

function finishSave() {
  ['v-date', 'v-provider', 'v-specialty', 'v-changed', 'v-open', 'v-next-date', 'v-next-who'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.value = '';
  });
  clearVisitFile();
  setDefaultVisitDate();
  pending = { open: '', visitLine: '', nextAppointment: null, file: null };
  show('home');
}

function startSetup(role) {
  setupRole = role;
  var actor = document.getElementById('setup-actor');
  var invite = document.getElementById('setup-invite');
  var title = document.getElementById('setup-title');
  var sub = document.getElementById('setup-sub');

  if (role === 'patient') {
    actor.style.display = 'none';
    invite.style.display = 'none';
    title.textContent = 'Your information';
    sub.textContent = 'You are the Owner of this record';
  } else if (role === 'poa') {
    actor.style.display = 'block';
    invite.style.display = 'block';
    title.textContent = 'Patient information';
    sub.textContent = 'You are setting this up under legal authority';
    document.getElementById('s-actor-label').textContent = 'Your name (person with authority)';
    document.getElementById('s-rel-label').textContent = 'Your authority / relationship';
    document.getElementById('s-rel').placeholder = 'e.g. Durable POA, Healthcare Surrogate';
  } else {
    actor.style.display = 'block';
    invite.style.display = 'block';
    title.textContent = 'Patient information';
    sub.textContent = 'You are helping maintain this record · Patient remains Owner';
    document.getElementById('s-actor-label').textContent = 'Your name (helper)';
    document.getElementById('s-rel-label').textContent = 'Your relationship';
    document.getElementById('s-rel').placeholder = 'e.g. daughter, spouse, paid caregiver';
  }
  show('setup-form');
}

function continueSetup() {
  var name = document.getElementById('s-name').value.trim();
  var pref = document.getElementById('s-pref').value.trim();
  if (!name && !pref) {
    alert('Add the patient’s name (legal or preferred) to continue.');
    return;
  }
  show('setup-quick');
}

function parseAllergies(raw) {
  if (!raw) return [];
  return raw.split(/[,;]/).map(function (s) { return s.trim(); }).filter(Boolean);
}

function finishSetup(skipped) {
  var name = document.getElementById('s-name').value.trim();
  var pref = document.getElementById('s-pref').value.trim();
  var note = document.getElementById('s-note').value.trim();
  var phone = document.getElementById('s-phone').value.trim();
  var dob = formatDOB(document.getElementById('s-dob').value);
  var address = document.getElementById('s-address').value.trim();
  var ec = document.getElementById('s-ec').value.trim();
  var ecRel = document.getElementById('s-ec-rel').value.trim();
  var ecPhone = formatPhone(document.getElementById('s-ec-phone').value.trim());
  var actorName = document.getElementById('s-actor').value.trim();
  var actorPhone = formatPhone(document.getElementById('s-actor-phone').value.trim());
  var rel = document.getElementById('s-rel').value.trim();
  var inviteEl = document.querySelector('input[name="invite"]:checked');
  var allergiesRaw = document.getElementById('s-allergies').value.trim();
  var insLine = document.getElementById('s-ins').value.trim();
  var insId = document.getElementById('s-ins-id').value.trim();
  var pharmName = document.getElementById('s-pharm').value.trim();
  var pharmPhone = formatPhone(document.getElementById('s-pharm-phone').value.trim());

  wallet.role = setupRole;
  wallet.setupComplete = true;
  if (name) wallet.patient.name = name;
  if (pref) wallet.patient.pref = pref;
  else if (name && !wallet.patient.pref) wallet.patient.pref = name.split(' ')[0];
  wallet.patient.note = note;
  if (phone) wallet.patient.phone = formatPhone(phone);
  if (dob) wallet.patient.dob = dob;
  if (address) wallet.patient.address = address;
  wallet.patient.emergencyName = ec;
  wallet.patient.emergencyRelationship = ecRel;
  wallet.patient.emergencyPhone = ecPhone;
  wallet.patient.emergency = emergencyDisplay(wallet.patient);
  wallet.actor.name = actorName;
  wallet.actor.phone = actorPhone;
  wallet.actor.relationship = rel;
  wallet.invitePatient = !!(inviteEl && inviteEl.value === 'yes');
  if (allergiesRaw) wallet.allergies = parseAllergies(allergiesRaw);
  ensureInsurance();
  if (insLine) wallet.insurance.primary.plan = insLine;
  if (insId) wallet.insurance.primary.id = insId;
  if (pharmName || pharmPhone) {
    wallet.pharmacies = [{ name: pharmName, phone: pharmPhone }];
  }
  addPersonReturnId = null;
  persist();
  VisitWalletStore.pruneIncomplete(walletId);
  // The 7-day trial starts with the first finished real record.
  if (isRealPerson(walletId)) VisitWalletAccess.startTrialIfNeeded();
  renderAll();
  show('home');
}

/* ---- Medicines (data field stays `meds`) ---- */

function openMeds(from) {
  if (from !== 'setup' && needsUnlock()) return;
  medsReturnTo = from || 'master';
  medsDraft = (wallet.meds || []).slice();
  renderMedsDraft();
  clearMedForm();
  show('meds-edit');
}

function syncFreqUI() {
  var labels = document.querySelectorAll('#m-freq-grid label');
  var otherOn = false;
  labels.forEach(function (lab) {
    var input = lab.querySelector('input');
    var on = !!(input && input.checked);
    if (on) lab.classList.add('selected');
    else lab.classList.remove('selected');
    if (on && input.value === 'Other') otherOn = true;
  });
  var wrap = document.getElementById('m-freq-other-wrap');
  if (wrap) wrap.hidden = !otherOn;
}

function selectedFreq() {
  var picked = document.querySelector('input[name="m-freq"]:checked');
  if (!picked) return '';
  if (picked.value === 'Other') {
    var other = document.getElementById('m-freq-other');
    return other ? other.value.trim() : '';
  }
  return picked.value;
}

function clearMedForm() {
  document.getElementById('m-name').value = '';
  document.getElementById('m-dose').value = '';
  var other = document.getElementById('m-freq-other');
  if (other) other.value = '';
  var radios = document.querySelectorAll('input[name="m-freq"]');
  radios.forEach(function (r) { r.checked = false; });
  syncFreqUI();
}

function commitWorkingMeds() {
  wallet.meds = medsDraft.slice();
  persist();
  renderAll();
}

function renderMedsDraft() {
  var ul = document.getElementById('meds-working-list');
  ul.innerHTML = '';
  if (!medsDraft.length) {
    var empty = document.createElement('li');
    empty.className = 'patient-meta';
    empty.style.paddingLeft = '0';
    empty.textContent = 'No medicines yet';
    ul.appendChild(empty);
    return;
  }
  medsDraft.forEach(function (line) {
    var li = document.createElement('li');
    li.textContent = line;
    ul.appendChild(li);
  });
}

function medLineFromForm() {
  var n = document.getElementById('m-name').value.trim();
  var d = document.getElementById('m-dose').value.trim();
  var f = selectedFreq();
  if (!n) return '';
  var line = n;
  if (d) line += ' ' + d;
  if (f) line += ' ' + f;
  return line;
}

function addMedRow() {
  var line = medLineFromForm();
  if (!line) {
    alert('Enter a medicine name.');
    return;
  }
  medsDraft.push(line);
  commitWorkingMeds();
  clearMedForm();
  renderMedsDraft();
  document.getElementById('m-name').focus();
}

function doneMeds() {
  var line = medLineFromForm();
  if (line) medsDraft.push(line);
  commitWorkingMeds();
  clearMedForm();
  if (medsReturnTo === 'setup') show('setup-quick');
  else show('master');
}

function backFromMeds() {
  commitWorkingMeds();
  clearMedForm();
  if (medsReturnTo === 'setup') show('setup-quick');
  else show('master');
}

/* ---- Patient edit ---- */

function openPatientEdit() {
  if (needsUnlock()) return;
  var p = wallet.patient || {};
  document.getElementById('pe-name').value = p.name || '';
  document.getElementById('pe-pref').value = p.pref || '';
  document.getElementById('pe-note').value = p.note || '';
  document.getElementById('pe-dob').value = p.dob || '';
  document.getElementById('pe-address').value = p.address || '';
  document.getElementById('pe-phone').value = p.phone || '';
  document.getElementById('pe-ec-name').value = p.emergencyName || '';
  document.getElementById('pe-ec-rel').value = p.emergencyRelationship || '';
  document.getElementById('pe-ec-phone').value = p.emergencyPhone || '';
  show('patient-edit');
}

function cancelPatientEdit() {
  show('master');
}

function donePatientEdit() {
  wallet.patient.name = document.getElementById('pe-name').value.trim();
  wallet.patient.pref = document.getElementById('pe-pref').value.trim();
  wallet.patient.note = document.getElementById('pe-note').value.trim();
  wallet.patient.dob = document.getElementById('pe-dob').value.trim();
  wallet.patient.address = document.getElementById('pe-address').value.trim();
  wallet.patient.phone = formatPhone(document.getElementById('pe-phone').value.trim());
  wallet.patient.emergencyName = document.getElementById('pe-ec-name').value.trim();
  wallet.patient.emergencyRelationship = document.getElementById('pe-ec-rel').value.trim();
  wallet.patient.emergencyPhone = formatPhone(document.getElementById('pe-ec-phone').value.trim());
  wallet.patient.emergency = emergencyDisplay(wallet.patient);
  persist();
  renderAll();
  show('master');
}

/* ---- Insurance edit ---- */

function fillInsuranceForm() {
  var ins = ensureInsurance();
  document.getElementById('ie-p-plan').value = ins.primary.plan || '';
  document.getElementById('ie-p-id').value = ins.primary.id || '';
  document.getElementById('ie-p-group').value = ins.primary.group || '';
  document.getElementById('ie-p-phone').value = ins.primary.phone || '';
  document.getElementById('ie-s-plan').value = ins.secondary.plan || '';
  document.getElementById('ie-s-id').value = ins.secondary.id || '';
  document.getElementById('ie-s-group').value = ins.secondary.group || '';
  document.getElementById('ie-s-phone').value = ins.secondary.phone || '';
}

function openInsuranceEdit() {
  if (needsUnlock()) return;
  fillInsuranceForm();
  show('insurance-edit');
}

function cancelInsuranceEdit() {
  show('master');
}

function doneInsuranceEdit() {
  ensureInsurance();
  wallet.insurance.primary = {
    plan: document.getElementById('ie-p-plan').value.trim(),
    id: document.getElementById('ie-p-id').value.trim(),
    group: document.getElementById('ie-p-group').value.trim(),
    phone: formatPhone(document.getElementById('ie-p-phone').value.trim())
  };
  wallet.insurance.secondary = {
    plan: document.getElementById('ie-s-plan').value.trim(),
    id: document.getElementById('ie-s-id').value.trim(),
    group: document.getElementById('ie-s-group').value.trim(),
    phone: formatPhone(document.getElementById('ie-s-phone').value.trim())
  };
  persist();
  renderAll();
  show('master');
}

/* ---- Pharmacy edit ---- */

function pharmacyLineFromForm() {
  var name = document.getElementById('ph-name').value.trim();
  var phone = formatPhone(document.getElementById('ph-phone').value.trim());
  if (!name && !phone) return null;
  return { name: name, phone: phone };
}

function clearPharmacyForm() {
  document.getElementById('ph-name').value = '';
  document.getElementById('ph-phone').value = '';
}

function commitWorkingPharmacies() {
  wallet.pharmacies = pharmacyDraft.map(function (p) {
    return { name: p.name || '', phone: p.phone || '' };
  });
  persist();
  renderAll();
}

function renderPharmacyDraft() {
  var ul = document.getElementById('pharmacy-working-list');
  ul.innerHTML = '';
  if (!pharmacyDraft.length) {
    var empty = document.createElement('li');
    empty.className = 'patient-meta';
    empty.style.paddingLeft = '0';
    empty.textContent = 'No pharmacies yet';
    ul.appendChild(empty);
    return;
  }
  pharmacyDraft.forEach(function (p, idx) {
    var li = document.createElement('li');
    li.className = 'working-item';
    var text = document.createElement('span');
    text.textContent = [p.name, p.phone].filter(Boolean).join(' · ') || 'Pharmacy';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'remove-item';
    btn.textContent = 'Remove';
    btn.setAttribute('aria-label', 'Remove pharmacy');
    btn.onclick = function () { removePharmacyRow(idx); };
    li.appendChild(text);
    li.appendChild(btn);
    ul.appendChild(li);
  });
}

function openPharmacyEdit() {
  if (needsUnlock()) return;
  pharmacyDraft = (wallet.pharmacies || []).map(function (p) {
    return { name: p.name || '', phone: p.phone || '' };
  });
  clearPharmacyForm();
  renderPharmacyDraft();
  show('pharmacy-edit');
}

function addPharmacyRow() {
  var row = pharmacyLineFromForm();
  if (!row) {
    alert('Enter a pharmacy name or phone.');
    return;
  }
  pharmacyDraft.push(row);
  commitWorkingPharmacies();
  clearPharmacyForm();
  renderPharmacyDraft();
  document.getElementById('ph-name').focus();
}

function removePharmacyRow(idx) {
  pharmacyDraft.splice(idx, 1);
  commitWorkingPharmacies();
  renderPharmacyDraft();
}

function donePharmacyEdit() {
  var row = pharmacyLineFromForm();
  if (row) pharmacyDraft.push(row);
  commitWorkingPharmacies();
  clearPharmacyForm();
  show('master');
}

function cancelPharmacyEdit() {
  commitWorkingPharmacies();
  clearPharmacyForm();
  show('master');
}

/* ---- Reusable list edit ---- */

function commitListEditDraft() {
  if (!listEditKey) return;
  wallet[listEditKey] = listEditDraft.slice();
  persist();
  renderAll();
}

function renderListEditDraft() {
  var meta = LIST_EDIT_META[listEditKey] || {};
  var ul = document.getElementById('list-edit-working');
  ul.innerHTML = '';
  if (!listEditDraft.length) {
    var empty = document.createElement('li');
    empty.className = 'patient-meta';
    empty.style.paddingLeft = '0';
    empty.textContent = meta.empty || 'Nothing listed yet';
    ul.appendChild(empty);
    return;
  }
  listEditDraft.forEach(function (line, idx) {
    var li = document.createElement('li');
    li.className = 'working-item';
    var text = document.createElement('span');
    var shown = listEditKey === 'shots' ? shotLine(line) : line;
    if (listEditKey === 'visits') shown = sanitizeVisitDisplayLine(line);
    text.textContent = shown;
    var actions = document.createElement('div');
    actions.className = 'working-item-actions';
    var editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'remove-item';
    editBtn.textContent = 'Edit';
    editBtn.setAttribute('aria-label', 'Edit item');
    editBtn.onclick = function () { startListEditRow(idx); };
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'remove-item';
    btn.textContent = 'Remove';
    btn.setAttribute('aria-label', 'Remove item');
    btn.onclick = function () { removeListEditRow(idx); };
    actions.appendChild(editBtn);
    actions.appendChild(btn);
    li.appendChild(text);
    li.appendChild(actions);
    ul.appendChild(li);
  });
}

function clearListEditForm() {
  var input = document.getElementById('list-edit-input');
  if (input) input.value = '';
  ['list-edit-date', 'list-edit-note'].forEach(function (id) { var el = document.getElementById(id); if (el) el.value = ''; });
  listEditReplaceIdx = -1;
}

function startListEditRow(idx) {
  var input = document.getElementById('list-edit-input');
  if (!input) return;
  var line = listEditDraft[idx] || '';
  if (listEditKey === 'visits') line = sanitizeVisitDisplayLine(line);
  if (listEditKey === 'shots') {
    var sh = typeof line === 'string' ? { what: line } : line;
    input.value = sh.what || '';
    document.getElementById('list-edit-date').value = sh.date || '';
    document.getElementById('list-edit-note').value = sh.note || '';
  } else {
    input.value = line;
  }
  listEditReplaceIdx = idx;
  input.focus();
  try { input.select(); } catch (e) { /* ignore */ }
}

function openListEdit(key) {
  if (needsUnlock()) return;
  var meta = LIST_EDIT_META[key];
  if (!meta) return;
  listEditKey = key;
  listEditReplaceIdx = -1;
  listEditDraft = (wallet[key] || []).slice();
  document.getElementById('list-edit-title').textContent = meta.title;
  document.getElementById('list-edit-sub').textContent = meta.sub;
  document.getElementById('list-edit-input-label').textContent = meta.label;
  document.getElementById('list-edit-input').placeholder = meta.placeholder;
  var card = document.getElementById('list-edit-card');
  if (card) {
    if (meta.openStyle) card.classList.add('open-card');
    else card.classList.remove('open-card');
  }
  var extra = document.getElementById('list-edit-shot-extra');
  if (extra) extra.hidden = key !== 'shots';
  clearListEditForm();
  renderListEditDraft();
  show('list-edit');
}

/** The typed entry: a string for most lists, { what, date, note } for Shots. Empty = ''. */
function readListEditForm() {
  var input = document.getElementById('list-edit-input');
  var what = input ? input.value.trim() : '';
  if (listEditKey !== 'shots') return what;
  var date = (document.getElementById('list-edit-date').value || '').trim();
  var note = (document.getElementById('list-edit-note').value || '').trim();
  if (!what && !date && !note) return '';
  return { what: what, date: date, note: note };
}

function addListEditRow() {
  var input = document.getElementById('list-edit-input');
  var line = readListEditForm();
  if (!line) {
    alert('Enter an item first.');
    return;
  }
  if (listEditReplaceIdx >= 0 && listEditReplaceIdx < listEditDraft.length) {
    listEditDraft[listEditReplaceIdx] = line;
  } else {
    listEditDraft.push(line);
  }
  commitListEditDraft();
  clearListEditForm();
  renderListEditDraft();
  if (input) input.focus();
}

function removeListEditRow(idx) {
  listEditDraft.splice(idx, 1);
  if (listEditReplaceIdx === idx) listEditReplaceIdx = -1;
  else if (listEditReplaceIdx > idx) listEditReplaceIdx -= 1;
  commitListEditDraft();
  renderListEditDraft();
}

function doneListEdit() {
  var line = readListEditForm();
  if (line) {
    if (listEditReplaceIdx >= 0 && listEditReplaceIdx < listEditDraft.length) {
      listEditDraft[listEditReplaceIdx] = line;
    } else {
      listEditDraft.push(line);
    }
  }
  commitListEditDraft();
  clearListEditForm();
  show('master');
}

function cancelListEdit() {
  commitListEditDraft();
  clearListEditForm();
  show('master');
}


/* ---- Save / Bring a copy (on-device only) ---- */

function safeFilenamePart(value) {
  var s = String(value || '')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return s || 'record';
}

function exportFilename() {
  var label = safeFilenamePart(wallet.patient.pref || wallet.patient.name);
  var d = new Date();
  var mm = String(d.getMonth() + 1).padStart(2, '0');
  var dd = String(d.getDate()).padStart(2, '0');
  var yyyy = d.getFullYear();
  return 'visit-wallet-' + label + '-' + yyyy + '-' + mm + '-' + dd + '.json';
}


function finishErase(erasedId) {
  if (!VisitWalletStore.hasCompleteWallet()) {
    VisitWalletStore.clearAll();
    walletId = null;
    wallet = VisitWalletStore.empty();
    renderAll();
    show('welcome');
    return;
  }
  if (erasedId === walletId || !VisitWalletStore.getWallet(walletId)) {
    var nextId = VisitWalletStore.getActiveId();
    var nextW = nextId && VisitWalletStore.getWallet(nextId);
    if (!nextW || !nextW.setupComplete) nextId = completePeople()[0].id;
    openWallet(nextId);
    showToast('Record open: ' + personLabel(wallet));
    return;
  }
  renderAll();
  show('home');
}

/* ---- Start over: in-app warning popup (replaces window.confirm) ---- */

var eraseModalAction = null;
var eraseModalReturnFocus = null;

/** Preferred name, else legal name, else '' (caller says "this record"). */
function eraseNameFor(w) {
  if (!w || !w.patient) return '';
  return String(w.patient.pref || '').trim() || String(w.patient.name || '').trim();
}

function setEraseText(id, parts) {
  // parts: array of strings or { b: 'bold text' } — built safely, no innerHTML.
  var el = document.getElementById(id);
  if (!el) return;
  el.textContent = '';
  parts.forEach(function (part) {
    if (typeof part === 'string') {
      el.appendChild(document.createTextNode(part));
    } else {
      var strong = document.createElement('strong');
      strong.textContent = part.b;
      el.appendChild(strong);
    }
  });
}

function openEraseModal(opts) {
  var modal = document.getElementById('erase-modal');
  if (!modal) return;
  eraseModalAction = opts.onConfirm;
  eraseModalReturnFocus = document.activeElement;
  setText('erase-modal-title', opts.title);
  setEraseText('erase-modal-text', opts.text);
  setEraseText('erase-modal-tip', opts.tip);
  setText('erase-modal-keep', opts.keepLabel);
  setText('erase-modal-erase', opts.eraseLabel);
  modal.hidden = false;
  document.body.classList.add('modal-open');
  document.addEventListener('keydown', onEraseModalKey, true);
  var keep = document.getElementById('erase-modal-keep');
  if (keep) {
    // Focus the safe button, but keep the heading in view at large text sizes.
    try { keep.focus({ preventScroll: true }); } catch (e) { keep.focus(); }
  }
  var box = modal.querySelector('.erase-modal-box');
  if (box) box.scrollTop = 0;
}

function closeEraseModal() {
  var modal = document.getElementById('erase-modal');
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  eraseModalAction = null;
  document.body.classList.remove('modal-open');
  document.removeEventListener('keydown', onEraseModalKey, true);
  var back = eraseModalReturnFocus;
  eraseModalReturnFocus = null;
  if (back && typeof back.focus === 'function' && document.body.contains(back)) {
    try { back.focus(); } catch (e) { /* ignore */ }
  }
}

function confirmEraseModal() {
  var action = eraseModalAction;
  eraseModalReturnFocus = null;
  closeEraseModal();
  if (typeof action === 'function') action();
}

function onEraseModalKey(ev) {
  if (ev.key === 'Escape' || ev.key === 'Esc') {
    ev.preventDefault();
    closeEraseModal();
    return;
  }
  if (ev.key === 'Tab') {
    // Keep focus inside the popup.
    var keep = document.getElementById('erase-modal-keep');
    var erase = document.getElementById('erase-modal-erase');
    var active = document.activeElement;
    if (ev.shiftKey && (active === keep || !document.getElementById('erase-modal').contains(active))) {
      ev.preventDefault();
      erase.focus();
    } else if (!ev.shiftKey && (active === erase || !document.getElementById('erase-modal').contains(active))) {
      ev.preventDefault();
      keep.focus();
    }
  }
}

/** Name Start over shows: the same distinct label as Whose record? (v19). */
function eraseLabelFor(id, w) {
  if (!eraseNameFor(w)) return '';
  return pickerLabel(id, w);
}

/** Warning for one person. onConfirm runs only after "Yes, erase". */
function warnErasePerson(w, onConfirm, id) {
  var name = eraseLabelFor(id, w);
  openEraseModal({
    title: name ? 'Erase ' + recordOf(name) + '?' : 'Erase this record?',
    text: [
      'This will ', { b: 'permanently erase' },
      name
        ? ' all of ' + infoOf(name) + ' on this device \u2014 medicines, visits, photos and files, everything. '
        : ' all of the information in this record on this device \u2014 medicines, visits, photos and files, everything. ',
      { b: 'This cannot be undone.' }
    ],
    tip: ['Want to keep a copy first? Tap ', { b: 'Save a copy' }, ' before you erase.'],
    keepLabel: name ? 'Keep ' + recordOf(name) : 'Keep this record',
    eraseLabel: name ? 'Yes, erase ' + name : 'Yes, erase this record',
    onConfirm: onConfirm
  });
}

function eraseOnePerson(id) {
  var w = VisitWalletStore.getWallet(id);
  if (!w) return;
  var label = eraseLabelFor(id, w) || personLabel(w);
  warnErasePerson(w, function () {
    if (!VisitWalletStore.getWallet(id)) return;
    VisitWalletStore.removeWallet(id);
    var gone = recordOf(label); showToast(gone.charAt(0).toUpperCase() + gone.slice(1) + ' was erased.');
    finishErase(id);
  }, id);
}

function eraseEveryone() {
  if (exampleMode) return;
  var people = completePeople();
  var n = people.length;
  var names = people.map(function (p) { return p.pickLabel; });
  var nameList = names.length > 1
    ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]
    : (names[0] || '');
  openEraseModal({
    title: 'Erase everyone on this device?',
    text: [
      'This will ', { b: 'permanently erase' },
      ' all records for ' + (n === 1 ? 'the 1 person' : 'all ' + n + ' people') + ' on this device' +
        (nameList ? ' (' + nameList + ')' : '') +
        ' \u2014 medicines, visits, photos and files, everything. ',
      { b: 'This cannot be undone.' }
    ],
    tip: ['Want to keep copies first? Open each person and tap ', { b: 'Save a copy' }, ' before you erase.'],
    keepLabel: 'Keep everyone',
    eraseLabel: 'Yes, erase everyone',
    onConfirm: function () {
      VisitWalletStore.clearAll();
      walletId = null;
      wallet = VisitWalletStore.empty();
      renderAll();
      show('welcome');
    }
  });
}

function confirmStartOver() {
  if (exampleMode) {
    return;
  }
  var people = completePeople();
  if (people.length <= 1) {
    // One person: warning popup straight away.
    warnErasePerson(wallet, function () {
      exampleMode = false;
      VisitWalletStore.clearAll();
      walletId = null;
      wallet = VisitWalletStore.empty();
      renderAll();
      show('welcome');
    }, walletId);
    return;
  }
  // Several people: ask which one, or everyone (then the warning popup).
  var list = document.getElementById('start-over-list');
  if (list) {
    list.textContent = '';
    people.forEach(function (p) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice';
      btn.appendChild(document.createTextNode('Erase ' + recordOf(p.pickLabel)));
      var small = document.createElement('small');
      small.textContent = 'Only ' + p.pickLabel + (p.id === walletId ? ' (open now)' : '') + '. Others stay.';
      btn.appendChild(small);
      btn.onclick = function () { eraseOnePerson(p.id); };
      list.appendChild(btn);
    });
  }
  show('start-over');
}

function downloadRecord() {
  if (exampleMode) {
    showToast('Sample only — Save a copy is hidden in example mode.');
    return;
  }
  try {
    var json = VisitWalletStore.exportJSON(wallet);
    var blob = new Blob([json], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = exportFilename();
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ }
    }, 1500);
    showToast('Saved on this device. Keep a copy on USB or your own Drive/iCloud.');
  } catch (e) {
    alert('Could not save a copy. Please try again.');
  }
}

function pickImportFile() {
  if (exampleMode) {
    showToast('Sample only — Bring a copy back is hidden in example mode.');
    return;
  }
  var input = document.getElementById('import-file');
  if (!input) return;
  input.value = '';
  input.click();
}

function onImportFileChange(ev) {
  var input = ev && ev.target;
  var file = input && input.files && input.files[0];
  if (!file) return;

  var reader = new FileReader();
  reader.onload = function () {
    var imported;
    try {
      imported = VisitWalletStore.importJSON(String(reader.result || ''));
    } catch (e) {
      alert((e && e.message) ? e.message : 'Could not bring that copy back. Your current record was not changed.');
      return;
    }

    // A copy that was brought back is a finished record.
    imported.setupComplete = true;
    var label = personLabel(imported);
    var matchId = VisitWalletStore.findMatch(imported);
    var others = completePeople().length > (matchId ? 1 : 0);
    var msg = matchId
      ? 'Update ' + recordOf(label) + ' on this device with the copy you chose?'
      : 'Add ' + label + ' to this device from the copy you chose?';
    if (others) msg += ' Other people on this device stay as they are.';
    if (!window.confirm(msg)) {
      return;
    }

    exampleMode = false;
    addPersonReturnId = null;
    var res = VisitWalletStore.putWallet(imported, matchId);
    walletId = res.id;
    wallet = VisitWalletStore.getWallet(res.id) || imported;
    VisitWalletStore.pruneIncomplete(walletId);
    if (isRealPerson(walletId)) VisitWalletAccess.startTrialIfNeeded();
    if (!res.ok) {
      alert('Could not save the imported record on this device. It is open now, but may be in memory only.');
    }
    renderAll();
    show('home');
    showToast('Copy brought back. Your Doctor Packet is ready.');
  };
  reader.onerror = function () {
    alert('Could not read that file. Your current record was not changed.');
  };
  reader.readAsText(file);
}

function setDefaultVisitDate() {
  var d = new Date();
  var el = document.getElementById('v-date');
  if (el) el.value = d.toISOString().slice(0, 10);
}

function clearQueryFlags() {
  try {
    if (window.history && window.history.replaceState) {
      window.history.replaceState({}, '', window.location.pathname + window.location.hash);
    }
  } catch (e) { /* ignore */ }
}

function wirePhoneFields() {
  [
    's-phone', 's-actor-phone', 's-ec-phone', 's-pharm-phone',
    'pe-phone', 'pe-ec-phone',
    'ie-p-phone', 'ie-s-phone',
    'ph-phone'
  ].forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    function apply() {
      el.value = formatPhone(el.value);
    }
    el.addEventListener('input', apply);
    el.addEventListener('blur', apply);
  });
}

function boot() {
  var params = new URLSearchParams(window.location.search);
  var usedFlag = false;
  if (params.get('reset') === '1') {
    VisitWalletStore.clearAll();
    usedFlag = true;
  }
  // Once, before any demo person: anyone who already has a finished record
  // when this version first loads is a founding user (free for life).
  VisitWalletAccess.init(VisitWalletStore.listWallets().some(function (p) {
    return p.setupComplete && p.id !== 'demo-maggie';
  }));
  if (params.get('demo') === '1') {
    // Maggie is added (or refreshed) as her own person; nobody else is touched.
    var demo = VisitWalletStore.putWallet(VisitWalletStore.maggie(), 'demo-maggie');
    walletId = demo.id;
    wallet = VisitWalletStore.getWallet(demo.id);
    usedFlag = true;
  } else {
    // Loads people on this device (migrates the old single record automatically).
    VisitWalletStore.pruneIncomplete();
    walletId = VisitWalletStore.getActiveId();
    wallet = walletId ? VisitWalletStore.getWallet(walletId) : VisitWalletStore.empty();
  }
  if (usedFlag) clearQueryFlags();

  wirePhoneFields();
  renderAll();
  setDefaultVisitDate();

  if (!wallet.setupComplete) show('welcome');
  else show('home');
  // Welcome "I have a code" link: only show once unlocking actually works (Gumroad set up).
  var codeWrap = document.getElementById('welcome-code-wrap');
  if (codeWrap) codeWrap.hidden = !VisitWalletAccess.unlockAvailable();
  if (window.location.hash === '#unlock') openUnlock();
  window.addEventListener('hashchange', function () { if (window.location.hash === '#unlock') openUnlock(); });

  if (location.protocol === 'http:' || location.protocol === 'https:') {
    if ('serviceWorker' in navigator) {
      // One service worker for the whole site, kept at /sw.js (same address as before the move),
      // so phones that already have Visit Wallet keep the same one and simply update it.
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).then(function (reg) {
        // Check for a newer version when the app opens, and when it comes back from the background
        // (a Home Screen app can be resumed without reloading, which skips the browser's own check).
        // This only updates website files. Records are never touched.
        var last = 0;
        function check() {
          var now = Date.now();
          if (!reg || !reg.update || now - last < 60 * 60 * 1000) return;
          last = now;
          reg.update().catch(function () { /* offline: try later */ });
        }
        check();
        document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') check(); });
      }).catch(function () { /* offline cache optional */ });
    }
  }
}

boot();
