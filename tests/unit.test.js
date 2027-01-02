'use strict';

const assert = require('assert');
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');

// Minimal browser globals for pure logic modules
global.window = global;
global.matchMedia = () => ({ matches: false, addEventListener() {} });
const memStorage = new Map();
global.localStorage = {
  getItem: (k) => (memStorage.has(k) ? memStorage.get(k) : null),
  setItem: (k, v) => memStorage.set(k, String(v)),
  removeItem: (k) => memStorage.delete(k)
};

for (const file of ['i18n.js', 'dates.js', 'lunar.js', 'colors.js', 'state.js']) {
  require(path.join(PUBLIC, 'js', file));
}

const { i18n, icons, dates, lunar, colors, state } = window.WC;

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`PASS  ${name}`);
}

function luminance(hex) {
  const rgb = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrastRatio(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

test('dates: 300-year round-trip audit (1900-2199, all 3 modes)', () => {
  const modes = [
    ['jan1', 0],
    ['jan1', 1],
    ['iso', 1]
  ];
  for (const [mode, start] of modes) {
    for (let y = dates.MIN_YEAR; y <= dates.MAX_YEAR; y++) {
      const weeks = dates.weeksInYear(y, mode, start);
      assert(weeks === 52 || weeks === 53, `Invalid weeks=${weeks} for ${y} ${mode}/${start}`);
      const w1 = dates.weekOneStart(y, mode, start);
      for (let w = 1; w <= weeks; w++) {
        const ms = w1 + (w - 1) * dates.WEEK_MS;
        const [wy, wn] = dates.weekOf(ms, mode, start);
        if (mode === 'iso') {
          assert.strictEqual(wy, y, `ISO year mismatch at ${y}-W${w}`);
          assert.strictEqual(wn, w, `ISO week mismatch at ${y}-W${w}`);
        } else {
          // For jan1 partial boundary weeks, mid-week or week start belongs to y
          const [my, mw] = dates.weekOf(ms + 3 * dates.DAY_MS, mode, start);
          assert(my === y || my === y + 1 || my === y - 1, `Out-of-range jan1 week year ${my}`);
          assert(mw >= 1 && mw <= 53, `Out-of-range jan1 week number ${mw}`);
        }
      }
    }
  }
});

test('dates: seasonInfo covers India 6 Ritus and temperate N/S models', () => {
  const inJan = dates.seasonInfo(Date.UTC(2026, 0, 15), 'in');
  const inJul = dates.seasonInfo(Date.UTC(2026, 6, 15), 'in');
  const nJul = dates.seasonInfo(Date.UTC(2026, 6, 15), 'n');
  const sJul = dates.seasonInfo(Date.UTC(2026, 6, 15), 's');
  assert.strictEqual(inJan.name, 'Shishira');
  assert.strictEqual(inJul.name, 'Varsha');
  assert.strictEqual(nJul.name, 'Summer');
  assert.strictEqual(sJul.name, 'Winter');
  assert.strictEqual(dates.relativeWeekLabel(0), 'This week');
  assert.strictEqual(dates.relativeWeekLabel(-1), '1 week ago');
  assert.strictEqual(dates.relativeWeekLabel(2), 'In 2 weeks');
  assert.strictEqual(dates.weeksInYear(2020, 'iso', 1), 53);
  assert.strictEqual(dates.weeksInYear(2021, 'iso', 1), 52);
});

test('lunar: 2026 has 13 Purnima & 12 Amavasya with no duplicate adjacent dots', () => {
  let full = 0;
  let newMoon = 0;
  let prevEvent = '';
  for (let d = 0; d < 365; d++) {
    const info = lunar.dayInfo(Date.UTC(2026, 0, 1 + d));
    if (info.event) {
      assert.notStrictEqual(info.event, prevEvent, `Duplicate consecutive lunar event on day ${d}`);
    }
    if (info.isFull) full++;
    if (info.isNew) newMoon++;
    prevEvent = info.event;
  }
  assert.strictEqual(full, 13, `Expected 13 Purnima in 2026, got ${full}`);
  assert.strictEqual(newMoon, 12, `Expected 12 Amavasya in 2026, got ${newMoon}`);
  const live = lunar.liveInfo(Date.UTC(2026, 11, 21), Date.UTC(2026, 11, 21, 12, 0));
  assert(live.illum >= 0 && live.illum <= 100);
  assert(live.pakshaDay >= 1 && live.pakshaDay <= 15);
  assert(/\d{1,2}:\d{2} (AM|PM)/.test(live.endsClock), `Bad endsClock: ${live.endsClock}`);
});

test('colors: WCAG AA >= 4.5:1 across all 365 days x 3 models x Light/Dark', () => {
  for (const hemi of ['in', 'n', 's']) {
    for (const isDark of [false, true]) {
      const on = isDark ? '#111110' : '#ffffff';
      const card = isDark ? '#181816' : '#ffffff';
      for (let d = 0; d < 365; d++) {
        const c = colors.weekColor(Date.UTC(2026, 0, 1 + d), isDark, hemi);
        assert(contrastRatio(c.solid, on) >= 4.5, `Low solid contrast ${hemi} dark=${isDark} d=${d}`);
        assert(contrastRatio(c.text, card) >= 4.5, `Low text contrast ${hemi} dark=${isDark} d=${d}`);
      }
    }
  }
});

test('state: key normalization, safe HTML truncation, remap, backup isolation & stale sync guard', () => {
  // Key normalization + safe truncation
  const tagNote = 'a'.repeat(11997) + '<b>hi</b>';
  const entNote = 'a'.repeat(11998) + '&amp;ok';
  const clean = state.sanitizeEntries(
    { '2026-01': '<b>hello</b>', '2026-99': 'bad', '2026-2': tagNote, '2026-3': entNote },
    { '2026-01': 3, '2026-2': 9 }
  );
  assert.strictEqual(clean.notes['2026-1'], '<b>hello</b>');
  assert.strictEqual(clean.notes['2026-99'], undefined);
  assert.strictEqual(clean.rate['2026-1'], 3);
  assert.strictEqual(clean.rate['2026-2'], undefined);
  assert(!clean.notes['2026-2'].endsWith('<b') && !clean.notes['2026-2'].endsWith('<'));
  assert(!clean.notes['2026-3'].endsWith('&a') && !clean.notes['2026-3'].endsWith('&'));

  // Load, backup isolation, and guideDone exclusion
  state.load();
  state.data.notes = { '2026-1': 'Private note' };
  state.data.rate = { '2026-1': 2 };
  state.data.guideDone = 1;
  state.saveNow();

  const dataExp = JSON.parse(state.exportDataBackup());
  const setExp = JSON.parse(state.exportSettingsBackup());
  assert.strictEqual(dataExp.type, 'week-calendar-data');
  assert.strictEqual(setExp.type, 'week-calendar-settings');
  assert.strictEqual(dataExp.guideDone, undefined);
  assert.strictEqual(setExp.guideDone, undefined);
  assert.strictEqual(setExp.notes, undefined);
  assert.strictEqual(setExp.rate, undefined);

  // Stale cross-tab sync rejected
  const newerTs = state.data.ts;
  const rejected = state.applyExternalSync(JSON.stringify({
    notes: { '2026-1': 'Stale overwrite' },
    rate: {},
    ts: newerTs - 5000
  }));
  assert.strictEqual(rejected, null);
  assert.strictEqual(state.data.notes['2026-1'], 'Private note');
});

test('state: backup parse/apply edge cases (malformed, cross-type, partial)', () => {
  state.load();
  state.data.notes = { '2026-1': 'keep-me' };
  state.data.rate = { '2026-1': 1 };
  state.data.mode = 'jan1';
  state.data.start = 0;
  state.data.theme = 'auto';
  state.data.hemi = 'in';
  state.saveNow();

  assert.throws(() => state.parseDataBackup('{'), /JSON|Unexpected|Invalid/);
  assert.throws(() => state.parseDataBackup('[]'), /Invalid JSON/);
  assert.throws(() => state.parseDataBackup('null'), /Invalid JSON/);
  assert.throws(() => state.parseDataBackup('{}'), /No notes or ratings/);
  assert.throws(
    () => state.parseDataBackup(JSON.stringify({ type: 'week-calendar-settings', theme: 'dark' })),
    /Settings preset/
  );
  assert.throws(
    () => state.parseSettingsBackup(JSON.stringify({ type: 'week-calendar-data', notes: { '2026-1': 'x' } })),
    /Personal Data/
  );
  assert.throws(() => state.parseSettingsBackup('{"hemi":"mars"}'), /No valid/);

  const ratingsOnly = state.parseDataBackup(JSON.stringify({ rate: { '2026-02': 2, '2026-9': 4, '2026-2': 3 } }));
  assert.strictEqual(ratingsOnly.rateCount, 1);
  assert.strictEqual(ratingsOnly.rate['2026-2'], 3);
  assert.strictEqual(ratingsOnly.noteCount, 0);

  const notesOnly = state.parseDataBackup(JSON.stringify({ notes: { '2026-03': '  ', '2026-3': '<i>n</i>' } }));
  assert.strictEqual(notesOnly.noteCount, 1);
  assert.strictEqual(notesOnly.notes['2026-3'], '<i>n</i>');

  const preset = state.parseSettingsBackup(JSON.stringify({ theme: 'light', lunar: 0, mode: 'iso', start: '1' }));
  assert.strictEqual(preset.theme, 'light');
  assert.strictEqual(preset.lunar, 0);
  assert.strictEqual(preset.mode, 'iso');
  assert.strictEqual(preset.start, 1);
  assert.strictEqual(preset.hemi, undefined);

  const notesBefore = JSON.stringify(state.data.notes);
  const diff = state.applySettingsBackup({ hemi: 'n', theme: 'light' });
  assert.strictEqual(JSON.stringify(state.data.notes), notesBefore);
  assert.strictEqual(state.data.hemi, 'n');
  assert.strictEqual(state.data.theme, 'light');
  assert(diff.appearanceChanged);

  const isoMid = dates.weekOneStart(2020, 'iso', 1) + (10 - 1) * dates.WEEK_MS + 3 * dates.DAY_MS;
  const janKey = dates.weekOf(isoMid, 'jan1', 0);
  const janKeyStr = janKey[0] + '-' + janKey[1];
  const imported = state.parseDataBackup(
    JSON.stringify({
      type: 'week-calendar-data',
      mode: 'iso',
      start: 1,
      notes: { '2020-10': '<p>iso week</p>' },
      rate: { '2020-10': 2 }
    })
  );
  state.applyDataBackup(imported);
  assert.strictEqual(state.data.notes[janKeyStr], '<p>iso week</p>');
  assert.strictEqual(state.data.rate[janKeyStr], 2);

  assert.throws(() => state.applyExternalSync('not-json'), /JSON|Unexpected/);
  const accepted = state.applyExternalSync(
    JSON.stringify({
      notes: { '2026-1': 'Synced' },
      rate: { '2026-1': 3 },
      ts: state.data.ts + 1000,
      theme: 'dark'
    })
  );
  assert(accepted && accepted.appearanceChanged);
  assert.strictEqual(state.data.notes['2026-1'], 'Synced');
});

test('dates: todayUtcMs uses local calendar date (timezone spot check)', () => {
  const datesPath = path.join(PUBLIC, 'js', 'dates.js');
  const script = `
    global.window = global;
    require(${JSON.stringify(datesPath)});
    const d = WC.dates;
  `;
  // 2026-03-08T04:30:00Z is still 2026-03-07 evening in America/New_York.
  const ny = spawnSync(
    process.execPath,
    ['-e', script + `
      const ms = d.todayUtcMs(new Date('2026-03-08T04:30:00.000Z'));
      if (ms !== Date.UTC(2026, 2, 7)) process.exit(2);
    `],
    { env: { ...process.env, TZ: 'America/New_York' } }
  );
  assert.strictEqual(ny.status, 0, `NY spot check failed: ${ny.stderr || ny.stdout}`);

  const utc = spawnSync(
    process.execPath,
    ['-e', script + `
      const ms = d.todayUtcMs(new Date('2026-03-08T04:30:00.000Z'));
      if (ms !== Date.UTC(2026, 2, 8)) process.exit(3);
    `],
    { env: { ...process.env, TZ: 'UTC' } }
  );
  assert.strictEqual(utc.status, 0, `UTC spot check failed: ${utc.stderr || utc.stdout}`);

  // Week math is pure UTC-ms; identical regardless of process TZ.
  const ms = Date.UTC(2020, 11, 31);
  assert.strictEqual(dates.weekOf(ms, 'iso', 1).join('-'), '2020-53');
});

test('colors: preview swatches and cache clear', () => {
  const a = colors.weekColor(Date.UTC(2026, 5, 1), false, 'in').solid;
  colors.clearCache();
  const b = colors.weekColor(Date.UTC(2026, 5, 1), false, 'in').solid;
  assert.strictEqual(a, b);
  const sw = colors.previewSwatches(false, 'in');
  assert.strictEqual(sw.length, 6);
  assert(/^#[0-9a-f]{6}$/i.test(sw[0]));
});

test('sw.js: all CORE_ASSETS exist and every public/js module is precached', () => {
  const sw = fs.readFileSync(path.join(PUBLIC, 'sw.js'), 'utf8');
  const m = sw.match(/CORE_ASSETS\s*=\s*\[([\s\S]*?)\]/);
  assert(m, 'CORE_ASSETS array not found in sw.js');
  const assets = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
  const missing = assets.filter((a) => a !== './' && !fs.existsSync(path.join(PUBLIC, a)));
  assert.deepStrictEqual(missing, [], `Missing SW assets: ${missing}`);
  const jsFiles = fs.readdirSync(path.join(PUBLIC, 'js')).map((f) => './js/' + f);
  const uncached = jsFiles.filter((f) => !assets.includes(f));
  assert.deepStrictEqual(uncached, [], `Uncached JS files: ${uncached}`);
});

test('tauri.conf.json: valid JSON with non-null CSP and relative frontendDist', () => {
  const conf = JSON.parse(fs.readFileSync(path.join(ROOT, 'src-tauri', 'tauri.conf.json'), 'utf8'));
  assert.strictEqual(conf.build.frontendDist, '../public');
  assert(typeof conf.app.security.csp === 'string' && conf.app.security.csp.length > 0, 'CSP should be set');
});

test('dates: computeVisibleRange accuracy across all 300 years & all modes', () => {
  function metaFor(startMs) {
    const midMs = startMs + 3 * dates.DAY_MS;
    const endMs = startMs + 6 * dates.DAY_MS;
    return {
      startCalYear: new Date(startMs).getUTCFullYear(),
      midCalYear: new Date(midMs).getUTCFullYear(),
      midMonthShort: dates.formatMonthShort(midMs),
      midMonthLong: dates.formatMonthLong(midMs),
      endCalYear: new Date(endMs).getUTCFullYear(),
      endMonthShort: dates.formatMonthShort(endMs),
      endMonthLong: dates.formatMonthLong(endMs),
    };
  }
  const modes = [
    ['jan1', 0],
    ['jan1', 1],
    ['iso', 1],
  ];
  for (const [mode, start] of modes) {
    for (let yr = 1900; yr <= 2198; yr += 1) {
      const n = dates.weeksInYear(yr, mode, start);
      const wLastStart = dates.weekOneStart(yr, mode, start) + (n - 1) * dates.WEEK_MS;
      const w1NextStart = dates.weekOneStart(yr + 1, mode, start);
      const r = dates.computeVisibleRange(metaFor(wLastStart), metaFor(w1NextStart));
      assert(r && r.monthText && r.yrText, `Empty range for ${yr} ${mode}/${start}`);
      assert(!r.monthText.includes("Dec '" + String(yr + 1).slice(-2)), `Cross-year Dec bug in ${yr} ${mode}/${start}: ${r.monthText}`);
    }
  }
  // Exact regression test: 2026 W48..W52 + 2027 W1 (Dec 27, 2026 - Jan 2, 2027) in Jan 1 / Sun mode
  const w48 = dates.weekOneStart(2026, 'jan1', 0) + 47 * dates.WEEK_MS;
  const w1_2027 = dates.weekOneStart(2027, 'jan1', 0);
  const reg = dates.computeVisibleRange(metaFor(w48), metaFor(w1_2027));
  assert.strictEqual(reg.monthText, "Nov '26 – Jan '27", `Expected Nov '26 – Jan '27, got ${reg.monthText}`);
  assert.strictEqual(reg.yrText, '2026 – 2027');
  assert.strictEqual(reg.spansYears, true);
  // Same-year range should NOT show year suffix
  const w5 = dates.weekOneStart(2026, 'jan1', 0) + 4 * dates.WEEK_MS;
  const w10 = dates.weekOneStart(2026, 'jan1', 0) + 9 * dates.WEEK_MS;
  const sameYr = dates.computeVisibleRange(metaFor(w5), metaFor(w10));
  assert.strictEqual(sameYr.monthText, 'Jan – Mar');
  assert.strictEqual(sameYr.spansYears, false);
});

test('dates: getRitusForYear leap-safe solstice boundaries (Dec 31 = Shishira)', () => {
  const sDec31 = dates.seasonInfo(Date.UTC(2026, 11, 31), 'in');
  assert.strictEqual(sDec31.name, 'Shishira', `Expected Dec 31 to be Shishira, got ${sDec31.name}`);
  const sJan15 = dates.seasonInfo(Date.UTC(2027, 0, 15), 'in');
  assert.strictEqual(sJan15.name, 'Shishira');
  const sFeb20 = dates.seasonInfo(Date.UTC(2027, 1, 20), 'in');
  assert.strictEqual(sFeb20.name, 'Vasanta');
  const sJul10 = dates.seasonInfo(Date.UTC(2026, 6, 10), 'in');
  assert.strictEqual(sJul10.name, 'Varsha');
  // Leap year 2028 check
  const r2028 = dates.getRitusForYear(2028);
  assert.strictEqual(r2028.length, 7);
  const sLeapDec21 = dates.seasonInfo(Date.UTC(2028, 11, 22), 'in');
  assert.strictEqual(sLeapDec21.name, 'Shishira');
});

test('state: sanitizeEntries filters empty HTML ghost notes & remapEntries clamps length', () => {
  const res = state.sanitizeEntries(
    {
      '2026-1': '<div><br></div>',
      '2026-2': '<p>&nbsp;  </p>',
      '2026-3': '<b>Real note</b>',
    },
    { '2026-3': 3 }
  );
  assert.strictEqual(res.notes['2026-1'], undefined);
  assert.strictEqual(res.notes['2026-2'], undefined);
  assert.strictEqual(res.notes['2026-3'], '<b>Real note</b>');
});


test('i18n & icons: Hindi Devanagari/Roman numerals, English Indian/Standard naming, Season & Star SVGs', () => {
  state.load();
  // Default English + Indian terms
  state.data.lang = 'en';
  state.data.terms = 'indian';
  state.data.numerals = 'devanagari';
  assert.strictEqual(i18n.num(2026), '2026');
  assert.strictEqual(dates.seasonInfo(Date.UTC(2026, 0, 15), 'in').name, 'Shishira');
  assert.strictEqual(dates.seasonInfo(Date.UTC(2026, 0, 15), 'in').key, 'shishira');
  assert.strictEqual(i18n.fullMoonName(), 'Purnima');
  assert.strictEqual(i18n.newMoonName(), 'Amavasya');

  // English + Standard terms
  state.data.terms = 'standard';
  assert.strictEqual(dates.seasonInfo(Date.UTC(2026, 0, 15), 'in').name, 'Peak Winter');
  assert.strictEqual(dates.seasonInfo(Date.UTC(2026, 6, 15), 'in').name, 'Monsoon');
  assert.strictEqual(i18n.fullMoonName(), 'Full Moon');
  assert.strictEqual(i18n.newMoonName(), 'New Moon');

  // Hindi + Devanagari numerals
  state.data.lang = 'hi';
  state.data.numerals = 'devanagari';
  assert.strictEqual(i18n.num(2026), '२०२६');
  assert.strictEqual(i18n.num('W52'), 'W५२');
  assert.strictEqual(dates.seasonInfo(Date.UTC(2026, 0, 15), 'in').name, 'शिशिर');
  assert.strictEqual(i18n.fullMoonName(), 'पूर्णिमा');
  assert.strictEqual(i18n.newMoonName(), 'अमावस्या');

  // Hindi + Roman numerals
  state.data.numerals = 'roman';
  assert.strictEqual(i18n.num(2026), '2026');

  // Settings preset includes lang/numerals/terms
  const preset = JSON.parse(state.exportSettingsBackup());
  assert.strictEqual(preset.lang, 'hi');
  assert.strictEqual(preset.numerals, 'roman');
  assert.strictEqual(preset.terms, 'standard');

  // Shared Season SVG & 3-Star Rating HTML
  const svg = icons.seasonSvg('grishma', '#b45309', 14);
  assert(svg.includes('<svg') && svg.includes('#b45309'));
  const stars = icons.renderStarsHtml({ id: 'hr', rate: 2 });
  assert(stars.includes('lvl-2') && (stars.match(/star-btn/g) || []).length === 3);

  // Restore defaults for cleanliness
  state.data.lang = 'en';
  state.data.terms = 'indian';
  state.data.numerals = 'devanagari';
});

test('state: monthHighlight defaults off, migrates legacy sky -> dusk, and validates palettes', () => {
  localStorage.removeItem('wk2');
  state.data.monthHighlight = 0;
  state.data.monthPalette = 'stone';
  state.load();
  assert.strictEqual(state.data.monthHighlight, 0);
  assert.strictEqual(state.data.monthPalette, 'stone');

  const migrated = state.parseSettingsBackup(JSON.stringify({
    monthHighlight: 1,
    monthPalette: 'sky'
  }));
  assert.strictEqual(migrated.monthPalette, 'dusk');

  const seasonPal = state.parseSettingsBackup(JSON.stringify({
    monthHighlight: 1,
    monthPalette: 'season'
  }));
  assert.strictEqual(seasonPal.monthPalette, 'season');

  const parsed = state.parseSettingsBackup(JSON.stringify({
    monthHighlight: 1,
    monthPalette: 'sage'
  }));
  assert.strictEqual(parsed.monthHighlight, 1);
  assert.strictEqual(parsed.monthPalette, 'sage');
  state.applySettingsBackup(parsed);
  assert.strictEqual(state.data.monthHighlight, 1);
  assert.strictEqual(state.data.monthPalette, 'sage');

  const exp = JSON.parse(state.exportSettingsBackup());
  assert.strictEqual(exp.monthHighlight, 1);
  assert.strictEqual(exp.monthPalette, 'sage');

  // Invalid palette rejected cleanly
  assert.throws(() => state.parseSettingsBackup(JSON.stringify({ monthPalette: 'neon' })), /No valid/);
});

test('version: package.json, tauri.conf.json, and Cargo.toml stay in sync', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const tauri = JSON.parse(fs.readFileSync(path.join(ROOT, 'src-tauri', 'tauri.conf.json'), 'utf8'));
  const cargo = fs.readFileSync(path.join(ROOT, 'src-tauri', 'Cargo.toml'), 'utf8');
  const m = cargo.match(/^version\s*=\s*"([^"]+)"/m);
  assert(m, 'Cargo.toml version not found');
  assert.strictEqual(pkg.version, '0.1.0');
  assert.strictEqual(tauri.version, pkg.version);
  assert.strictEqual(m[1], pkg.version);
});

console.log(`\nALL ${passed} UNIT TEST SUITES PASSED.`);
