/*
 Rhythm Detail Lens + Crafted App Opening Splash Controller
 - Tactile geometric brand-mark opening choreography (icon.svg week-bars + today-dot)
 - Borderless atmospheric Season & Real-Moon wheels with connected tile-origin transitions
 - Smooth rAF spring-eased rotation & damped scrubbing on both wheels
 - Medium poised Real Moon (R=50) + universal Purnima (gold) / Amavasya (dark) cardinal nodes
 - 100% synced with WC.dates.getRitusForYear, WC.colors.weekColor, and WC.lunar
*/
(function (global) {
  'use strict';

  var WC = global.WC = global.WC || {};
  var dates = WC.dates;
  var colors = WC.colors;
  var lunar = WC.lunar;

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var TWO_PI = Math.PI * 2;
  var SYNODIC = 29.530588853;
  var DAY_MS = 86400000;
  var MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var TITHI_NAMES = [
    'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
    'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
    'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima',
    'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
    'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
    'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya'
  ];

  var activeLens = null;
  var prevFocus = null;
  var uidCounter = 0;

  function prefersReducedMotion() {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /* ── 1. App Opening Splash Controller ─────────────────────────────────── */
  function runOpeningSplash() {
    var splash = document.getElementById('wc-splash');
    if (!splash) return;
    var root = document.documentElement;
    if (root.classList.contains('wc-no-splash')) {
      if (splash.parentNode) splash.parentNode.removeChild(splash);
      return;
    }
    try { sessionStorage.setItem('wc_splashed', '1'); } catch (_) {}
    setTimeout(function () {
      root.classList.add('wc-splash-revealing');
      splash.classList.add('is-leaving');
      setTimeout(function () {
        root.classList.remove('wc-splashing', 'wc-splash-revealing');
        if (splash.parentNode) splash.parentNode.removeChild(splash);
      }, 480);
    }, 520);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', runOpeningSplash, { once: true });
  } else {
    runOpeningSplash();
  }

  /* ── Helpers ──────────────────────────────────────────────────────────── */
  function uid(prefix) {
    uidCounter += 1;
    return prefix + '-' + uidCounter;
  }

  function svgEl(tag, attrs) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      var keys = Object.keys(attrs);
      for (var i = 0; i < keys.length; i++) {
        el.setAttribute(keys[i], String(attrs[keys[i]]));
      }
    }
    return el;
  }

  function htmlEl(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function shortestAngleDelta(fromDeg, toDeg) {
    var d = ((toDeg - fromDeg + 540) % 360) - 180;
    return d;
  }

  function polar(cx, cy, r, degFromTop) {
    var rad = (degFromTop - 90) * Math.PI / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad)
    };
  }

  function arcPath(cx, cy, r, startDeg, endDeg) {
    var span = endDeg - startDeg;
    if (span <= 0) return '';
    if (span >= 359.95) {
      var p1 = polar(cx, cy, r, startDeg);
      var p2 = polar(cx, cy, r, startDeg + 180);
      return 'M ' + p1.x.toFixed(2) + ' ' + p1.y.toFixed(2) +
        ' A ' + r + ' ' + r + ' 0 1 1 ' + p2.x.toFixed(2) + ' ' + p2.y.toFixed(2) +
        ' A ' + r + ' ' + r + ' 0 1 1 ' + p1.x.toFixed(2) + ' ' + p1.y.toFixed(2);
    }
    var a = polar(cx, cy, r, startDeg);
    var b = polar(cx, cy, r, endDeg);
    var large = span > 180 ? 1 : 0;
    return 'M ' + a.x.toFixed(2) + ' ' + a.y.toFixed(2) +
      ' A ' + r + ' ' + r + ' 0 ' + large + ' 1 ' + b.x.toFixed(2) + ' ' + b.y.toFixed(2);
  }

  function tickHaptic() {
    try {
      if (navigator && navigator.userActivation && !navigator.userActivation.hasActive) return;
      if (navigator && typeof navigator.vibrate === 'function') navigator.vibrate(6);
    } catch (_) {}
  }

  function daysInYear(y) {
    return (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 366 : 365;
  }

  function doy0ToShortDate(y, doy0) {
    var dt = new Date(Date.UTC(y, 0, 1 + doy0));
    return dt.getUTCDate() + ' ' + MONTHS_SHORT[dt.getUTCMonth()];
  }

  function msToShortDate(ms) {
    var dt = new Date(ms);
    return dt.getDate() + ' ' + MONTHS_SHORT[dt.getMonth()];
  }

  function dateToDoy0(y, m, d) {
    return Math.floor((Date.UTC(y, m, d) - Date.UTC(y, 0, 1)) / DAY_MS);
  }

  /* ── Custom Minimalist Geometric Season Icons (24×24) ─────────────────── */
  function buildSeasonIcon(iconKey, color) {
    var g = svgEl('g', {
      fill: 'none',
      stroke: color || 'currentColor',
      'stroke-width': '1.75',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    });

    if (iconKey === 'vasanta' || iconKey === 'spring') {
      var petals = [0, 72, 144, 216, 288];
      for (var i = 0; i < petals.length; i++) {
        var pt = polar(12, 12, 4.6, petals[i]);
        g.appendChild(svgEl('circle', {
          cx: pt.x.toFixed(2), cy: pt.y.toFixed(2), r: '3.1',
          fill: color, 'fill-opacity': '0.16', stroke: color, 'stroke-width': '1.5'
        }));
      }
      g.appendChild(svgEl('circle', { cx: '12', cy: '12', r: '2.1', fill: color, stroke: 'none' }));
      return g;
    }

    if (iconKey === 'grishma' || iconKey === 'summer') {
      g.appendChild(svgEl('circle', {
        cx: '12', cy: '12', r: '4.4',
        fill: color, 'fill-opacity': '0.18', stroke: color, 'stroke-width': '1.75'
      }));
      for (var r = 0; r < 8; r++) {
        var a = polar(12, 12, 7.2, r * 45);
        var b = polar(12, 12, 9.7, r * 45);
        g.appendChild(svgEl('line', {
          x1: a.x.toFixed(2), y1: a.y.toFixed(2),
          x2: b.x.toFixed(2), y2: b.y.toFixed(2)
        }));
      }
      return g;
    }

    if (iconKey === 'varsha') {
      g.appendChild(svgEl('path', {
        d: 'M7.5 14.2h9.2a3.3 3.3 0 0 0 .4-6.56A4.8 4.8 0 0 0 7.7 6.8a3.6 3.6 0 0 0-.2 7.4Z',
        fill: color, 'fill-opacity': '0.16'
      }));
      g.appendChild(svgEl('line', { x1: '8.4', y1: '17.2', x2: '7.4', y2: '19.8' }));
      g.appendChild(svgEl('line', { x1: '12.4', y1: '17.2', x2: '11.4', y2: '19.8' }));
      g.appendChild(svgEl('line', { x1: '16.4', y1: '17.2', x2: '15.4', y2: '19.8' }));
      return g;
    }

    if (iconKey === 'sharad' || iconKey === 'autumn') {
      g.appendChild(svgEl('path', {
        d: 'M18.6 5.4c-5.8.2-10.4 3.1-11.9 8.7-.6 2.1.4 3.8 2.5 3.3 5.6-1.4 8.9-5.8 9.4-12Z',
        fill: color, 'fill-opacity': '0.16'
      }));
      g.appendChild(svgEl('path', { d: 'M5.4 18.6c2.6-2.7 6.1-6.1 10.6-10.6' }));
      return g;
    }

    if (iconKey === 'hemanta') {
      g.appendChild(svgEl('path', {
        d: 'M12 3.8C12 3.8 6.4 10.4 6.4 14.3a5.6 5.6 0 0 0 11.2 0C17.6 10.4 12 3.8 12 3.8Z',
        fill: color, 'fill-opacity': '0.16'
      }));
      g.appendChild(svgEl('path', { d: 'M9.8 14.6a2.3 2.3 0 0 0 2.3 2.2', 'stroke-width': '1.5' }));
      return g;
    }

    for (var s = 0; s < 3; s++) {
      var p1 = polar(12, 12, 8.2, s * 60);
      var p2 = polar(12, 12, 8.2, s * 60 + 180);
      g.appendChild(svgEl('line', {
        x1: p1.x.toFixed(2), y1: p1.y.toFixed(2),
        x2: p2.x.toFixed(2), y2: p2.y.toFixed(2)
      }));
    }
    g.appendChild(svgEl('circle', {
      cx: '12', cy: '12', r: '2.3',
      fill: color, 'fill-opacity': '0.24', stroke: color, 'stroke-width': '1.5'
    }));
    return g;
  }

  /* ── 2. Season Segments (100% Synced with WC.dates.getRitusForYear & WC.colors) ─ */
  function buildSeasonSegments(hemiPref, year, dark) {
    var totalDays = daysInYear(year);
    var isIndia = dates && dates.isIndiaModel ? dates.isIndiaModel(hemiPref) : (hemiPref === 'in');
    var isSouth = dates && dates.isSouthern ? dates.isSouthern(hemiPref) : (hemiPref === 's');
    var specs = [];

    if (isIndia) {
      var ritus = (dates && dates.getRitusForYear) ? dates.getRitusForYear(year) : [];
      for (var i = 0; i < ritus.length; i++) {
        specs.push({
          key: ritus[i].name.toLowerCase() + (ritus[i].mergeInto != null ? '2' : ''),
          iconKey: ritus[i].name.toLowerCase(),
          name: ritus[i].name,
          desc: ritus[i].desc || '',
          startDoy: ritus[i].startDoy,
          endDoy: ritus[i].endDoy,
          mergeInto: ritus[i].mergeInto
        });
      }
    } else {
      var names = isSouth
        ? ['Summer', 'Autumn', 'Winter', 'Spring']
        : ['Winter', 'Spring', 'Summer', 'Autumn'];
      var dMar20 = dateToDoy0(year, 2, 20);
      var dJun21 = dateToDoy0(year, 5, 21);
      var dSep22 = dateToDoy0(year, 8, 22);
      var dDec21 = dateToDoy0(year, 11, 21);
      specs = [
        { key: names[0].toLowerCase(),       iconKey: names[0].toLowerCase(), name: names[0], desc: names[0], startDoy: 0,      endDoy: dMar20 - 1 },
        { key: names[1].toLowerCase(),       iconKey: names[1].toLowerCase(), name: names[1], desc: names[1], startDoy: dMar20, endDoy: dJun21 - 1 },
        { key: names[2].toLowerCase(),       iconKey: names[2].toLowerCase(), name: names[2], desc: names[2], startDoy: dJun21, endDoy: dSep22 - 1 },
        { key: names[3].toLowerCase(),       iconKey: names[3].toLowerCase(), name: names[3], desc: names[3], startDoy: dSep22, endDoy: dDec21 - 1 },
        { key: names[0].toLowerCase() + '2', iconKey: names[0].toLowerCase(), name: names[0], desc: names[0], startDoy: dDec21, endDoy: totalDays - 1, mergeInto: 0 }
      ];
    }

    var raw = specs.map(function (s, idx) {
      var midDoy = Math.floor((s.startDoy + s.endDoy) / 2);
      var midMs = Date.UTC(year, 0, 1 + midDoy);
      var colObj = (colors && colors.weekColor) ? colors.weekColor(midMs, dark, hemiPref) : null;
      var col = (colObj && colObj.solid) || '#1f6e7a';
      var startDeg = (s.startDoy / totalDays) * 360;
      var endDeg = ((s.endDoy + 1) / totalDays) * 360;
      var midDeg = (startDeg + endDeg) / 2;
      var rad = (midDeg - 90) * Math.PI / 180;
      return {
        idx: idx,
        key: s.key,
        iconKey: s.iconKey,
        name: s.name,
        desc: s.desc || s.name,
        color: col,
        startDoy: s.startDoy,
        endDoy: s.endDoy,
        startDeg: startDeg,
        endDeg: endDeg,
        midDeg: midDeg,
        ux: Math.cos(rad),
        uy: Math.sin(rad),
        rangeLabel: doy0ToShortDate(year, s.startDoy) + ' – ' + doy0ToShortDate(year, s.endDoy),
        mergeInto: s.mergeInto
      };
    });

    var logical = [];
    for (var j = 0; j < raw.length; j++) {
      if (raw[j].mergeInto == null) {
        raw[j].logicalIdx = j;
        logical.push(raw[j]);
      } else {
        var target = raw[raw[j].mergeInto];
        target.rangeLabel = doy0ToShortDate(year, raw[j].startDoy) + ' – ' + doy0ToShortDate(year, target.endDoy);
        raw[j].logicalIdx = raw[j].mergeInto;
      }
    }

    return { segments: raw, logical: logical, totalDays: totalDays };
  }

  function findSegmentForDoy0(segments, doy0) {
    for (var i = 0; i < segments.length; i++) {
      if (doy0 >= segments[i].startDoy && doy0 <= segments[i].endDoy) return segments[i];
    }
    return segments[0];
  }

  /* ── 3. Astronomical Real-Moon Terminator & Phase Helpers ─────────────── */
  function moonShadowPath(cx, cy, r, phase) {
    var p = ((phase % 1) + 1) % 1;
    if (Math.abs(p - 0.5) < 0.008) return '';
    var ro = r + 4;
    if (p < 0.008 || p > 0.992) {
      return 'M ' + (cx - ro) + ' ' + cy +
        ' A ' + ro + ' ' + ro + ' 0 1 0 ' + (cx + ro) + ' ' + cy +
        ' A ' + ro + ' ' + ro + ' 0 1 0 ' + (cx - ro) + ' ' + cy + ' Z';
    }
    var rx = Math.abs(Math.cos(p * TWO_PI)) * r;
    var topY = cy - ro;
    var botY = cy + ro;
    if (p < 0.5) {
      var sweepW = p < 0.25 ? 0 : 1;
      return 'M ' + cx.toFixed(2) + ' ' + topY.toFixed(2) +
        ' A ' + ro + ' ' + ro + ' 0 0 0 ' + cx.toFixed(2) + ' ' + botY.toFixed(2) +
        ' A ' + rx.toFixed(2) + ' ' + ro + ' 0 0 ' + sweepW + ' ' + cx.toFixed(2) + ' ' + topY.toFixed(2) + ' Z';
    }
    var sweepN = p < 0.75 ? 0 : 1;
    return 'M ' + cx.toFixed(2) + ' ' + topY.toFixed(2) +
      ' A ' + ro + ' ' + ro + ' 0 0 1 ' + cx.toFixed(2) + ' ' + botY.toFixed(2) +
      ' A ' + rx.toFixed(2) + ' ' + ro + ' 0 0 ' + sweepN + ' ' + cx.toFixed(2) + ' ' + topY.toFixed(2) + ' Z';
  }

  function phaseToTithiLabel(phase) {
    var p = ((phase % 1) + 1) % 1;
    var idx = clamp(Math.floor(p * 30), 0, 29);
    if (idx === 14 || Math.abs(p - 0.5) < 0.018) return { label: 'Purnima', tithi: 15 };
    if (idx === 29 || p < 0.018 || p > 0.982) return { label: 'Amavasya', tithi: 30 };
    var paksha = idx < 15 ? 'Shukla' : 'Krishna';
    return { label: paksha + ' ' + TITHI_NAMES[idx], tithi: idx + 1 };
  }

  /* Universal Cardinal Mini-Moon: Purnima = radiant gold, Amavasya = dark shadowed disc */
  function buildMiniMoonIcon(cx, cy, r, kind) {
    var g = svgEl('g', { 'class': 'rh-cardinal-icon' });
    if (kind === 'full') {
      g.appendChild(svgEl('circle', { cx: cx, cy: cy, r: r, 'class': 'rh-mini-moon-full-ring' }));
      return g;
    }
    g.appendChild(svgEl('circle', { cx: cx, cy: cy, r: r, 'class': 'rh-mini-moon-bg' }));
    if (kind === 'first') {
      g.appendChild(svgEl('path', {
        d: 'M ' + cx + ' ' + (cy - r + 0.7) + ' A ' + (r - 0.7) + ' ' + (r - 0.7) + ' 0 0 1 ' + cx + ' ' + (cy + r - 0.7) + ' Z',
        'class': 'rh-mini-moon-lit'
      }));
    } else if (kind === 'last') {
      g.appendChild(svgEl('path', {
        d: 'M ' + cx + ' ' + (cy - r + 0.7) + ' A ' + (r - 0.7) + ' ' + (r - 0.7) + ' 0 0 0 ' + cx + ' ' + (cy + r - 0.7) + ' Z',
        'class': 'rh-mini-moon-lit'
      }));
    }
    return g;
  }

  function clientToAngleDeg(svg, clientX, clientY) {
    var rect = svg.getBoundingClientRect();
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height / 2;
    var dx = clientX - cx;
    var dy = clientY - cy;
    var dist = Math.hypot(dx, dy) / (rect.width / 280);
    var deg = (Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360) % 360;
    return { deg: deg, dist: dist };
  }

  /* Smooth shortest-arc rAF angle animator for silky taps & damped dragging */
  function createAngleDriver(initialDeg, onTick) {
    var curDeg = ((initialDeg % 360) + 360) % 360;
    var frame = 0;

    function stop() {
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    }

    function snapTo(deg) {
      stop();
      curDeg = ((deg % 360) + 360) % 360;
      onTick(curDeg);
    }

    function glideTo(targetDeg, durationMs) {
      stop();
      if (prefersReducedMotion() || !durationMs) {
        snapTo(targetDeg);
        return;
      }
      var from = curDeg;
      var delta = shortestAngleDelta(from, targetDeg);
      if (Math.abs(delta) < 0.25) {
        snapTo(targetDeg);
        return;
      }
      var startT = 0;
      (function step(now) {
        if (!startT) startT = now;
        var k = Math.min(1, (now - startT) / durationMs);
        var eased = 1 - Math.pow(1 - k, 3);
        curDeg = ((from + delta * eased) % 360 + 360) % 360;
        onTick(curDeg);
        if (k < 1) frame = requestAnimationFrame(step);
        else frame = 0;
      })(performance.now());
    }

    return {
      get: function () { return curDeg; },
      snapTo: snapTo,
      glideTo: glideTo,
      stop: stop
    };
  }

  /* ═════════════════════════════════════════════════════════════════════════
     SEASON WHEEL — Borderless Floating Dial with Dynamic Radial Arc Lift
     ═════════════════════════════════════════════════════════════════════════ */
  function buildSeasonCard(opts, lensEl) {
    var rawAnchor = opts.anchorMs || Date.now();
    var nowUtc = dates && dates.todayUtcMs ? dates.todayUtcMs() : Date.now();
    var anchorUtc = (Math.abs(nowUtc - rawAnchor) < 6 * DAY_MS) ? nowUtc : rawAnchor;
    var year = new Date(anchorUtc).getUTCFullYear();
    var hemi = opts.hemi || 'in';
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';

    var data = buildSeasonSegments(hemi, year, dark);
    var segments = data.segments;
    var logical = data.logical;
    var totalDays = data.totalDays;

    var liveDoy0 = clamp(dates && dates.dayOfYear ? dates.dayOfYear(anchorUtc) : 0, 0, totalDays - 1);
    var liveDeg = ((liveDoy0 + 0.5) / totalDays) * 360;

    var plate = htmlEl('div', 'rh-dial-plate rh-dial-plate--season');

    var hero = htmlEl('div', 'rh-hero-readout');
    var heroRow = htmlEl('div', 'rh-hero-row');
    var heroDot = htmlEl('span', 'rh-hero-dot');
    var heroTitle = htmlEl('span', 'rh-hero-title');
    heroRow.appendChild(heroDot);
    heroRow.appendChild(heroTitle);

    var heroSubRow = htmlEl('div', 'rh-hero-sub-row');
    var heroSub = htmlEl('span', 'rh-hero-sub');
    var resetBtn = htmlEl('button', 'rh-reset-pill', 'Today');
    resetBtn.type = 'button';
    resetBtn.hidden = true;
    heroSubRow.appendChild(heroSub);
    heroSubRow.appendChild(resetBtn);

    hero.appendChild(heroRow);
    hero.appendChild(heroSubRow);
    plate.appendChild(hero);

    var CX = 140, CY = 140, R_ARC = 96, R_TICK_IN = 76, R_TICK_OUT = 81, R_COMPASS = 126;
    var LIFT_IDLE = 6.0;
    var LIFT_SCRUB = 10.5;

    var svgWrap = htmlEl('div', 'rh-svg-wrap');
    var svg = svgEl('svg', {
      viewBox: '0 0 280 280',
      'class': 'rh-wheel rh-wheel--interactive',
      role: 'slider',
      'aria-label': 'Season wheel — drag or tap to explore seasons',
      'aria-valuemin': '1',
      'aria-valuemax': String(totalDays),
      'aria-valuenow': String(liveDoy0 + 1),
      tabindex: '0'
    });

    svg.appendChild(svgEl('circle', { cx: CX, cy: CY, r: R_ARC, 'class': 'rh-track-base' }));

    for (var w = 0; w < 52; w++) {
      var wDeg = (w / 52) * 360;
      var maj = (w % 13 === 0);
      var pA = polar(CX, CY, R_TICK_IN - (maj ? 2 : 0), wDeg);
      var pB = polar(CX, CY, R_TICK_OUT, wDeg);
      svg.appendChild(svgEl('line', {
        x1: pA.x.toFixed(1), y1: pA.y.toFixed(1),
        x2: pB.x.toFixed(1), y2: pB.y.toFixed(1),
        'class': maj ? 'rh-week-tick maj' : 'rh-week-tick'
      }));
    }

    var compass = [
      { lbl: 'JAN', deg: 0 },
      { lbl: 'APR', deg: 90 },
      { lbl: 'JUL', deg: 180 },
      { lbl: 'OCT', deg: 270 }
    ];
    for (var c = 0; c < compass.length; c++) {
      var cp = polar(CX, CY, R_COMPASS, compass[c].deg);
      var ct = svgEl('text', {
        x: cp.x.toFixed(1), y: (cp.y + 3).toFixed(1),
        'text-anchor': 'middle', 'class': 'rh-compass'
      });
      ct.textContent = compass[c].lbl;
      svg.appendChild(ct);
    }

    var arcEls = [];
    var GAP = 12.0;
    for (var i = 0; i < segments.length; i++) {
      var seg = segments[i];
      var span = seg.endDeg - seg.startDeg;
      var gUse = Math.min(GAP, span * 0.42);
      var aPath = arcPath(CX, CY, R_ARC, seg.startDeg + gUse / 2, seg.endDeg - gUse / 2);
      var pathEl = svgEl('path', {
        d: aPath,
        fill: 'none',
        stroke: seg.color,
        'stroke-width': '10',
        'stroke-linecap': 'round',
        'class': 'rh-sector',
        'data-seg': String(seg.logicalIdx)
      });
      pathEl.style.setProperty('--seg-c', seg.color);
      pathEl.style.setProperty('--lift-x', (seg.ux * LIFT_IDLE).toFixed(2) + 'px');
      pathEl.style.setProperty('--lift-y', (seg.uy * LIFT_IDLE).toFixed(2) + 'px');
      pathEl.style.setProperty('--lift-scrub-x', (seg.ux * LIFT_SCRUB).toFixed(2) + 'px');
      pathEl.style.setProperty('--lift-scrub-y', (seg.uy * LIFT_SCRUB).toFixed(2) + 'px');
      svg.appendChild(pathEl);
      arcEls.push({ el: pathEl, seg: seg });
    }

    // Poised visual center: 40px geometric icon + quiet sub-label + countdown
    var centerGroup = svgEl('g', { 'class': 'rh-season-center' });
    var iconHost = svgEl('g', {
      transform: 'translate(120, 102) scale(1.68)',
      'class': 'rh-season-icon-host'
    });
    var centerDesc = svgEl('text', {
      x: CX, y: 158,
      'text-anchor': 'middle',
      'class': 'rh-center-desc'
    });
    var centerCue = svgEl('text', {
      x: CX, y: 175,
      'text-anchor': 'middle',
      'class': 'rh-center-cue'
    });
    centerGroup.appendChild(iconHost);
    centerGroup.appendChild(centerDesc);
    centerGroup.appendChild(centerCue);
    svg.appendChild(centerGroup);

    var todayPt = polar(CX, CY, R_ARC, liveDeg);
    var todayAnchor = svgEl('circle', {
      cx: todayPt.x.toFixed(2), cy: todayPt.y.toFixed(2), r: '3.2',
      'class': 'rh-today-anchor'
    });
    svg.appendChild(todayAnchor);

    var knobGroup = svgEl('g', { 'class': 'rh-scrub-knob' });
    var knobHalo = svgEl('circle', { cx: CX, cy: CY - R_ARC, r: '12.5', 'class': 'rh-knob-halo' });
    var knobRing = svgEl('circle', { cx: CX, cy: CY - R_ARC, r: '7.2', 'class': 'rh-knob-ring' });
    var knobCore = svgEl('circle', { cx: CX, cy: CY - R_ARC, r: '3.2', 'class': 'rh-knob-core' });
    knobGroup.appendChild(knobHalo);
    knobGroup.appendChild(knobRing);
    knobGroup.appendChild(knobCore);
    svg.appendChild(knobGroup);

    svgWrap.appendChild(svg);
    plate.appendChild(svgWrap);

    var foot = htmlEl('div', 'rh-float-foot');
    var dotsWrap = htmlEl('div', 'rh-season-dots');
    var dotBtns = [];
    for (var d = 0; d < logical.length; d++) {
      (function (lSeg) {
        var dot = htmlEl('button', 'rh-s-dot');
        dot.type = 'button';
        dot.setAttribute('aria-label', lSeg.name);
        dot.style.setProperty('--dot-c', lSeg.color);
        dot.addEventListener('click', function () {
          tickHaptic();
          previewState = true;
          driver.glideTo(lSeg.midDeg, 320);
        });
        dotsWrap.appendChild(dot);
        dotBtns.push({ btn: dot, seg: lSeg });
      })(logical[d]);
    }
    foot.appendChild(dotsWrap);
    plate.appendChild(foot);

    var currentLogicalIdx = -1;
    var lastIconKey = '';
    var previewState = false;
    var dragging = false;
    var activePointerId = null;

    function renderSeasonAt(deg) {
      var normDeg = ((deg % 360) + 360) % 360;
      var doy0 = clamp(Math.floor((normDeg / 360) * totalDays), 0, totalDays - 1);
      var seg = findSegmentForDoy0(segments, doy0);
      var lSeg = segments[seg.logicalIdx];

      if (currentLogicalIdx !== -1 && currentLogicalIdx !== seg.logicalIdx) {
        tickHaptic();
      }
      currentLogicalIdx = seg.logicalIdx;

      if (lensEl) lensEl.style.setProperty('--rh-accent', lSeg.color);
      plate.style.setProperty('--rh-accent', lSeg.color);

      var liftMag = dragging ? LIFT_SCRUB : LIFT_IDLE;
      var basePt = polar(CX, CY, R_ARC, normDeg);
      var ptX = basePt.x + seg.ux * liftMag;
      var ptY = basePt.y + seg.uy * liftMag;
      knobHalo.setAttribute('cx', ptX.toFixed(2));
      knobHalo.setAttribute('cy', ptY.toFixed(2));
      knobRing.setAttribute('cx', ptX.toFixed(2));
      knobRing.setAttribute('cy', ptY.toFixed(2));
      knobCore.setAttribute('cx', ptX.toFixed(2));
      knobCore.setAttribute('cy', ptY.toFixed(2));
      knobCore.setAttribute('fill', lSeg.color);
      knobHalo.setAttribute('fill', lSeg.color);

      for (var k = 0; k < arcEls.length; k++) {
        var active = arcEls[k].seg.logicalIdx === seg.logicalIdx;
        arcEls[k].el.classList.toggle('is-active', active);
      }

      if (lastIconKey !== lSeg.iconKey + ':' + lSeg.color) {
        lastIconKey = lSeg.iconKey + ':' + lSeg.color;
        while (iconHost.firstChild) iconHost.removeChild(iconHost.firstChild);
        iconHost.appendChild(buildSeasonIcon(lSeg.iconKey, lSeg.color));
      }

      heroTitle.textContent = lSeg.name;
      heroSub.textContent = previewState
        ? (doy0ToShortDate(year, doy0) + ' · ' + lSeg.rangeLabel)
        : (lSeg.rangeLabel + ' · ' + year);

      for (var b = 0; b < dotBtns.length; b++) {
        dotBtns[b].btn.classList.toggle('is-active', dotBtns[b].seg.logicalIdx === seg.logicalIdx);
      }

      resetBtn.hidden = !previewState;
      todayAnchor.style.opacity = previewState ? '0.85' : '0';
      svg.setAttribute('aria-valuenow', String(doy0 + 1));

      centerDesc.textContent = lSeg.desc;
      if (previewState) {
        centerCue.textContent = doy0ToShortDate(year, doy0);
      } else if (dates && dates.seasonInfo) {
        var info = dates.seasonInfo(anchorUtc, hemi);
        centerCue.textContent = info.daysUntil + 'd → ' + info.nextEvent;
      } else {
        var nextIdx = (logical.indexOf(lSeg) + 1) % logical.length;
        centerCue.textContent = (seg.endDoy - liveDoy0 + 1) + 'd → ' + logical[nextIdx].name;
      }
    }

    var driver = createAngleDriver(liveDeg, renderSeasonAt);
    plate._stopDriver = driver.stop;

    resetBtn.addEventListener('click', function () {
      tickHaptic();
      previewState = false;
      driver.glideTo(liveDeg, 320);
    });

    svg.addEventListener('pointerdown', function (e) {
      var hit = clientToAngleDeg(svg, e.clientX, e.clientY);
      if (hit.dist < 50 || hit.dist > 142) return;
      dragging = true;
      activePointerId = e.pointerId;
      previewState = true;
      plate.classList.add('is-scrubbing');
      try { svg.setPointerCapture(e.pointerId); } catch (_) {}
      driver.glideTo(hit.deg, 110);
    });
    svg.addEventListener('pointermove', function (e) {
      if (!dragging || e.pointerId !== activePointerId) return;
      var deg = clientToAngleDeg(svg, e.clientX, e.clientY).deg;
      driver.snapTo(deg);
    });
    function endDrag(e) {
      if (!dragging || (e && activePointerId != null && e.pointerId !== activePointerId)) return;
      dragging = false;
      activePointerId = null;
      plate.classList.remove('is-scrubbing');
      renderSeasonAt(driver.get());
    }
    svg.addEventListener('pointerup', endDrag);
    svg.addEventListener('pointercancel', endDrag);

    svg.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        var nextIdx = (logical.findIndex(function (s) { return s.logicalIdx === currentLogicalIdx; }) + 1) % logical.length;
        previewState = true;
        driver.glideTo(logical[nextIdx].midDeg, 280);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        var prevIdx = (logical.findIndex(function (s) { return s.logicalIdx === currentLogicalIdx; }) - 1 + logical.length) % logical.length;
        previewState = true;
        driver.glideTo(logical[prevIdx].midDeg, 280);
      } else if (e.key === 'Home') {
        e.preventDefault();
        previewState = false;
        driver.glideTo(liveDeg, 300);
      }
    });

    renderSeasonAt(liveDeg);
    return plate;
  }

  /* ═════════════════════════════════════════════════════════════════════════
     REAL-MOON WHEEL — Medium Poised Lunar Sphere & Smooth Living Orbit
     ═════════════════════════════════════════════════════════════════════════ */
  function buildMoonCard(opts, lensEl) {
    var rawAnchor = opts.anchorMs || Date.now();
    var nowMs = Date.now();
    var isCurrent = Math.abs(nowMs - rawAnchor) < 6 * DAY_MS;
    var anchorMs = isCurrent ? nowMs : rawAnchor;
    var todayUtc = dates && dates.todayUtcMs ? dates.todayUtcMs() : anchorMs;

    var elDeg = (lunar && typeof lunar.elongationAt === 'function')
      ? lunar.elongationAt(anchorMs)
      : (typeof opts.moonEl === 'number' ? opts.moonEl : 180);
    var liveInfo = (isCurrent && lunar && typeof lunar.liveInfo === 'function')
      ? lunar.liveInfo(todayUtc, anchorMs)
      : null;

    var livePhase = (((elDeg / 360) % 1) + 1) % 1;
    var liveDeg = livePhase * 360;

    var plate = htmlEl('div', 'rh-dial-plate rh-dial-plate--moon');
    if (lensEl) lensEl.style.setProperty('--rh-accent', '#d4a33c');

    var hero = htmlEl('div', 'rh-hero-readout');
    var heroRow = htmlEl('div', 'rh-hero-row');
    var heroTitle = htmlEl('span', 'rh-hero-title');
    heroRow.appendChild(heroTitle);

    var heroSubRow = htmlEl('div', 'rh-hero-sub-row');
    var heroSub = htmlEl('span', 'rh-hero-sub');
    var resetBtn = htmlEl('button', 'rh-reset-pill', 'Today');
    resetBtn.type = 'button';
    resetBtn.hidden = true;
    heroSubRow.appendChild(heroSub);
    heroSubRow.appendChild(resetBtn);

    hero.appendChild(heroRow);
    hero.appendChild(heroSubRow);
    plate.appendChild(hero);

    // Medium poised Real Moon (R=50) with generous breathing space to R_ORBIT=96 & R_CARD=122
    var CX = 140, CY = 140, R_ORBIT = 96, R_CARD = 122, R_WELL = 53, R_MOON = 50;
    var clipId = uid('rh-moon-clip');
    var blurId = uid('rh-moon-term-blur');
    var limbId = uid('rh-moon-limb-grad');

    var svgWrap = htmlEl('div', 'rh-svg-wrap');
    var svg = svgEl('svg', {
      viewBox: '0 0 280 280',
      'class': 'rh-wheel rh-wheel--interactive',
      role: 'slider',
      'aria-label': 'Moon phase wheel — drag or tap to explore the lunar cycle',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
      'aria-valuenow': String(Math.round(livePhase * 100)),
      tabindex: '0'
    });

    var defs = svgEl('defs');
    var clip = svgEl('clipPath', { id: clipId });
    clip.appendChild(svgEl('circle', { cx: CX, cy: CY, r: R_MOON }));
    defs.appendChild(clip);

    var filt = svgEl('filter', { id: blurId, x: '-20%', y: '-20%', width: '140%', height: '140%' });
    filt.appendChild(svgEl('feGaussianBlur', { stdDeviation: '2.4' }));
    defs.appendChild(filt);

    var limbGrad = svgEl('radialGradient', { id: limbId, cx: '50%', cy: '50%', r: '50%' });
    limbGrad.appendChild(svgEl('stop', { offset: '70%', 'stop-color': '#000000', 'stop-opacity': '0' }));
    limbGrad.appendChild(svgEl('stop', { offset: '92%', 'stop-color': '#000000', 'stop-opacity': '0.24' }));
    limbGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#000000', 'stop-opacity': '0.52' }));
    defs.appendChild(limbGrad);
    svg.appendChild(defs);

    svg.appendChild(svgEl('circle', { cx: CX, cy: CY, r: R_ORBIT, 'class': 'rh-moon-orbit' }));

    for (var t = 0; t < 30; t++) {
      var tp = polar(CX, CY, R_ORBIT, (t / 30) * 360);
      svg.appendChild(svgEl('circle', {
        cx: tp.x.toFixed(2), cy: tp.y.toFixed(2),
        r: (t % 5 === 0) ? '1.7' : '1.05',
        'class': 'rh-tithi-dot'
      }));
    }

    var progArc = svgEl('path', { d: '', 'class': 'rh-moon-prog' });
    svg.appendChild(progArc);

    var sphereGroup = svgEl('g', { 'class': 'rh-moon-sphere-group' });
    sphereGroup.appendChild(svgEl('circle', { cx: CX, cy: CY, r: R_WELL, 'class': 'rh-moon-well' }));

    var moonGroup = svgEl('g', { 'clip-path': 'url(#' + clipId + ')' });
    var moonImg = svgEl('image', {
      x: CX - R_MOON, y: CY - R_MOON,
      width: R_MOON * 2, height: R_MOON * 2,
      preserveAspectRatio: 'xMidYMid slice'
    });
    var mSrc = WC.MOON_IMG || '';
    moonImg.setAttribute('href', mSrc);
    moonImg.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', mSrc);
    moonGroup.appendChild(moonImg);

    moonGroup.appendChild(svgEl('circle', { cx: CX, cy: CY, r: R_MOON, fill: 'url(#' + limbId + ')' }));

    var shadowPath = svgEl('path', {
      d: '',
      fill: '#07080c',
      'fill-opacity': '0.90',
      filter: 'url(#' + blurId + ')',
      'class': 'rh-moon-shadow'
    });
    moonGroup.appendChild(shadowPath);
    sphereGroup.appendChild(moonGroup);
    sphereGroup.appendChild(svgEl('circle', { cx: CX, cy: CY, r: R_MOON, 'class': 'rh-moon-limb-rim' }));
    svg.appendChild(sphereGroup);

    var cardinals = [
      { kind: 'new',   deg: 0,   phase: 0.0,  label: 'Amavasya' },
      { kind: 'first', deg: 90,  phase: 0.25, label: 'First Quarter' },
      { kind: 'full',  deg: 180, phase: 0.50, label: 'Purnima' },
      { kind: 'last',  deg: 270, phase: 0.75, label: 'Last Quarter' }
    ];
    var cardEls = [];
    for (var ci = 0; ci < cardinals.length; ci++) {
      (function (card) {
        var cp = polar(CX, CY, R_CARD, card.deg);
        var hit = svgEl('g', {
          'class': 'rh-moon-phase-hit',
          role: 'button',
          tabindex: '0',
          'aria-label': card.label
        });
        hit.appendChild(svgEl('circle', { cx: cp.x.toFixed(1), cy: cp.y.toFixed(1), r: '18', fill: 'transparent' }));
        hit.appendChild(buildMiniMoonIcon(Number(cp.x.toFixed(1)), Number(cp.y.toFixed(1)), 7.0, card.kind));
        hit.addEventListener('click', function (ev) {
          ev.stopPropagation();
          tickHaptic();
          previewState = true;
          driver.glideTo(card.deg, 340);
        });
        svg.appendChild(hit);
        cardEls.push({ el: hit, card: card });
      })(cardinals[ci]);
    }

    var todayPt = polar(CX, CY, R_ORBIT, liveDeg);
    var todayAnchor = svgEl('circle', {
      cx: todayPt.x.toFixed(2), cy: todayPt.y.toFixed(2), r: '3',
      'class': 'rh-today-anchor'
    });
    svg.appendChild(todayAnchor);

    var knobGroup = svgEl('g', { 'class': 'rh-scrub-knob rh-scrub-knob--moon' });
    var knobHalo = svgEl('circle', { cx: CX, cy: CY - R_ORBIT, r: '12.5', 'class': 'rh-knob-halo rh-knob-halo--moon' });
    var knobRing = svgEl('circle', { cx: CX, cy: CY - R_ORBIT, r: '7.2', 'class': 'rh-knob-ring' });
    var knobCore = svgEl('circle', { cx: CX, cy: CY - R_ORBIT, r: '3.2', 'class': 'rh-knob-core rh-knob-core--moon' });
    knobGroup.appendChild(knobHalo);
    knobGroup.appendChild(knobRing);
    knobGroup.appendChild(knobCore);
    svg.appendChild(knobGroup);

    svgWrap.appendChild(svg);
    plate.appendChild(svgWrap);

    var foot = htmlEl('div', 'rh-float-foot');
    var quietFoot = htmlEl('span', 'rh-quiet-foot');
    foot.appendChild(quietFoot);
    plate.appendChild(foot);

    var lastQuadrant = -1;
    var previewState = false;

    function renderMoonAt(deg) {
      var normDeg = ((deg % 360) + 360) % 360;
      var p = normDeg / 360;
      var quad = Math.floor(((p + 0.04) % 1) * 4);
      if (lastQuadrant !== -1 && lastQuadrant !== quad) {
        tickHaptic();
      }
      lastQuadrant = quad;

      shadowPath.setAttribute('d', moonShadowPath(CX, CY, R_MOON, p));
      progArc.setAttribute('d', normDeg > 1.5 ? arcPath(CX, CY, R_ORBIT, 0, normDeg) : '');

      var pt = polar(CX, CY, R_ORBIT, normDeg);
      knobHalo.setAttribute('cx', pt.x.toFixed(2));
      knobHalo.setAttribute('cy', pt.y.toFixed(2));
      knobRing.setAttribute('cx', pt.x.toFixed(2));
      knobRing.setAttribute('cy', pt.y.toFixed(2));
      knobCore.setAttribute('cx', pt.x.toFixed(2));
      knobCore.setAttribute('cy', pt.y.toFixed(2));

      for (var k = 0; k < cardEls.length; k++) {
        var diff = Math.abs(normDeg - cardEls[k].card.deg);
        if (diff > 180) diff = 360 - diff;
        cardEls[k].el.classList.toggle('is-phase-active', diff < 12);
      }

      var illumPct = (!previewState && liveInfo)
        ? liveInfo.illum
        : Math.round(0.5 * (1 - Math.cos(p * TWO_PI)) * 100);
      var tInfo = (!previewState && liveInfo)
        ? { label: liveInfo.label, tithi: liveInfo.tithi }
        : phaseToTithiLabel(p);

      heroTitle.textContent = tInfo.label;
      heroSub.textContent = illumPct + '% lit';
      resetBtn.hidden = !previewState;
      todayAnchor.style.opacity = previewState ? '0.85' : '0';
      svg.setAttribute('aria-valuenow', String(Math.round(p * 100)));

      if (previewState) {
        var deltaPhase = p - livePhase;
        if (deltaPhase > 0.5) deltaPhase -= 1;
        if (deltaPhase < -0.5) deltaPhase += 1;
        quietFoot.textContent = 'Tithi ' + tInfo.tithi + ' · ' + msToShortDate(anchorMs + deltaPhase * SYNODIC * DAY_MS);
      } else {
        var distFull = ((0.5 - p + 1) % 1) * SYNODIC;
        var distNew = ((1.0 - p) % 1) * SYNODIC;
        var nextStr;
        if (Math.abs(p - 0.5) < 0.035) {
          nextStr = Math.round(distNew) + 'd → Amavasya';
        } else if (p < 0.035 || p > 0.965) {
          nextStr = Math.round(distFull) + 'd → Purnima';
        } else if (distFull < distNew) {
          nextStr = Math.max(1, Math.round(distFull)) + 'd → Purnima';
        } else {
          nextStr = Math.max(1, Math.round(distNew)) + 'd → Amavasya';
        }
        quietFoot.textContent = 'Tithi ' + tInfo.tithi + ' · ' + nextStr;
      }
    }

    var driver = createAngleDriver(liveDeg, renderMoonAt);
    plate._stopDriver = driver.stop;

    resetBtn.addEventListener('click', function () {
      tickHaptic();
      previewState = false;
      driver.glideTo(liveDeg, 340);
    });

    var dragging = false;
    var activePointerId = null;

    svg.addEventListener('pointerdown', function (e) {
      var hit = clientToAngleDeg(svg, e.clientX, e.clientY);
      if (hit.dist < 44 || hit.dist > 142) return;
      dragging = true;
      activePointerId = e.pointerId;
      previewState = true;
      plate.classList.add('is-scrubbing');
      try { svg.setPointerCapture(e.pointerId); } catch (_) {}
      driver.glideTo(hit.deg, 110);
    });
    svg.addEventListener('pointermove', function (e) {
      if (!dragging || e.pointerId !== activePointerId) return;
      driver.snapTo(clientToAngleDeg(svg, e.clientX, e.clientY).deg);
    });
    function endDrag(e) {
      if (!dragging || (e && activePointerId != null && e.pointerId !== activePointerId)) return;
      dragging = false;
      activePointerId = null;
      plate.classList.remove('is-scrubbing');
    }
    svg.addEventListener('pointerup', endDrag);
    svg.addEventListener('pointercancel', endDrag);

    svg.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        previewState = true;
        driver.glideTo(driver.get() + 12, 180);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        previewState = true;
        driver.glideTo(driver.get() - 12, 180);
      } else if (e.key === 'Home') {
        e.preventDefault();
        previewState = false;
        driver.glideTo(liveDeg, 320);
      }
    });

    renderMoonAt(liveDeg);
    return plate;
  }

  /* ═════════════════════════════════════════════════════════════════════════
     MODAL LENS LIFECYCLE — Connected Origin-Aware Open & Close
     ═════════════════════════════════════════════════════════════════════════ */
  function onKeyDown(e) {
    if (!activeLens) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeActive();
    }
  }

  function closeActive() {
    if (!activeLens) return;
    var lens = activeLens;
    activeLens = null;
    if (lens._stopDriver) {
      try { lens._stopDriver(); } catch (_) {}
    }
    document.removeEventListener('keydown', onKeyDown, true);
    document.documentElement.classList.remove('rh-lens-open');
    lens.classList.remove('is-open');
    lens.classList.add('is-closing');
    setTimeout(function () {
      if (lens.parentNode) lens.parentNode.removeChild(lens);
      if (prevFocus && typeof prevFocus.focus === 'function') {
        try { prevFocus.focus({ preventScroll: true }); } catch (_) {}
      }
      prevFocus = null;
    }, 220);
    return true;
  }

  function openLens(kind, opts, triggerEl) {
    if (activeLens) closeActive();
    prevFocus = triggerEl || document.activeElement;

    var lens = htmlEl('div', 'rh-lens');
    lens.setAttribute('role', 'dialog');
    lens.setAttribute('aria-modal', 'true');
    lens.setAttribute('aria-label', kind === 'season' ? 'Season wheel' : 'Moon phase wheel');

    var bg = htmlEl('div', 'rh-lens-bg');
    var dismiss = htmlEl('button', 'rh-lens-dismiss');
    dismiss.type = 'button';
    dismiss.setAttribute('aria-label', 'Dismiss');
    dismiss.addEventListener('click', closeActive);

    var floatWrap = htmlEl('div', 'rh-lens-float');

    /* Compute subtle directional origin vector from the tapped Season/Moon tile */
    if (triggerEl && typeof triggerEl.getBoundingClientRect === 'function') {
      var r = triggerEl.getBoundingClientRect();
      var vw = window.innerWidth || 390;
      var vh = window.innerHeight || 844;
      var dx = clamp(((r.left + r.width / 2) - vw / 2) * 0.24, -44, 44);
      var dy = clamp(((r.top + r.height / 2) - vh / 2) * 0.22, -48, 48);
      floatWrap.style.setProperty('--origin-x', dx.toFixed(1) + 'px');
      floatWrap.style.setProperty('--origin-y', dy.toFixed(1) + 'px');
    }

    var card = (kind === 'season') ? buildSeasonCard(opts, lens) : buildMoonCard(opts, lens);
    lens._stopDriver = card._stopDriver;
    floatWrap.appendChild(card);

    lens.appendChild(bg);
    lens.appendChild(dismiss);
    lens.appendChild(floatWrap);
    document.body.appendChild(lens);
    activeLens = lens;
    document.documentElement.classList.add('rh-lens-open');
    document.addEventListener('keydown', onKeyDown, true);

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (activeLens === lens) lens.classList.add('is-open');
      });
    });
  }

  function enhanceTiles(container) {
    if (!container) return;
    var tiles = container.querySelectorAll('.rt-tile[data-rt]');
    for (var i = 0; i < tiles.length; i++) {
      var tile = tiles[i];
      var head = tile.querySelector('.rt-head');
      if (head && !head.querySelector('.rt-tap-cue')) {
        var oldBadge = head.querySelector('.rt-badge');
        if (oldBadge) oldBadge.remove();
        var cue = document.createElement('span');
        cue.className = 'rt-tap-cue';
        cue.setAttribute('aria-hidden', 'true');
        cue.innerHTML =
          '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M5.5 10.5L10.5 5.5M6.5 5.5H10.5V9.5"/>' +
          '</svg>';
        head.appendChild(cue);
      }
    }
  }

  function bindTiles(container, opts) {
    if (!container) return;
    enhanceTiles(container);
    var tiles = container.querySelectorAll('.rt-tile[data-rt]');
    for (var i = 0; i < tiles.length; i++) {
      (function (tile) {
        if (tile._rhBound) return;
        tile._rhBound = true;
        tile.addEventListener('click', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          var kind = tile.getAttribute('data-rt');
          if (kind === 'season' || kind === 'moon') {
            tickHaptic();
            openLens(kind, opts || {}, tile);
          }
        });
      })(tiles[i]);
    }
  }

  WC.rhythmDetail = {
    bindTiles: bindTiles,
    openLens: openLens,
    closeActive: closeActive,
    isOpen: function () { return !!activeLens; }
  };
})(window);
