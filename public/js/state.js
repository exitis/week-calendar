/*
 Persistent local state, validation, migration, deterministic week remapping,
 debounced saving with failure reporting, and safe backup/restore helpers.
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};
  var STORAGE_KEY = 'wk2';
  var LEGACY_KEY = 'wk';
  var SCHEMA_VERSION = 5;
  var WEEK_KEY_RE = /^(\d{4})-(\d{1,2})$/;

  var saveTimer = 0;
  var onSaveError = null;

  var state = {
    start: 0,
    mode: 'jan1',
    theme: 'auto',
    hemi: 'auto',
    notes: {},
    rate: {},
    ts: 0,
    v: SCHEMA_VERSION
  };

  function isPlainObject(o) {
    return !!o && typeof o === 'object' && !Array.isArray(o);
  }

  function readStorage(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || 'null');
    } catch (e) {
      return null;
    }
  }

  function isValidWeekKey(key) {
    var m = WEEK_KEY_RE.exec(key);
    if (!m) return false;
    var wn = +m[2];
    return wn >= 1 && wn <= 53;
  }

  /* Keep only well-formed keys and values so corrupted backups can never break rendering */
  function sanitizeEntries(rawNotes, rawRate) {
    var notes = {};
    var rate = {};
    if (isPlainObject(rawNotes)) {
      Object.keys(rawNotes).forEach(function (k) {
        if (isValidWeekKey(k) && typeof rawNotes[k] === 'string' && rawNotes[k].trim()) {
          notes[k] = rawNotes[k];
        }
      });
    }
    if (isPlainObject(rawRate)) {
      Object.keys(rawRate).forEach(function (k) {
        var v = Number(rawRate[k]);
        if (isValidWeekKey(k) && Number.isInteger(v) && v >= 1 && v <= 3) {
          rate[k] = v;
        }
      });
    }
    return { notes: notes, rate: rate };
  }

  function normalizeSettings(target) {
    if (target.mode !== 'iso') target.mode = 'jan1';
    target.start = target.start == 1 ? 1 : 0;
    if (['auto', 'dark', 'light'].indexOf(target.theme) < 0) target.theme = 'auto';
    if (['auto', 'n', 's'].indexOf(target.hemi) < 0) target.hemi = 'auto';
  }

  function load() {
    var saved = readStorage(STORAGE_KEY);
    var legacy = readStorage(LEGACY_KEY);
    if (isPlainObject(saved)) {
      Object.assign(state, saved);
    } else if (isPlainObject(legacy)) {
      state.notes = legacy.notes;
      state.rate = legacy.rate;
      state.ts = 1;
    }
    var cleaned = sanitizeEntries(state.notes, state.rate);
    state.notes = cleaned.notes;
    state.rate = cleaned.rate;
    normalizeSettings(state);
    if ((state.v || 0) < SCHEMA_VERSION) {
      if ((state.v || 0) < 4) state.theme = 'auto';
      state.v = SCHEMA_VERSION;
    }
    return state;
  }

  function writeNow() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = 0;
    }
    state.ts = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      if (typeof onSaveError === 'function') onSaveError(err);
      return false;
    }
  }

  function scheduleSave(delayMs) {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(writeNow, delayMs == null ? 250 : delayMs);
  }

  function setSaveErrorHandler(fn) {
    onSaveError = fn;
  }

  /* Sort week keys chronologically so remap merges are always deterministic */
  function compareWeekKeys(a, b) {
    var pa = a.split('-');
    var pb = b.split('-');
    return (+pa[0] - +pb[0]) || (+pa[1] - +pb[1]);
  }

  /* Move every entry to the week that now contains its mid-week day when numbering changes */
  function remapEntries(oldMode, oldStart) {
    if (oldMode === state.mode && oldStart === state.start) return;
    var dates = WC.dates;

    function moveMap(map, isText) {
      var out = {};
      Object.keys(map).sort(compareWeekKeys).forEach(function (k) {
        var parts = k.split('-');
        var midMs = dates.weekOneStart(+parts[0], oldMode, oldStart) + (+parts[1] - 1) * dates.WEEK_MS + 3 * dates.DAY_MS;
        var next = dates.weekOf(midMs, state.mode, state.start);
        var nextKey = next[0] + '-' + next[1];
        if (out[nextKey] === undefined) {
          out[nextKey] = map[k];
        } else if (isText) {
          out[nextKey] += '\n\n' + map[k];
        } else {
          /* Deterministic: later chronological week wins on collision */
          out[nextKey] = map[k];
        }
      });
      return out;
    }

    state.notes = moveMap(state.notes, true);
    state.rate = moveMap(state.rate, false);
  }

  function exportBackup() {
    writeNow();
    return JSON.stringify({
      v: SCHEMA_VERSION,
      notes: state.notes,
      rate: state.rate,
      mode: state.mode,
      start: state.start,
      theme: state.theme,
      hemi: state.hemi
    });
  }

  function parseBackup(rawText) {
    var parsed = JSON.parse(rawText);
    if (!isPlainObject(parsed) || (!isPlainObject(parsed.notes) && !isPlainObject(parsed.rate))) {
      throw new Error('Invalid backup payload');
    }
    var cleaned = sanitizeEntries(parsed.notes, parsed.rate);
    return {
      notes: cleaned.notes,
      rate: cleaned.rate,
      noteCount: Object.keys(cleaned.notes).length,
      rateCount: Object.keys(cleaned.rate).length,
      mode: parsed.mode === 'iso' ? 'iso' : (parsed.mode === 'jan1' ? 'jan1' : null),
      start: parsed.start == 1 ? 1 : 0,
      theme: ['auto', 'dark', 'light'].indexOf(parsed.theme) >= 0 ? parsed.theme : null,
      hemi: ['auto', 'n', 's'].indexOf(parsed.hemi) >= 0 ? parsed.hemi : null
    };
  }

  function applyBackup(backup) {
    state.notes = backup.notes;
    state.rate = backup.rate;
    if (backup.mode) {
      remapEntries(backup.mode, backup.start);
    }
    if (backup.theme) state.theme = backup.theme;
    if (backup.hemi) state.hemi = backup.hemi;
    normalizeSettings(state);
    writeNow();
  }

  function applyExternalSync(rawJson) {
    var next = JSON.parse(rawJson);
    if (!isPlainObject(next)) return null;
    var cleaned = sanitizeEntries(next.notes, next.rate);
    var prevMode = state.mode;
    var prevStart = state.start;
    var prevTheme = state.theme;
    var prevHemi = state.hemi;

    state.notes = cleaned.notes;
    state.rate = cleaned.rate;
    if (next.mode !== undefined) state.mode = next.mode;
    if (next.start !== undefined) state.start = next.start;
    if (next.theme !== undefined) state.theme = next.theme;
    if (next.hemi !== undefined) state.hemi = next.hemi;
    normalizeSettings(state);

    return {
      structureChanged: prevMode !== state.mode || prevStart !== state.start,
      appearanceChanged: prevTheme !== state.theme || prevHemi !== state.hemi
    };
  }

  function hasExistingData() {
    return Object.keys(state.notes).length > 0 || Object.keys(state.rate).length > 0;
  }

  WC.state = {
    STORAGE_KEY: STORAGE_KEY,
    data: state,
    load: load,
    save: scheduleSave,
    saveNow: writeNow,
    setSaveErrorHandler: setSaveErrorHandler,
    sanitizeEntries: sanitizeEntries,
    remapEntries: remapEntries,
    exportBackup: exportBackup,
    parseBackup: parseBackup,
    applyBackup: applyBackup,
    applyExternalSync: applyExternalSync,
    hasExistingData: hasExistingData
  };
})(typeof window !== 'undefined' ? window : globalThis);
