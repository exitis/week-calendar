/*
 Rhythm Detail Lens — Interactive, Visual-First Season & Real-Moon Wheels.
 - Warm Stone Light & 4-Step Warm Obsidian Dark elevated instrument card
 - Tap OR press-and-hold & drag smoothly around either wheel (60fps pointer scrubbing)
 - Real photorealistic Moon (WC.MOON_IMG) with live feathered astronomical terminator
 - Custom minimalist geometric Season icons (India 6 Ritus & Northern/Southern 4 Seasons)
 - Minimal text, zero clutter, full keyboard + accessibility support
 - Preserves E2E selectors (.rh-lens.is-open, .rh-dial-plate--season, .rh-dial-plate--moon)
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
  var MOON_IMG = WC.MOON_IMG || '';

  var MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  var activeLens = null;
  var prevFocus = null;
  var uidCounter = 0;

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

  function isLeapYear(y) {
    return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
  }

  function daysInYear(y) {
    return isLeapYear(y) ? 366 : 365;
  }

  function dateToDayOfYear(y, m, d) {
    var utc = Date.UTC(y, m, d);
    var jan1 = Date.UTC(y, 0, 1);
    return Math.floor((utc - jan1) / DAY_MS) + 1;
  }

  function dayOfYearToShortDate(y, doy) {
    var dt = new Date(Date.UTC(y, 0, doy));
    return dt.getUTCDate() + ' ' + MONTHS_SHORT[dt.getUTCMonth()];
  }

  function msToLocalDayOfYear(ms, fallbackYear) {
    var dt = new Date(ms);
    var y = dt.getFullYear();
    if (fallbackYear && y !== fallbackYear) {
      return y < fallbackYear ? 1 : daysInYear(fallbackYear);
    }
    var jan1 = new Date(y, 0, 1);
    return clamp(Math.floor((new Date(y, dt.getMonth(), dt.getDate()) - jan1) / DAY_MS) + 1, 1, daysInYear(y));
  }

  function msToShortDate(ms) {
    var dt = new Date(ms);
    return MONTHS_SHORT[dt.getMonth()] + ' ' + dt.getDate();
  }

  function buildSeasonIcon(iconKey, color) {
    var g = svgEl('g', {
      fill: 'none',
      stroke: color || 'currentColor',
      'stroke-width': '1.8',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    });

    if (iconKey === 'vasanta' || iconKey === 'spring') {
      var petals = [0, 72, 144, 216, 288];
      for (var i = 0; i < petals.length; i++) {
        var pt = polar(12, 12, 4.6, petals[i]);
        g.appendChild(svgEl('circle', {
          cx: pt.x.toFixed(2),
          cy: pt.y.toFixed(2),
          r: '3.1',
          fill: color,
          'fill-opacity': '0.16',
          stroke: color,
          'stroke-width': '1.5'
        }));
      }
      g.appendChild(svgEl('circle', { cx: '12', cy: '12', r: '2.1', fill: color, stroke: 'none' }));
      return g;
    }

    if (iconKey === 'grishma' || iconKey === 'summer') {
      g.appendChild(svgEl('circle', {
        cx: '12', cy: '12', r: '4.4',
        fill: color, 'fill-opacity': '0.18', stroke: color, 'stroke-width': '1.8'
      }));
      for (var r = 0; r < 8; r++) {
        var ang = r * 45;
        var a = polar(12, 12, 7.2, ang);
        var b = polar(12, 12, 9.7, ang);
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
      var deg = s * 60;
      var p1 = polar(12, 12, 8.2, deg);
      var p2 = polar(12, 12, 8.2, deg + 180);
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

  function buildSeasonSegments(model, year, dark) {
    var totalDays = daysInYear(year);
    var specs;
    if (model === 'north') {
      specs = [
        { key: 'winter',   name: 'Winter',   sM: 0,  sD: 1,  eM: 2,  eD: 19, colorKey: 'Winter' },
        { key: 'spring',   name: 'Spring',   sM: 2,  sD: 20, eM: 5,  eD: 20, colorKey: 'Spring' },
        { key: 'summer',   name: 'Summer',   sM: 5,  sD: 21, eM: 8,  eD: 21, colorKey: 'Summer' },
        { key: 'autumn',   name: 'Autumn',   sM: 8,  sD: 22, eM: 11, eD: 20, colorKey: 'Autumn' },
        { key: 'winter2',  name: 'Winter',   sM: 11, sD: 21, eM: 11, eD: 31, colorKey: 'Winter', mergeInto: 0 }
      ];
    } else if (model === 'south') {
      specs = [
        { key: 'summer',   name: 'Summer',   sM: 0,  sD: 1,  eM: 2,  eD: 19, colorKey: 'Summer' },
        { key: 'autumn',   name: 'Autumn',   sM: 2,  sD: 20, eM: 5,  eD: 20, colorKey: 'Autumn' },
        { key: 'winter',   name: 'Winter',   sM: 5,  sD: 21, eM: 8,  eD: 21, colorKey: 'Winter' },
        { key: 'spring',   name: 'Spring',   sM: 8,  sD: 22, eM: 11, eD: 20, colorKey: 'Spring' },
        { key: 'summer2',  name: 'Summer',   sM: 11, sD: 21, eM: 11, eD: 31, colorKey: 'Summer', mergeInto: 0 }
      ];
    } else {
      specs = [
        { key: 'shishira', name: 'Shishira', sM: 0,  sD: 1,  eM: 1,  eD: 18, colorKey: 'Shishira' },
        { key: 'vasanta',  name: 'Vasanta',  sM: 1,  sD: 19, eM: 3,  eD: 19, colorKey: 'Vasanta' },
        { key: 'grishma',  name: 'Grishma',  sM: 3,  sD: 20, eM: 5,  eD: 20, colorKey: 'Grishma' },
        { key: 'varsha',   name: 'Varsha',   sM: 5,  sD: 21, eM: 7,  eD: 22, colorKey: 'Varsha' },
        { key: 'sharad',   name: 'Sharad',   sM: 7,  sD: 23, eM: 9,  eD: 22, colorKey: 'Sharad' },
        { key: 'hemanta',  name: 'Hemanta',  sM: 9,  sD: 23, eM: 11, eD: 31, colorKey: 'Hemanta' }
      ];
    }

    var palette = colors && colors.seasonColors ? colors.seasonColors(model, dark) : null;
    var fallbacks = {
      Shishira: '#3b82f6', Vasanta: '#10b981', Grishma: '#f59e0b',
      Varsha: '#06b6d4', Sharad: '#ea580c', Hemanta: '#6366f1',
      Spring: '#10b981', Summer: '#f59e0b', Autumn: '#ea580c', Winter: '#3b82f6'
    };

    var raw = specs.map(function (s, idx) {
      var startDoy = dateToDayOfYear(year, s.sM, s.sD);
      var endDoy = dateToDayOfYear(year, s.eM, s.eD);
      var startDeg = ((startDoy - 1) / totalDays) * 360;
      var endDeg = (endDoy / totalDays) * 360;
      var col = (palette && palette[s.colorKey]) || fallbacks[s.colorKey] || '#64748b';
      return {
        idx: idx,
        key: s.key,
        iconKey: s.key.replace(/2$/, ''),
        name: s.name,
        color: col,
        startDoy: startDoy,
        endDoy: endDoy,
        startDeg: startDeg,
        endDeg: endDeg,
        midDeg: (startDeg + endDeg) / 2,
        days: endDoy - startDoy + 1,
        rangeLabel: dayOfYearToShortDate(year, startDoy) + ' – ' + dayOfYearToShortDate(year, endDoy),
        mergeInto: s.mergeInto
      };
    });

    var logical = [];
    for (var i = 0; i < raw.length; i++) {
      if (raw[i].mergeInto == null) {
        logical.push(raw[i]);
      } else {
        var target = raw[raw[i].mergeInto];
        target.days += raw[i].days;
        target.rangeLabel = dayOfYearToShortDate(year, raw[i].startDoy) + ' – ' + dayOfYearToShortDate(year, target.endDoy);
        raw[i].logicalIdx = raw[i].mergeInto;
      }
      if (raw[i].logicalIdx == null) raw[i].logicalIdx = i;
    }

    return { segments: raw, logical: logical, totalDays: totalDays };
  }

  function findSegmentForDoy(segments, doy) {
    for (var i = 0; i < segments.length; i++) {
      if (doy >= segments[i].startDoy && doy <= segments[i].endDoy) return segments[i];
    }
    return segments[0];
  }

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
    var waxing = p < 0.5;

    if (waxing) {
      var sweepTermW = p < 0.25 ? 0 : 1;
      return 'M ' + cx.toFixed(2) + ' ' + topY.toFixed(2) +
        ' A ' + ro + ' ' + ro + ' 0 0 0 ' + cx.toFixed(2) + ' ' + botY.toFixed(2) +
        ' A ' + rx.toFixed(2) + ' ' + ro + ' 0 0 ' + sweepTermW + ' ' + cx.toFixed(2) + ' ' + topY.toFixed(2) + ' Z';
    } else {
      var sweepTermN = p < 0.75 ? 0 : 1;
      return 'M ' + cx.toFixed(2) + ' ' + topY.toFixed(2) +
        ' A ' + ro + ' ' + ro + ' 0 0 1 ' + cx.toFixed(2) + ' ' + botY.toFixed(2) +
        ' A ' + rx.toFixed(2) + ' ' + ro + ' 0 0 ' + sweepTermN + ' ' + cx.toFixed(2) + ' ' + topY.toFixed(2) + ' Z';
    }
  }

  function moonPhaseLabel(phase, isHindu) {
    var p = ((phase % 1) + 1) % 1;
    if (p < 0.035 || p > 0.965) return isHindu ? 'Amavasya' : 'New Moon';
    if (Math.abs(p - 0.5) < 0.035) return isHindu ? 'Purnima' : 'Full Moon';
    if (Math.abs(p - 0.25) < 0.035) return isHindu ? 'Shukla Ashtami' : 'First Quarter';
    if (Math.abs(p - 0.75) < 0.035) return isHindu ? 'Krishna Ashtami' : 'Last Quarter';
    if (p < 0.25) return isHindu ? 'Shukla Paksha' : 'Waxing Crescent';
    if (p < 0.5) return isHindu ? 'Shukla Paksha' : 'Waxing Gibbous';
    if (p < 0.75) return isHindu ? 'Krishna Paksha' : 'Waning Gibbous';
    return isHindu ? 'Krishna Paksha' : 'Waning Crescent';
  }

  function buildMiniMoonIcon(cx, cy, r, kind) {
    var g = svgEl('g', { 'class': 'rh-cardinal-icon' });
    g.appendChild(svgEl('circle', { cx: cx, cy: cy, r: r, 'class': 'rh-mini-moon-bg' }));
    if (kind === 'full') {
      g.appendChild(svgEl('circle', { cx: cx, cy: cy, r: r - 0.8, 'class': 'rh-mini-moon-lit' }));
    } else if (kind === 'first') {
      g.appendChild(svgEl('path', {
        d: 'M ' + cx + ' ' + (cy - r + 0.8) + ' A ' + (r - 0.8) + ' ' + (r - 0.8) + ' 0 0 1 ' + cx + ' ' + (cy + r - 0.8) + ' Z',
        'class': 'rh-mini-moon-lit'
      }));
    } else if (kind === 'last') {
      g.appendChild(svgEl('path', {
        d: 'M ' + cx + ' ' + (cy - r + 0.8) + ' A ' + (r - 0.8) + ' ' + (r - 0.8) + ' 0 0 0 ' + cx + ' ' + (cy + r - 0.8) + ' Z',
        'class': 'rh-mini-moon-lit'
      }));
    } else {
      g.appendChild(svgEl('circle', { cx: cx, cy: cy, r: r - 1.5, 'class': 'rh-mini-moon-new' }));
    }
    return g;
  }

  function clientToAngleDeg(svg, clientX, clientY) {
    var rect = svg.getBoundingClientRect();
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height / 2;
    var dx = clientX - cx;
    var dy = clientY - cy;
    var dist = Math.hypot(dx, dy) / (rect.width / 268);
    var deg = (Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360) % 360;
    return { deg: deg, dist: dist };
  }

  function makeCloseBtn() {
    var btn = htmlEl('button', 'sh-x');
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Close');
    btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    btn.addEventListener('click', function () { closeActive(); });
    return btn;
  }

  function buildSeasonCard(opts) {
    var rawAnchor = opts.anchorMs || Date.now();
    var nowMs = Date.now();
    var anchorMs = (Math.abs(nowMs - rawAnchor) < 6 * DAY_MS) ? nowMs : rawAnchor;
    var year = new Date(anchorMs).getFullYear();
    var model = opts.hemi || opts.seasonModel || 'india';
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';

    var data = buildSeasonSegments(model, year, dark);
    var segments = data.segments;
    var logical = data.logical;
    var totalDays = data.totalDays;

    var liveDoy = msToLocalDayOfYear(anchorMs, year);
    var liveDeg = ((liveDoy - 0.5) / totalDays) * 360;

    var plate = htmlEl('div', 'rh-dial-plate rh-dial-plate--season');

    var head = htmlEl('div', 'rh-head');
    var headLeft = htmlEl('div', 'rh-head-meta');
    var yearPill = htmlEl('span', 'rh-status-pill', String(year));
    var resetBtn = htmlEl('button', 'rh-reset-pill', 'Today');
    resetBtn.type = 'button';
    resetBtn.hidden = true;
    headLeft.appendChild(yearPill);
    headLeft.appendChild(resetBtn);
    head.appendChild(headLeft);
    head.appendChild(makeCloseBtn());
    plate.appendChild(head);

    var CX = 134, CY = 134, R_ARC = 100, R_TICK_IN = 82, R_TICK_OUT = 86, R_COMPASS = 123, R_WELL = 68;
    var svgWrap = htmlEl('div', 'rh-svg-wrap');
    var svg = svgEl('svg', {
      viewBox: '0 0 268 268',
      'class': 'rh-wheel rh-wheel--interactive',
      role: 'slider',
      'aria-label': 'Season wheel — drag or tap to explore seasons',
      'aria-valuemin': '1',
      'aria-valuemax': String(totalDays),
      'aria-valuenow': String(liveDoy),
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
        x: cp.x.toFixed(1),
        y: (cp.y + 3).toFixed(1),
        'text-anchor': 'middle',
        'class': 'rh-compass'
      });
      ct.textContent = compass[c].lbl;
      svg.appendChild(ct);
    }

    var arcEls = [];
    var GAP = 12.0;
    for (var i = 0; i < segments.length; i++) {
      var seg = segments[i];
      var aPath = arcPath(CX, CY, R_ARC, seg.startDeg + GAP / 2, seg.endDeg - GAP / 2);
      var pathEl = svgEl('path', {
        d: aPath,
        fill: 'none',
        stroke: seg.color,
        'stroke-width': '16',
        'stroke-linecap': 'round',
        'class': 'rh-sector',
        'data-seg': String(seg.logicalIdx)
      });
      svg.appendChild(pathEl);
      arcEls.push({ el: pathEl, seg: seg });
    }

    svg.appendChild(svgEl('circle', { cx: CX, cy: CY, r: R_WELL, 'class': 'rh-wheel-readout' }));

    var iconHost = svgEl('g', {
      transform: 'translate(118, 92) scale(1.33)',
      'class': 'rh-season-icon-host'
    });
    svg.appendChild(iconHost);

    var titleEl = svgEl('text', { x: CX, y: 146, 'text-anchor': 'middle', 'class': 'rh-wheel-title' });
    var rangeEl = svgEl('text', { x: CX, y: 164, 'text-anchor': 'middle', 'class': 'rh-wheel-sub' });
    svg.appendChild(titleEl);
    svg.appendChild(rangeEl);

    var todayPt = polar(CX, CY, R_ARC, liveDeg);
    var todayAnchor = svgEl('circle', {
      cx: todayPt.x.toFixed(2),
      cy: todayPt.y.toFixed(2),
      r: '3.2',
      'class': 'rh-today-anchor'
    });
    svg.appendChild(todayAnchor);

    var knobGroup = svgEl('g', { 'class': 'rh-scrub-knob' });
    var knobHalo = svgEl('circle', { cx: CX, cy: CY - R_ARC, r: '12', 'class': 'rh-knob-halo' });
    var knobRing = svgEl('circle', { cx: CX, cy: CY - R_ARC, r: '7.5', 'class': 'rh-knob-ring' });
    var knobCore = svgEl('circle', { cx: CX, cy: CY - R_ARC, r: '3.4', 'class': 'rh-knob-core' });
    knobGroup.appendChild(knobHalo);
    knobGroup.appendChild(knobRing);
    knobGroup.appendChild(knobCore);
    svg.appendChild(knobGroup);

    svgWrap.appendChild(svg);
    plate.appendChild(svgWrap);

    var foot = htmlEl('div', 'rh-foot-mini');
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
          updateSeasonView(lSeg.midDeg, true);
        });
        dotsWrap.appendChild(dot);
        dotBtns.push({ btn: dot, seg: lSeg });
      })(logical[d]);
    }
    var cueEl = htmlEl('span', 'rh-foot-cue');
    foot.appendChild(dotsWrap);
    foot.appendChild(cueEl);
    plate.appendChild(foot);

    var currentLogicalIdx = -1;
    var isPreview = false;

    function updateSeasonView(deg, previewMode) {
      var normDeg = ((deg % 360) + 360) % 360;
      var doy = clamp(Math.floor((normDeg / 360) * totalDays) + 1, 1, totalDays);
      var seg = findSegmentForDoy(segments, doy);
      var lSeg = segments[seg.logicalIdx];

      if (currentLogicalIdx !== -1 && currentLogicalIdx !== seg.logicalIdx) {
        tickHaptic();
      }
      currentLogicalIdx = seg.logicalIdx;
      isPreview = !!previewMode;

      var pt = polar(CX, CY, R_ARC, normDeg);
      knobHalo.setAttribute('cx', pt.x.toFixed(2));
      knobHalo.setAttribute('cy', pt.y.toFixed(2));
      knobRing.setAttribute('cx', pt.x.toFixed(2));
      knobRing.setAttribute('cy', pt.y.toFixed(2));
      knobCore.setAttribute('cx', pt.x.toFixed(2));
      knobCore.setAttribute('cy', pt.y.toFixed(2));
      knobCore.setAttribute('fill', lSeg.color);
      knobHalo.setAttribute('fill', lSeg.color);

      for (var k = 0; k < arcEls.length; k++) {
        var active = arcEls[k].seg.logicalIdx === seg.logicalIdx;
        arcEls[k].el.classList.toggle('is-active', active);
        arcEls[k].el.setAttribute('stroke-width', active ? '19' : '14');
      }

      while (iconHost.firstChild) iconHost.removeChild(iconHost.firstChild);
      iconHost.appendChild(buildSeasonIcon(lSeg.iconKey, lSeg.color));
      titleEl.textContent = lSeg.name;
      rangeEl.textContent = isPreview ? dayOfYearToShortDate(year, doy) : lSeg.rangeLabel;

      for (var b = 0; b < dotBtns.length; b++) {
        dotBtns[b].btn.classList.toggle('is-active', dotBtns[b].seg.logicalIdx === seg.logicalIdx);
      }

      resetBtn.hidden = !isPreview;
      todayAnchor.style.opacity = isPreview ? '0.85' : '0';
      svg.setAttribute('aria-valuenow', String(doy));

      if (isPreview) {
        cueEl.textContent = lSeg.rangeLabel;
      } else {
        var nextLogicalIdx = (logical.indexOf(lSeg) + 1) % logical.length;
        var nextSeg = logical[nextLogicalIdx];
        var daysLeft = seg.endDoy - liveDoy + 1;
        cueEl.textContent = daysLeft + 'd → ' + nextSeg.name;
      }
    }

    resetBtn.addEventListener('click', function () {
      tickHaptic();
      updateSeasonView(liveDeg, false);
    });

    var dragging = false;
    var activePointerId = null;

    svg.addEventListener('pointerdown', function (e) {
      var hit = clientToAngleDeg(svg, e.clientX, e.clientY);
      if (hit.dist < 56 || hit.dist > 134) return;
      dragging = true;
      activePointerId = e.pointerId;
      plate.classList.add('is-scrubbing');
      try { svg.setPointerCapture(e.pointerId); } catch (_) {}
      updateSeasonView(hit.deg, true);
    });

    svg.addEventListener('pointermove', function (e) {
      if (!dragging || e.pointerId !== activePointerId) return;
      var hit = clientToAngleDeg(svg, e.clientX, e.clientY);
      updateSeasonView(hit.deg, true);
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
        var nextIdx = (logical.findIndex(function (s) { return s.logicalIdx === currentLogicalIdx; }) + 1) % logical.length;
        updateSeasonView(logical[nextIdx].midDeg, true);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        var prevIdx = (logical.findIndex(function (s) { return s.logicalIdx === currentLogicalIdx; }) - 1 + logical.length) % logical.length;
        updateSeasonView(logical[prevIdx].midDeg, true);
      } else if (e.key === 'Home') {
        e.preventDefault();
        updateSeasonView(liveDeg, false);
      }
    });

    updateSeasonView(liveDeg, false);
    return plate;
  }

  function buildMoonCard(opts) {
    var rawAnchor = opts.anchorMs || Date.now();
    var nowMs = Date.now();
    var anchorMs = (Math.abs(nowMs - rawAnchor) < 6 * DAY_MS) ? nowMs : rawAnchor;
    var lunarMode = opts.lunarMode || 'hindu';
    var isHindu = (lunarMode === 'hindu');

    var info = lunar && lunar.moonPhaseInfo ? lunar.moonPhaseInfo(anchorMs) : { phase: 0.5, illum: 1, ageDays: 14.8 };
    var livePhase = ((info.phase % 1) + 1) % 1;
    var liveDeg = livePhase * 360;

    var plate = htmlEl('div', 'rh-dial-plate rh-dial-plate--moon');

    var head = htmlEl('div', 'rh-head');
    var headLeft = htmlEl('div', 'rh-head-meta');
    var illumPill = htmlEl('span', 'rh-status-pill', '');
    var resetBtn = htmlEl('button', 'rh-reset-pill', 'Today');
    resetBtn.type = 'button';
    resetBtn.hidden = true;
    headLeft.appendChild(illumPill);
    headLeft.appendChild(resetBtn);
    head.appendChild(headLeft);
    head.appendChild(makeCloseBtn());
    plate.appendChild(head);

    var CX = 134, CY = 134, R_ORBIT = 102, R_WELL = 66, R_MOON = 56;
    var clipId = uid('rh-moon-clip');
    var blurId = uid('rh-moon-term-blur');
    var limbId = uid('rh-moon-limb-grad');

    var svgWrap = htmlEl('div', 'rh-svg-wrap');
    var svg = svgEl('svg', {
      viewBox: '0 0 268 268',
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
    filt.appendChild(svgEl('feGaussianBlur', { stdDeviation: '2.6' }));
    defs.appendChild(filt);

    var limbGrad = svgEl('radialGradient', { id: limbId, cx: '50%', cy: '50%', r: '50%' });
    limbGrad.appendChild(svgEl('stop', { offset: '74%', 'stop-color': '#000000', 'stop-opacity': '0' }));
    limbGrad.appendChild(svgEl('stop', { offset: '94%', 'stop-color': '#000000', 'stop-opacity': '0.22' }));
    limbGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#000000', 'stop-opacity': '0.52' }));
    defs.appendChild(limbGrad);
    svg.appendChild(defs);

    svg.appendChild(svgEl('circle', { cx: CX, cy: CY, r: R_ORBIT, 'class': 'rh-moon-orbit' }));

    for (var t = 0; t < 30; t++) {
      var tDeg = (t / 30) * 360;
      if (t === 0 || t === 15) continue;
      var tp = polar(CX, CY, R_ORBIT, tDeg);
      svg.appendChild(svgEl('circle', {
        cx: tp.x.toFixed(2),
        cy: tp.y.toFixed(2),
        r: (t % 5 === 0) ? '1.8' : '1.15',
        'class': 'rh-tithi-dot'
      }));
    }

    var progArc = svgEl('path', { d: '', 'class': 'rh-moon-prog' });
    svg.appendChild(progArc);

    svg.appendChild(svgEl('circle', { cx: CX, cy: CY, r: R_WELL, 'class': 'rh-moon-well' }));

    var moonGroup = svgEl('g', { 'clip-path': 'url(#' + clipId + ')' });
    var moonImg = svgEl('image', {
      x: CX - R_MOON,
      y: CY - R_MOON,
      width: R_MOON * 2,
      height: R_MOON * 2,
      preserveAspectRatio: 'xMidYMid slice'
    });
    var mSrc = WC.MOON_IMG || MOON_IMG;
    moonImg.setAttribute('href', mSrc);
    moonImg.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', mSrc);
    moonGroup.appendChild(moonImg);

    moonGroup.appendChild(svgEl('circle', { cx: CX, cy: CY, r: R_MOON, fill: 'url(#' + limbId + ')' }));

    var shadowPath = svgEl('path', {
      d: '',
      fill: '#08090d',
      'fill-opacity': '0.89',
      filter: 'url(#' + blurId + ')',
      'class': 'rh-moon-shadow'
    });
    moonGroup.appendChild(shadowPath);
    svg.appendChild(moonGroup);

    svg.appendChild(svgEl('circle', { cx: CX, cy: CY, r: R_MOON, 'class': 'rh-moon-limb-rim' }));

    var cardinals = [
      { kind: 'new',   deg: 0,   phase: 0.0,  label: isHindu ? 'Amavasya' : 'New Moon' },
      { kind: 'first', deg: 90,  phase: 0.25, label: 'First Quarter' },
      { kind: 'full',  deg: 180, phase: 0.50, label: isHindu ? 'Purnima' : 'Full Moon' },
      { kind: 'last',  deg: 270, phase: 0.75, label: 'Last Quarter' }
    ];
    var cardEls = [];
    for (var ci = 0; ci < cardinals.length; ci++) {
      (function (card) {
        var cp = polar(CX, CY, R_ORBIT, card.deg);
        var hit = svgEl('g', {
          'class': 'rh-moon-phase-hit',
          role: 'button',
          tabindex: '0',
          'aria-label': card.label
        });
        hit.appendChild(svgEl('circle', { cx: cp.x.toFixed(1), cy: cp.y.toFixed(1), r: '18', fill: 'transparent' }));
        hit.appendChild(buildMiniMoonIcon(Number(cp.x.toFixed(1)), Number(cp.y.toFixed(1)), 7.2, card.kind));
        hit.addEventListener('click', function (ev) {
          ev.stopPropagation();
          tickHaptic();
          updateMoonView(card.phase, true);
        });
        svg.appendChild(hit);
        cardEls.push({ el: hit, card: card });
      })(cardinals[ci]);
    }

    var todayPt = polar(CX, CY, R_ORBIT, liveDeg);
    var todayAnchor = svgEl('circle', {
      cx: todayPt.x.toFixed(2),
      cy: todayPt.y.toFixed(2),
      r: '3',
      'class': 'rh-today-anchor'
    });
    svg.appendChild(todayAnchor);

    var knobGroup = svgEl('g', { 'class': 'rh-scrub-knob rh-scrub-knob--moon' });
    var knobHalo = svgEl('circle', { cx: CX, cy: CY - R_ORBIT, r: '13', 'class': 'rh-knob-halo rh-knob-halo--moon' });
    var knobRing = svgEl('circle', { cx: CX, cy: CY - R_ORBIT, r: '7.5', 'class': 'rh-knob-ring' });
    var knobCore = svgEl('circle', { cx: CX, cy: CY - R_ORBIT, r: '3.2', 'class': 'rh-knob-core rh-knob-core--moon' });
    knobGroup.appendChild(knobHalo);
    knobGroup.appendChild(knobRing);
    knobGroup.appendChild(knobCore);
    svg.appendChild(knobGroup);

    svgWrap.appendChild(svg);
    plate.appendChild(svgWrap);

    var foot = htmlEl('div', 'rh-foot-mini');
    var footLeft = htmlEl('div', 'rh-moon-foot-left');
    var phaseTitle = htmlEl('span', 'rh-foot-main');
    var dayChip = htmlEl('span', 'rh-day-chip');
    footLeft.appendChild(phaseTitle);
    footLeft.appendChild(dayChip);
    var cueEl = htmlEl('span', 'rh-foot-cue');
    foot.appendChild(footLeft);
    foot.appendChild(cueEl);
    plate.appendChild(foot);

    var lastQuadrant = -1;
    var currentPhase = livePhase;

    function updateMoonView(phase, previewMode) {
      var p = ((phase % 1) + 1) % 1;
      currentPhase = p;
      var deg = p * 360;
      var quad = Math.floor(((p + 0.04) % 1) * 4);
      if (lastQuadrant !== -1 && lastQuadrant !== quad) {
        tickHaptic();
      }
      lastQuadrant = quad;

      var sp = moonShadowPath(CX, CY, R_MOON, p);
      shadowPath.setAttribute('d', sp);

      progArc.setAttribute('d', deg > 1.5 ? arcPath(CX, CY, R_ORBIT, 0, deg) : '');
      var pt = polar(CX, CY, R_ORBIT, deg);
      knobHalo.setAttribute('cx', pt.x.toFixed(2));
      knobHalo.setAttribute('cy', pt.y.toFixed(2));
      knobRing.setAttribute('cx', pt.x.toFixed(2));
      knobRing.setAttribute('cy', pt.y.toFixed(2));
      knobCore.setAttribute('cx', pt.x.toFixed(2));
      knobCore.setAttribute('cy', pt.y.toFixed(2));

      for (var k = 0; k < cardEls.length; k++) {
        var diff = Math.abs(deg - cardEls[k].card.deg);
        if (diff > 180) diff = 360 - diff;
        cardEls[k].el.classList.toggle('is-phase-active', diff < 12);
      }

      var illumPct = Math.round(0.5 * (1 - Math.cos(p * TWO_PI)) * 100);
      var lunarDay = clamp(Math.floor(p * 30) + 1, 1, 30);

      illumPill.textContent = illumPct + '% lit';
      phaseTitle.textContent = moonPhaseLabel(p, isHindu);
      dayChip.textContent = (isHindu ? 'T' : 'D') + lunarDay;
      resetBtn.hidden = !previewMode;
      todayAnchor.style.opacity = previewMode ? '0.85' : '0';
      svg.setAttribute('aria-valuenow', String(Math.round(p * 100)));

      if (previewMode) {
        var deltaPhase = p - livePhase;
        if (deltaPhase > 0.5) deltaPhase -= 1;
        if (deltaPhase < -0.5) deltaPhase += 1;
        var approxMs = anchorMs + deltaPhase * SYNODIC * DAY_MS;
        cueEl.textContent = msToShortDate(approxMs);
      } else {
        var distFull = ((0.5 - p + 1) % 1) * SYNODIC;
        var distNew = ((1.0 - p) % 1) * SYNODIC;
        if (Math.abs(p - 0.5) < 0.035) {
          cueEl.textContent = Math.round(distNew) + 'd → ' + (isHindu ? 'Amavasya' : 'New');
        } else if (p < 0.035 || p > 0.965) {
          cueEl.textContent = Math.round(distFull) + 'd → ' + (isHindu ? 'Purnima' : 'Full');
        } else if (distFull < distNew) {
          var df = Math.max(1, Math.round(distFull));
          cueEl.textContent = df + 'd → ' + (isHindu ? 'Purnima' : 'Full');
        } else {
          var dn = Math.max(1, Math.round(distNew));
          cueEl.textContent = dn + 'd → ' + (isHindu ? 'Amavasya' : 'New');
        }
      }
    }

    resetBtn.addEventListener('click', function () {
      tickHaptic();
      updateMoonView(livePhase, false);
    });

    var dragging = false;
    var activePointerId = null;

    svg.addEventListener('pointerdown', function (e) {
      var hit = clientToAngleDeg(svg, e.clientX, e.clientY);
      if (hit.dist < 58 || hit.dist > 134) return;
      dragging = true;
      activePointerId = e.pointerId;
      plate.classList.add('is-scrubbing');
      try { svg.setPointerCapture(e.pointerId); } catch (_) {}
      updateMoonView(hit.deg / 360, true);
    });

    svg.addEventListener('pointermove', function (e) {
      if (!dragging || e.pointerId !== activePointerId) return;
      var hit = clientToAngleDeg(svg, e.clientX, e.clientY);
      updateMoonView(hit.deg / 360, true);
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
        updateMoonView(currentPhase + 1 / 30, true);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        updateMoonView(currentPhase - 1 / 30, true);
      } else if (e.key === 'Home') {
        e.preventDefault();
        updateMoonView(livePhase, false);
      }
    });

    updateMoonView(livePhase, false);
    return plate;
  }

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
    }, 190);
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
    dismiss.setAttribute('aria-label', 'Close overlay');
    dismiss.addEventListener('click', function () { closeActive(); });

    var floatWrap = htmlEl('div', 'rh-lens-float');
    var card = (kind === 'season') ? buildSeasonCard(opts) : buildMoonCard(opts);
    floatWrap.appendChild(card);

    lens.appendChild(bg);
    lens.appendChild(dismiss);
    lens.appendChild(floatWrap);
    document.body.appendChild(lens);
    document.documentElement.classList.add('rh-lens-open');

    activeLens = lens;
    document.addEventListener('keydown', onKeyDown, true);

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (activeLens === lens) lens.classList.add('is-open');
      });
    });
  }

  function bindTiles(root, opts) {
    if (!root) return;
    root._rdOpts = opts;
    if (root.dataset.rdBound === '1') return;
    root.dataset.rdBound = '1';
    root.addEventListener('click', function (e) {
      var tile = e.target.closest('.rt-tile[data-rt]');
      if (!tile || !root.contains(tile)) return;
      var kind = tile.dataset.rt;
      if (kind !== 'season' && kind !== 'moon') return;
      var o = root._rdOpts;
      if (!o) return;
      e.preventDefault();
      openLens(kind, o, tile);
    });
  }

  WC.rhythmDetail = {
    bindTiles: bindTiles,
    closeActive: closeActive
  };
})(typeof window !== 'undefined' ? window : globalThis);
