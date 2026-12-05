/**
 * Visit Wallet — local-only persistence.
 * No cloud, no accounts. Data stays in this browser on this device.
 */
(function (global) {
  var KEY = 'visit-wallet.v2';
  var LEGACY_KEY = 'visit-wallet.v1';

  function emptyInsuranceSlot() {
    return { plan: '', id: '', group: '', phone: '' };
  }

  function emptyWallet() {
    return {
      version: 1,
      setupComplete: false,
      role: 'patient',
      patient: {
        name: '',
        pref: '',
        note: '',
        dob: '',
        phone: '',
        address: '',
        emergencyName: '',
        emergencyRelationship: '',
        emergencyPhone: '',
        emergency: ''
      },
      actor: {
        name: '',
        phone: '',
        relationship: ''
      },
      invitePatient: false,
      insurance: {
        primary: emptyInsuranceSlot(),
        secondary: emptyInsuranceSlot()
      },
      pharmacies: [],
      allergies: [],
      meds: [],
      problems: [],
      pastConditions: [],
      openItems: [],
      labs: [],
      shots: [],
      imaging: [],
      specialists: [],
      visits: [],
      attachments: [],
      files: [],
      nextAppointment: { date: '', who: '' },
      updatedAt: ''
    };
  }

  function normalizeInsurance(ins) {
    var out = {
      primary: emptyInsuranceSlot(),
      secondary: emptyInsuranceSlot()
    };
    if (!ins || typeof ins !== 'object') return out;

    if (ins.primary && typeof ins.primary === 'object') {
      out.primary.plan = ins.primary.plan || '';
      out.primary.id = ins.primary.id || '';
      out.primary.group = ins.primary.group || '';
      out.primary.phone = ins.primary.phone || '';
    }
    if (ins.secondary && typeof ins.secondary === 'object') {
      out.secondary.plan = ins.secondary.plan || '';
      out.secondary.id = ins.secondary.id || '';
      out.secondary.group = ins.secondary.group || '';
      out.secondary.phone = ins.secondary.phone || '';
    }

    // Backward compat: old { line, id }
    if ((!out.primary.plan && !out.primary.id) && (ins.line || ins.id)) {
      out.primary.plan = ins.line || '';
      out.primary.id = ins.id || '';
    }
    return out;
  }

  function maggieWallet() {
    var w = emptyWallet();
    w.setupComplete = true;
    w.role = 'helper';
    w.patient = {
      name: 'Margaret Ellis',
      pref: 'Maggie',
      dob: '03/14/1941',
      phone: '(321) 555-0198',
      address: '321 Ocean Ave, Melbourne, FL',
      emergencyName: 'Erik Ellis',
      emergencyRelationship: '',
      emergencyPhone: '(321) 555-0144',
      emergency: 'Erik Ellis · (321) 555-0144'
    };
    w.actor = {
      name: 'Maria',
      phone: '',
      relationship: 'caregiver'
    };
    w.insurance = {
      primary: {
        plan: 'Medicare',
        id: '1EG4-TE5-MK72',
        group: '',
        phone: '(800) 555-0100'
      },
      secondary: {
        plan: 'BCBS',
        id: 'XYZ987654',
        group: 'G-44021',
        phone: '(800) 555-0199'
      }
    };
    w.pharmacies = [
      { name: 'CVS Pharmacy', phone: '(321) 555-0170' },
      { name: 'Publix Pharmacy', phone: '(321) 555-0188' }
    ];
    w.allergies = ['Penicillin (rash)', 'Sulfa drugs'];
    w.meds = [
      'Lisinopril 10 mg daily',
      'Metformin 500 mg twice daily',
      'Atorvastatin 20 mg at bedtime',
      'Vitamin D3 2000 IU daily'
    ];
    w.problems = ['Type 2 diabetes', 'Hypertension', 'Osteoarthritis – knees'];
    w.pastConditions = ['Lymphoma – resolved'];
    w.openItems = [
      'Urology referral with Dr. Chen 07/28/2026 – waiting on results as of 08/12/2026',
      'Left ankle MRI 07/2026 – disc given to patient; one facility could not open images'
    ];
    w.labs = ['08/05/2026 – A1c 7.1%', '08/05/2026 – Creatinine 1.1'];
    w.imaging = ['07/18/2026 – MRI left ankle – images on disc with patient'];
    w.specialists = [
      'Urology – Dr. Chen – last seen 07/28/2026',
      'Primary care – Dr. Ruiz'
    ];
    w.visits = [
      '08/12/2026 – PCP Dr. Ruiz – follow-up; urology result not in chart',
      '07/28/2026 – Urology Dr. Chen – cystoscopy / evaluation'
    ];
    w.attachments = [
      '08/12/2026 – PCP Dr. Ruiz – follow-up',
      '07/28/2026 – Urology Dr. Chen – cystoscopy',
      '07/18/2026 – Imaging – left ankle MRI'
    ];
    w.updatedAt = '2026-08-22T00:00:00.000Z';
    return w;
  }


  function daisyWallet() {
    var w = emptyWallet();
    w.setupComplete = true;
    w.role = 'patient';
    w.patient = {
      name: 'Daisy McFlower',
      pref: 'Daisy',
      dob: '06/15/1948',
      phone: '(555) 010-2048',
      address: '12 Petunia Lane, Bloomville, FL',
      emergencyName: 'Rose McFlower',
      emergencyRelationship: 'daughter',
      emergencyPhone: '(555) 010-2099',
      emergency: 'Rose McFlower · daughter · (555) 010-2099'
    };
    w.actor = {
      name: '',
      phone: '',
      relationship: ''
    };
    w.insurance = {
      primary: {
        plan: 'Medicare',
        id: 'DEMO-DAISY-0001',
        group: '',
        phone: '(800) 555-0100'
      },
      secondary: {
        plan: 'Garden Care Supplement',
        id: 'FLORIST-42',
        group: 'DEMO',
        phone: '(800) 555-0142'
      }
    };
    w.pharmacies = [
      { name: 'Bloom Pharmacy', phone: '(555) 010-2211' },
      { name: 'Corner Drug', phone: '(555) 010-2233' }
    ];
    w.allergies = ['Bee sting (hives)', 'Codeine (nausea)'];
    w.meds = [
      'Amlodipine 5 mg daily',
      'Levothyroxine 75 mcg in the morning',
      'Calcium + Vitamin D twice daily',
      'Acetaminophen 500 mg as needed for joint pain'
    ];
    w.problems = ['Hypertension', 'Hypothyroidism', 'Osteoarthritis – hands'];
    w.pastConditions = ['Cataract surgery – right eye – 2022'];
    w.openItems = [
      'Hand X-ray results from 08/2026 – patient has paper copy; waiting to confirm with primary care',
      'Seasonal allergy shot schedule – confirm with allergist before spring'
    ];
    w.labs = ['08/10/2026 – TSH 2.4', '08/10/2026 – Creatinine 0.9'];
    w.shots = [{ what: 'Tetanus', date: 'August 2026', note: '' }];
    w.imaging = ['08/02/2026 – X-ray both hands – osteoarthritis; film with patient'];
    w.specialists = [
      'Rheumatology – Dr. Bloom – last seen 08/02/2026',
      'Primary care – Dr. Green'
    ];
    w.visits = [
      '08/20/2026 – PCP Dr. Green – meds reviewed; BP improved',
      '08/02/2026 – Rheumatology Dr. Bloom – hand pain; X-ray ordered'
    ];
    w.attachments = [
      '08/20/2026 – PCP Dr. Green – follow-up',
      '08/02/2026 – Rheumatology – hand X-ray'
    ];
    w.nextAppointment = { date: '2026-12-05', who: 'PCP Dr. Green' };
    w.updatedAt = '2026-09-01T00:00:00.000Z';
    return w;
  }

  function isPlainObject(v) {
    return v && typeof v === 'object' && !Array.isArray(v);
  }

  function merge(base, extra) {
    if (!isPlainObject(extra)) return base;
    var out = {};
    var k;
    for (k in base) {
      if (!Object.prototype.hasOwnProperty.call(base, k)) continue;
      if (Array.isArray(base[k])) {
        out[k] = Array.isArray(extra[k]) ? extra[k] : base[k].slice();
      } else if (isPlainObject(base[k])) {
        out[k] = merge(base[k], extra[k]);
      } else {
        out[k] = extra[k] !== undefined ? extra[k] : base[k];
      }
    }
    for (k in extra) {
      if (Object.prototype.hasOwnProperty.call(extra, k) && out[k] === undefined) {
        out[k] = extra[k];
      }
    }
    return out;
  }

  /* Shots (v22): each line is { what, date, note }; every part optional.
   * Older copies have no shots field at all; that reads as an empty list. */
  function normalizeShots(list) {
    if (!Array.isArray(list)) return [];
    var out = [];
    list.forEach(function (x) {
      var o;
      if (typeof x === 'string') o = { what: x.trim(), date: '', note: '' };
      else if (isPlainObject(x)) o = { what: String(x.what || '').trim(), date: String(x.date || '').trim(), note: String(x.note || '').trim() };
      else return;
      if (o.what || o.date || o.note) out.push(o);
    });
    return out;
  }

  function normalizeWallet(wallet) {
    if (!wallet) return emptyWallet();
    wallet.insurance = normalizeInsurance(wallet.insurance);
    if (!Array.isArray(wallet.pharmacies)) wallet.pharmacies = [];
    wallet.shots = normalizeShots(wallet.shots);
    return wallet;
  }


  function looksLikeWallet(data) {
    return isPlainObject(data) && (data.patient !== undefined || data.version !== undefined);
  }

  function exportJSON(wallet) {
    var w = normalizeWallet(merge(emptyWallet(), wallet || {}));
    return JSON.stringify(w, null, 2);
  }

  function importJSON(raw) {
    var data;
    try {
      data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch (e) {
      throw new Error('That file could not be read as a Visit Wallet copy.');
    }
    // Defensive: a whole-device roster file — take the open person only.
    if (isPlainObject(data) && isPlainObject(data.wallets)) {
      var pick = data.wallets[data.activeId] || data.wallets[Object.keys(data.wallets)[0]];
      data = pick;
    }
    if (!looksLikeWallet(data)) {
      throw new Error('That file does not look like a Visit Wallet record.');
    }
    return normalizeWallet(merge(emptyWallet(), data));
  }

  /* ---------- Multi-person roster (v2) ----------
   * Stored under KEY (visit-wallet.v2):
   *   { version: 2, activeId: "id", legacyId: "id"|null, wallets: { id: wallet } }
   * Each wallet is the same single-wallet object that Save a copy writes.
   * The old single wallet under LEGACY_KEY (visit-wallet.v1) is migrated on
   * first load. The v1 copy is left untouched (so an older cached app page
   * cannot wipe anyone) until that person, or everyone, is erased.
   */
  var persistOk = true;
  var memoryRoster = null;

  function formatPhone(value) {
    var digits = String(value || '').replace(/\D/g, '');
    if (digits.length >= 11 && digits.charAt(0) === '1') digits = digits.slice(1);
    digits = digits.slice(0, 10);
    if (!digits.length) return '';
    if (digits.length < 4) return '(' + digits;
    if (digits.length < 7) return '(' + digits.slice(0, 3) + ') ' + digits.slice(3);
    return '(' + digits.slice(0, 3) + ') ' + digits.slice(3, 6) + '-' + digits.slice(6);
  }

  function probeStorage() {
    try {
      var probe = KEY + '.probe';
      localStorage.setItem(probe, '1');
      localStorage.removeItem(probe);
      persistOk = true;
      return true;
    } catch (e) {
      persistOk = false;
      return false;
    }
  }

  function newId() {
    try {
      if (global.crypto && typeof global.crypto.randomUUID === 'function') {
        return global.crypto.randomUUID();
      }
    } catch (e) { /* fall through */ }
    return 'w-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function emptyRoster() {
    return { version: 2, activeId: null, legacyId: null, wallets: {} };
  }

  function looksLikeRoster(data) {
    return isPlainObject(data) && isPlainObject(data.wallets);
  }

  function normalizeRoster(data) {
    var r = emptyRoster();
    if (!looksLikeRoster(data)) return r;
    Object.keys(data.wallets).forEach(function (id) {
      var w = data.wallets[id];
      if (isPlainObject(w)) r.wallets[id] = normalizeWallet(merge(emptyWallet(), w));
    });
    r.legacyId = data.legacyId && r.wallets[data.legacyId] ? data.legacyId : null;
    r.activeId = data.activeId && r.wallets[data.activeId] ? data.activeId : null;
    if (!r.activeId) {
      var ids = Object.keys(r.wallets);
      for (var i = 0; i < ids.length; i++) {
        if (r.wallets[ids[i]].setupComplete) { r.activeId = ids[i]; break; }
      }
      if (!r.activeId && ids.length) r.activeId = ids[0];
    }
    return r;
  }

  /** Wrap an old single wallet (patient / setupComplete, no wallets) as a roster. */
  function rosterFromSingle(single) {
    var r = emptyRoster();
    var id = newId();
    r.wallets[id] = normalizeWallet(merge(emptyWallet(), single));
    r.activeId = id;
    r.legacyId = id;
    return r;
  }

  function readJSON(key) {
    var raw = localStorage.getItem(key);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
  }

  function writeRoster(r) {
    memoryRoster = r;
    if (!probeStorage()) return false;
    try {
      localStorage.setItem(KEY, JSON.stringify(r));
      persistOk = true;
      return true;
    } catch (e) {
      persistOk = false;
      return false;
    }
  }

  function removeLegacy() {
    try { localStorage.removeItem(LEGACY_KEY); } catch (e) { /* ignore */ }
  }

  /** Full roster. Migrates visit-wallet.v1 on first load. */
  function loadAll() {
    probeStorage();
    if (!persistOk) {
      return normalizeRoster(memoryRoster || emptyRoster());
    }
    try {
      var data = readJSON(KEY);
      if (looksLikeRoster(data)) {
        var r = normalizeRoster(data);
        memoryRoster = r;
        return r;
      }
      // Migration: old single-wallet object under v1 (or, defensively, under v2).
      var single = looksLikeWallet(data) ? data : readJSON(LEGACY_KEY);
      if (looksLikeRoster(single)) {
        var r2 = normalizeRoster(single);
        writeRoster(r2);
        return r2;
      }
      if (looksLikeWallet(single)) {
        var migrated = rosterFromSingle(single);
        writeRoster(migrated);
        return migrated;
      }
      return emptyRoster();
    } catch (e) {
      return normalizeRoster(memoryRoster || emptyRoster());
    }
  }

  function displayName(w) {
    if (!w || !w.patient) return 'New person';
    var pref = String(w.patient.pref || '').trim();
    var name = String(w.patient.name || '').trim();
    return pref || name || 'New person';
  }

  /* ---------- Telling people apart (v18) ----------
   * Picker label = preferred name (or first word of legal name)
   * + last initial from the legal name, e.g. "Mary B."
   * + the optional "Nickname or note", e.g. "Mary B. \u00b7 Tuesdays".
   * If two people on this device still look the same, add the birth year.
   * displayName() above is unchanged (Start over keeps using it).
   */
  var NAME_SUFFIX = /^(jr|sr|ii|iii|iv|v)\.?,?$/i;

  function lastInitial(legal) {
    var words = String(legal || '').trim().split(/\s+/).filter(Boolean);
    while (words.length > 1 && NAME_SUFFIX.test(words[words.length - 1])) words.pop();
    if (words.length < 2) return '';
    var letters = words[words.length - 1].replace(/^[^A-Za-z\u00C0-\u024F]+/, '');
    return letters ? letters.charAt(0).toUpperCase() + '.' : '';
  }

  function shortName(w) {
    if (!w || !w.patient) return 'New person';
    var legal = String(w.patient.name || '').trim();
    var pref = String(w.patient.pref || '').trim();
    var base = pref || legal.split(/\s+/)[0] || '';
    if (!base) return 'New person';
    var init = lastInitial(legal);
    // Skip the initial if the preferred name already includes the last name.
    var legalWords = legal.toLowerCase().split(/\s+/);
    var prefWords = base.toLowerCase().split(/\s+/);
    if (prefWords.length > 1 && legalWords.indexOf(prefWords[prefWords.length - 1]) > 0) init = '';
    return init ? base + ' ' + init : base;
  }

  function pickLabel(w) {
    var s = shortName(w);
    var note = String((w && w.patient && w.patient.note) || '').trim();
    return note ? s + ' \u00b7 ' + note : s;
  }

  function birthYear(dob) {
    var m = String(dob || '').match(/(\d{4})/);
    return m ? m[1] : '';
  }

  /** Labels for everyone finished on this device, with birth year added to look-alikes. */
  function pickLabels(r) {
    r = r || loadAll();
    var ids = Object.keys(r.wallets).filter(function (id) { return r.wallets[id].setupComplete; });
    var out = {};
    var groups = {};
    ids.forEach(function (id) {
      out[id] = pickLabel(r.wallets[id]);
      var key = out[id].toLowerCase();
      (groups[key] = groups[key] || []).push(id);
    });
    Object.keys(groups).forEach(function (key) {
      if (groups[key].length < 2) return;
      groups[key].forEach(function (id) {
        var y = birthYear(r.wallets[id].patient.dob);
        if (y) out[id] += ' \u00b7 born ' + y;
      });
    });
    return out;
  }

  /** The label for one person, as shown on Home and in Whose record? */
  function pickLabelFor(id, w) {
    var labels = pickLabels();
    if (id && labels[id]) return labels[id];
    return pickLabel(w || (id && getWallet(id)));
  }

  function listWallets() {
    var r = loadAll();
    var picks = pickLabels(r);
    return Object.keys(r.wallets).map(function (id) {
      var w = r.wallets[id];
      return {
        id: id,
        label: displayName(w),
        pickLabel: picks[id] || pickLabel(w),
        note: w.patient.note || '',
        name: w.patient.name || '',
        pref: w.patient.pref || '',
        dob: w.patient.dob || '',
        setupComplete: !!w.setupComplete,
        active: id === r.activeId
      };
    });
  }

  function getActiveId() {
    return loadAll().activeId;
  }

  function getActive() {
    var r = loadAll();
    return r.activeId ? r.wallets[r.activeId] : emptyWallet();
  }

  function getWallet(id) {
    var r = loadAll();
    return r.wallets[id] || null;
  }

  function setActive(id) {
    var r = loadAll();
    if (!r.wallets[id]) return false;
    r.activeId = id;
    writeRoster(r);
    return true;
  }

  /** Write this person into the roster (does not touch anyone else). */
  function saveActive(wallet, id) {
    if (!wallet) return persistOk;
    var r = loadAll();
    var wid = id || r.activeId || newId();
    wallet.insurance = normalizeInsurance(wallet.insurance);
    wallet.updatedAt = new Date().toISOString();
    r.wallets[wid] = wallet;
    r.activeId = wid;
    return writeRoster(r);
  }

  /** Add or replace one person (e.g. Bring a copy back). Other people stay. */
  function putWallet(wallet, id) {
    var r = loadAll();
    var wid = id || newId();
    r.wallets[wid] = normalizeWallet(merge(emptyWallet(), wallet || {}));
    r.activeId = wid;
    var ok = writeRoster(r);
    return { id: wid, ok: ok };
  }

  /** New blank person. Becomes the open record. Others untouched. */
  function addPerson() {
    var r = loadAll();
    var id = newId();
    r.wallets[id] = emptyWallet();
    r.activeId = id;
    writeRoster(r);
    return { id: id, wallet: r.wallets[id] };
  }

  /** Find an existing person with the same name + date of birth. */
  function findMatch(wallet) {
    if (!wallet || !wallet.patient) return null;
    var name = String(wallet.patient.name || '').trim().toLowerCase();
    var dob = String(wallet.patient.dob || '').trim();
    if (!name) return null;
    var r = loadAll();
    var ids = Object.keys(r.wallets);
    for (var i = 0; i < ids.length; i++) {
      var p = r.wallets[ids[i]].patient || {};
      if (String(p.name || '').trim().toLowerCase() === name &&
          String(p.dob || '').trim() === dob) {
        return ids[i];
      }
    }
    return null;
  }

  /** Erase one person. Returns the id now open (another person) or null. */
  function removeWallet(id) {
    var r = loadAll();
    if (!r.wallets[id]) return r.activeId;
    delete r.wallets[id];
    if (r.legacyId === id) {
      r.legacyId = null;
      removeLegacy();
    }
    if (r.activeId === id) {
      r.activeId = null;
      var ids = Object.keys(r.wallets);
      for (var i = 0; i < ids.length; i++) {
        if (r.wallets[ids[i]].setupComplete) { r.activeId = ids[i]; break; }
      }
    }
    writeRoster(r);
    return r.activeId;
  }

  /** Drop unfinished blank people (abandoned setup), except keepId. */
  function pruneIncomplete(keepId) {
    var r = loadAll();
    var changed = false;
    Object.keys(r.wallets).forEach(function (id) {
      if (id !== keepId && !r.wallets[id].setupComplete) {
        delete r.wallets[id];
        if (r.legacyId === id) { r.legacyId = null; removeLegacy(); }
        changed = true;
      }
    });
    if (changed) {
      if (!r.wallets[r.activeId]) {
        r.activeId = null;
        var ids = Object.keys(r.wallets);
        for (var i = 0; i < ids.length; i++) {
          if (r.wallets[ids[i]].setupComplete) { r.activeId = ids[i]; break; }
        }
      }
      writeRoster(r);
    }
    return r.activeId;
  }

  function hasCompleteWallet() {
    return listWallets().some(function (x) { return x.setupComplete; });
  }

  /** Erase everyone on this device. */
  function clearAll() {
    memoryRoster = null;
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    removeLegacy();
  }

  /* Back-compat single-wallet helpers (act on the open person). */
  function load() { return getActive(); }
  function save(wallet) { return saveActive(wallet); }

  global.VisitWalletStore = {
    KEY: KEY,
    LEGACY_KEY: LEGACY_KEY,
    empty: emptyWallet,
    maggie: maggieWallet,
    daisy: daisyWallet,
    normalizeShots: normalizeShots,
    merge: merge,
    normalizeInsurance: normalizeInsurance,
    exportJSON: exportJSON,
    importJSON: importJSON,
    load: load,
    save: save,
    clear: clearAll,
    loadAll: loadAll,
    listWallets: listWallets,
    displayName: displayName,
    shortName: shortName,
    pickLabel: pickLabel,
    pickLabels: pickLabels,
    pickLabelFor: pickLabelFor,
    getActive: getActive,
    getActiveId: getActiveId,
    getWallet: getWallet,
    setActive: setActive,
    saveActive: saveActive,
    putWallet: putWallet,
    addPerson: addPerson,
    findMatch: findMatch,
    removeWallet: removeWallet,
    clearOne: removeWallet,
    clearAll: clearAll,
    pruneIncomplete: pruneIncomplete,
    hasCompleteWallet: hasCompleteWallet,
    formatPhone: formatPhone,
    canPersist: function () { return persistOk; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
