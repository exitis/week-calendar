/*
 Persistent local state, strict validation & key normalization, migration,
 deterministic week remapping, debounced saving, and separated Personal Data vs
 Shareable Settings backup/restore helpers.
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};
  var STORAGE_KEY = 'wk2';
  var LEGACY_KEY = 'wk';
  var SCHEMA_VERSION = 8;
  var WEEK_KEY_RE = /^(\d{4})-(\d{1,2})$/;
  var VALID_HEMI = ['in', 'n', 's', 'auto'];
  var VALID_THEMES = ['auto', 'dark', 'light'];
  var VALID_LANGS = ['en', 'hi'];
  var VALID_NUMERALS = ['devanagari', 'roman'];
  var VALID_TERMS = ['indian', 'standard'];
  var VALID_MONTH_PALETTES = ['season', 'stone', 'sage', 'dusk'];

  var saveTimer = 0;
  var onSaveError = null;

  var state = {
    start: 0,
    mode: 'jan1',
    theme: 'auto',
    lang: 'en',
    numerals: 'devanagari',
    terms: 'indian',
    hemi: 'in',
    lunar: 1,
    monthHighlight: 0,
    monthPalette: 'stone',
    guideDone: 0,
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

  /* Normalize "2026-01" -> "2026-1" and reject out-of-range week numbers */
  function normalizeWeekKey(key) {
    var m = WEEK_KEY_RE.exec(key);
    if (!m) return null;
    var yr = +m[1];
    var wn = +m[2];
    if (wn < 1 || wn > 53) return null;
    return yr + '-' + wn;
  }

  /* Truncate raw HTML safely without cutting inside an open <tag> or &entity; */
  function truncateHtmlSafe(str, maxLen) {
    if (str.length <= maxLen) return str;
    var cut = str.slice(0, maxLen);
    var lastLt = cut.lastIndexOf('<');
    var lastGt = cut.lastIndexOf('>');
    if (lastLt > lastGt) cut = cut.slice(0, lastLt);
    var lastAmp = cut.lastIndexOf('&');
    var lastSemi = cut.lastIndexOf(';');
    if (lastAmp > lastSemi && cut.length - lastAmp <= 10) cut = cut.slice(0, lastAmp);
    return cut;
  }

  function hasMeaningfulNoteText(str) {
    var plain = String(str || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;|&#160;/gi, ' ')
      .replace(/\u00a0|\u200b/g, ' ')
      .trim();
    return plain.length > 0;
  }

  function sanitizeEntries(rawNotes, rawRate) {
    var notes = {};
    var rate = {};
    if (isPlainObject(rawNotes)) {
      Object.keys(rawNotes).forEach(function (k) {
        var norm = normalizeWeekKey(k);
        if (norm && typeof rawNotes[k] === 'string' && hasMeaningfulNoteText(rawNotes[k])) {
          notes[norm] = truncateHtmlSafe(rawNotes[k], 12000);
        }
      });
    }
    if (isPlainObject(rawRate)) {
      Object.keys(rawRate).forEach(function (k) {
        var norm = normalizeWeekKey(k);
        var v = Number(rawRate[k]);
        if (norm && Number.isInteger(v) && v >= 1 && v <= 3) {
          rate[norm] = v;
        }
      });
    }
    return { notes: notes, rate: rate };
  }

  function normalizeSettings(target) {
    if (target.mode !== 'iso') target.mode = 'jan1';
    target.start = target.start === 1 || target.start === '1' ? 1 : 0;
    if (VALID_THEMES.indexOf(target.theme) < 0) target.theme = 'auto';
    if (VALID_LANGS.indexOf(target.lang) < 0) target.lang = 'en';
    if (VALID_NUMERALS.indexOf(target.numerals) < 0) target.numerals = 'devanagari';
    if (VALID_TERMS.indexOf(target.terms) < 0) target.terms = 'indian';
    if (VALID_HEMI.indexOf(target.hemi) < 0) target.hemi = 'in';
    target.lunar = target.lunar === 0 || target.lunar === false ? 0 : 1;
    target.monthHighlight = target.monthHighlight === 1 || target.monthHighlight === true || target.monthHighlight === '1' ? 1 : 0;
    if (target.monthPalette === 'sky') target.monthPalette = 'dusk';
    if (VALID_MONTH_PALETTES.indexOf(target.monthPalette) < 0) target.monthPalette = 'stone';
    target.guideDone = target.guideDone === 1 || target.guideDone === true ? 1 : 0;
  }

  function load() {
    var saved = readStorage(STORAGE_KEY);
    var legacy = readStorage(LEGACY_KEY);
    if (isPlainObject(saved)) {
      if (saved.start !== undefined) state.start = saved.start;
      if (saved.mode !== undefined) state.mode = saved.mode;
      if (saved.theme !== undefined) state.theme = saved.theme;
      if (saved.lang !== undefined) state.lang = saved.lang;
      if (saved.numerals !== undefined) state.numerals = saved.numerals;
      if (saved.terms !== undefined) state.terms = saved.terms;
      if (saved.hemi !== undefined) state.hemi = saved.hemi;
      if (saved.lunar !== undefined) state.lunar = saved.lunar;
      if (saved.monthHighlight !== undefined) state.monthHighlight = saved.monthHighlight;
      if (saved.monthPalette !== undefined) state.monthPalette = saved.monthPalette;
      if (saved.guideDone !== undefined) state.guideDone = saved.guideDone;
      if (saved.notes !== undefined) state.notes = saved.notes;
      if (saved.rate !== undefined) state.rate = saved.rate;
      state.ts = Number(saved.ts) || 0;
      state.v = Number(saved.v) || 0;
    } else if (isPlainObject(legacy)) {
      state.notes = legacy.notes;
      state.rate = legacy.rate;
      state.ts = 1;
      state.v = 0;
    }
    var cleaned = sanitizeEntries(state.notes, state.rate);
    state.notes = cleaned.notes;
    state.rate = cleaned.rate;
    normalizeSettings(state);
    var v = Number(state.v) || 0;
    if (v < SCHEMA_VERSION) {
      if (v < 4) state.theme = 'auto';
      if (v < 6 && state.hemi === 'auto') state.hemi = 'in';
      state.v = SCHEMA_VERSION;
    }
    return state;
  }

  function cancelPendingSave() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = 0;
    }
  }

  function writeNow(silent) {
    cancelPendingSave();
    state.ts = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      if (!silent && typeof onSaveError === 'function') onSaveError(err);
      return false;
    }
  }

  function scheduleSave(delayMs) {
    cancelPendingSave();
    saveTimer = setTimeout(function () { writeNow(false); }, delayMs == null ? 250 : delayMs);
  }

  function setSaveErrorHandler(fn) {
    onSaveError = fn;
  }

  function compareWeekKeys(a, b) {
    var pa = a.split('-');
    var pb = b.split('-');
    return (+pa[0] - +pb[0]) || (+pa[1] - +pb[1]);
  }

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
          out[nextKey] = truncateHtmlSafe(out[nextKey] + '<br><br>' + map[k], 12000);
        } else {
          out[nextKey] = map[k];
        }
      });
      return out;
    }

    state.notes = moveMap(state.notes, true);
    state.rate = moveMap(state.rate, false);
  }

  /* ---------- 1. Personal Data Backup (Notes & Ratings ONLY) ---------- */
  function exportDataBackup() {
    writeNow(true);
    return JSON.stringify({
      type: 'week-calendar-data',
      v: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      mode: state.mode,
      start: state.start,
      notes: state.notes,
      rate: state.rate
    }, null, 2);
  }

  function parseDataBackup(rawText) {
    var parsed = JSON.parse(String(rawText || '').trim());
    if (!isPlainObject(parsed)) {
      throw new Error('Invalid JSON format.');
    }
    if (parsed.type === 'week-calendar-settings') {
      throw new Error('This is a Settings preset — use Settings Import below.');
    }
    if (!isPlainObject(parsed.notes) && !isPlainObject(parsed.rate)) {
      throw new Error('No notes or ratings found in this JSON.');
    }
    var cleaned = sanitizeEntries(parsed.notes, parsed.rate);
    var srcMode = parsed.mode === 'iso' ? 'iso' : (parsed.mode === 'jan1' ? 'jan1' : state.mode);
    var srcStart = (parsed.start === 0 || parsed.start === '0') ? 0
      : ((parsed.start === 1 || parsed.start === '1') ? 1 : state.start);
    return {
      notes: cleaned.notes,
      rate: cleaned.rate,
      noteCount: Object.keys(cleaned.notes).length,
      rateCount: Object.keys(cleaned.rate).length,
      mode: srcMode,
      start: srcStart
    };
  }

  function applyDataBackup(backup) {
    state.notes = backup.notes;
    state.rate = backup.rate;
    /* Remap imported notes cleanly into the device's current calendar numbering */
    if (backup.mode !== state.mode || backup.start !== state.start) {
      remapEntries(backup.mode, backup.start);
    }
    writeNow(false);
  }

  /* ---------- 2. Shareable Settings Preset (NO Personal Data) ---------- */
  function exportSettingsBackup() {
    writeNow(true);
    return JSON.stringify({
      type: 'week-calendar-settings',
      v: SCHEMA_VERSION,
      theme: state.theme,
      lang: state.lang,
      numerals: state.numerals,
      terms: state.terms,
      hemi: state.hemi === 'auto' ? 'in' : state.hemi,
      lunar: state.lunar,
      monthHighlight: state.monthHighlight,
      monthPalette: state.monthPalette,
      mode: state.mode,
      start: state.start
    }, null, 2);
  }

  function parseSettingsBackup(rawText) {
    var parsed = JSON.parse(String(rawText || '').trim());
    if (!isPlainObject(parsed)) {
      throw new Error('Invalid JSON format.');
    }
    if (parsed.type === 'week-calendar-data') {
      throw new Error('This is a Personal Data backup — use Personal Data Import above.');
    }
    var out = {};
    var count = 0;
    if (VALID_THEMES.indexOf(parsed.theme) >= 0) { out.theme = parsed.theme; count++; }
    if (VALID_LANGS.indexOf(parsed.lang) >= 0) { out.lang = parsed.lang; count++; }
    if (VALID_NUMERALS.indexOf(parsed.numerals) >= 0) { out.numerals = parsed.numerals; count++; }
    if (VALID_TERMS.indexOf(parsed.terms) >= 0) { out.terms = parsed.terms; count++; }
    if (VALID_HEMI.indexOf(parsed.hemi) >= 0) { out.hemi = parsed.hemi === 'auto' ? 'in' : parsed.hemi; count++; }
    if (parsed.lunar !== undefined) {
      out.lunar = (parsed.lunar === 0 || parsed.lunar === false || parsed.lunar === '0') ? 0 : 1;
      count++;
    }
    if (parsed.monthHighlight !== undefined) {
      out.monthHighlight = (parsed.monthHighlight === 1 || parsed.monthHighlight === true || parsed.monthHighlight === '1') ? 1 : 0;
      count++;
    }
    var rawMp = parsed.monthPalette === 'sky' ? 'dusk' : parsed.monthPalette;
    if (VALID_MONTH_PALETTES.indexOf(rawMp) >= 0) {
      out.monthPalette = rawMp;
      count++;
    }
    if (parsed.mode === 'iso' || parsed.mode === 'jan1') { out.mode = parsed.mode; count++; }
    if (parsed.start === 0 || parsed.start === 1 || parsed.start === '0' || parsed.start === '1') {
      out.start = +parsed.start === 0 ? 0 : 1;
      count++;
    }
    if (!count) {
      throw new Error('No valid Week Calendar settings found.');
    }
    return out;
  }

  function applySettingsBackup(settings) {
    var oldMode = state.mode;
    var oldStart = state.start;
    var oldTheme = state.theme;
    var oldLang = state.lang;
    var oldNum = state.numerals;
    var oldTerms = state.terms;
    var oldHemi = state.hemi;
    var oldLunar = state.lunar;
    var oldMH = state.monthHighlight;
    var oldMP = state.monthPalette;

    if (settings.theme !== undefined) state.theme = settings.theme;
    if (settings.lang !== undefined) state.lang = settings.lang;
    if (settings.numerals !== undefined) state.numerals = settings.numerals;
    if (settings.terms !== undefined) state.terms = settings.terms;
    if (settings.hemi !== undefined) state.hemi = settings.hemi;
    if (settings.lunar !== undefined) state.lunar = settings.lunar;
    if (settings.monthHighlight !== undefined) state.monthHighlight = settings.monthHighlight;
    if (settings.monthPalette !== undefined) state.monthPalette = settings.monthPalette;
    if (settings.mode !== undefined) state.mode = settings.mode;
    if (settings.start !== undefined) state.start = settings.start;
    normalizeSettings(state);

    /* Preserve user's existing notes/ratings by remapping if week structure changed */
    remapEntries(oldMode, oldStart);
    writeNow(false);

    return {
      structureChanged: oldMode !== state.mode || oldStart !== state.start,
      appearanceChanged: oldTheme !== state.theme || oldHemi !== state.hemi || oldLunar !== state.lunar || oldLang !== state.lang || oldNum !== state.numerals || oldTerms !== state.terms || oldMH !== state.monthHighlight || oldMP !== state.monthPalette
    };
  }

  function applyExternalSync(rawJson) {
    var next = JSON.parse(rawJson);
    if (!isPlainObject(next)) return null;
    var nextTs = Number(next.ts) || 0;
    if (nextTs && state.ts && nextTs < state.ts) return null;
    cancelPendingSave();
    if (nextTs > state.ts) state.ts = nextTs;
    var cleaned = sanitizeEntries(next.notes, next.rate);
    var prevMode = state.mode;
    var prevStart = state.start;
    var prevTheme = state.theme;
    var prevLang = state.lang;
    var prevNum = state.numerals;
    var prevTerms = state.terms;
    var prevHemi = state.hemi;
    var prevLunar = state.lunar;
    var prevMH = state.monthHighlight;
    var prevMP = state.monthPalette;

    state.notes = cleaned.notes;
    state.rate = cleaned.rate;
    if (next.mode !== undefined) state.mode = next.mode;
    if (next.start !== undefined) state.start = next.start;
    if (next.theme !== undefined) state.theme = next.theme;
    if (next.lang !== undefined) state.lang = next.lang;
    if (next.numerals !== undefined) state.numerals = next.numerals;
    if (next.terms !== undefined) state.terms = next.terms;
    if (next.hemi !== undefined) state.hemi = next.hemi;
    if (next.lunar !== undefined) state.lunar = next.lunar;
    if (next.monthHighlight !== undefined) state.monthHighlight = next.monthHighlight;
    if (next.monthPalette !== undefined) state.monthPalette = next.monthPalette;
    normalizeSettings(state);

    return {
      structureChanged: prevMode !== state.mode || prevStart !== state.start,
      appearanceChanged: prevTheme !== state.theme || prevHemi !== state.hemi || prevLunar !== state.lunar || prevLang !== state.lang || prevNum !== state.numerals || prevTerms !== state.terms || prevMH !== state.monthHighlight || prevMP !== state.monthPalette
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
    saveNow: function () { return writeNow(false); },
    setSaveErrorHandler: setSaveErrorHandler,
    sanitizeEntries: sanitizeEntries,
    remapEntries: remapEntries,
    exportDataBackup: exportDataBackup,
    parseDataBackup: parseDataBackup,
    applyDataBackup: applyDataBackup,
    exportSettingsBackup: exportSettingsBackup,
    parseSettingsBackup: parseSettingsBackup,
    applySettingsBackup: applySettingsBackup,
    applyExternalSync: applyExternalSync,
    hasExistingData: hasExistingData
  };
})(typeof window !== 'undefined' ? window : globalThis);
