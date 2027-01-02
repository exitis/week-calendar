/*
 Rhythm Detail Inline Slide View + Crafted App Opening Splash Controller
 - Tactile geometric brand-mark opening choreography (icon.svg week-bars + today-dot)
 - Seamless in-place expandable drawer below .wk-rhythm-grid inside Current Week (#p1) or Week Sheet (.sh)
 - Slim horological Season wheel with gentle breathing arc & 52-week bezel ticks
 - Decluttered, Week-Anchored Real-Moon wheel showing this week's 7-day lunar arc on the orbit + single calm week-relation footer
 - Full English (Indian/Standard) & pure Devanagari Hindi localization via WC.i18n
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

  var activeDrawer = null;
  var activeGrid = null;
  var activeKind = null;
  var prevFocus = null;
  var uidCounter = 0;
  var swapSeq = 0;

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
    return ((toDeg - fromDeg + 540) % 360) - 180;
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

  function buildOrganicArcPath(cx, cy, startDeg, endDeg, rInBase, rOutBase, focusDeg, bulgeOut, bulgeIn, sigmaDeg) {
    var span = endDeg - startDeg;
    if (span <= 1.2) return '';
    var steps = clamp(Math.round(span / 2.2), 14, 44);
    var outerPts = [];
    var innerPts = [];

    for (var i = 0; i <= steps; i++) {
      var u = i / steps;
      var deg = startDeg + span * u;
      var edgeTaper = Math.sin(u * Math.PI);
      edgeTaper = Math.pow(Math.max(0, edgeTaper), 0.45);

      var dist = Math.abs(shortestAngleDelta(deg, focusDeg));
      var bell = Math.exp(-(dist * dist) / (2 * sigmaDeg * sigmaDeg));
      var w = bell * (0.28 + 0.72 * edgeTaper);

      var rOut = rOutBase + bulgeOut * w;
      var rIn = rInBase - bulgeIn * w;
      outerPts.push(polar(cx, cy, rOut, deg));
      innerPts.push(polar(cx, cy, rIn, deg));
    }

    var rCapEnd = Math.max(1.5, (Math.hypot(outerPts[steps].x - innerPts[steps].x, outerPts[steps].y - innerPts[steps].y)) / 2);
    var rCapStart = Math.max(1.5, (Math.hypot(outerPts[0].x - innerPts[0].x, outerPts[0].y - innerPts[0].y)) / 2);

    var d = 'M ' + outerPts[0].x.toFixed(2) + ' ' + outerPts[0].y.toFixed(2);
    for (var j = 1; j <= steps; j++) {
      d += ' L ' + outerPts[j].x.toFixed(2) + ' ' + outerPts[j].y.toFixed(2);
    }
    d += ' A ' + rCapEnd.toFixed(2) + ' ' + rCapEnd.toFixed(2) + ' 0 0 1 ' +
      innerPts[steps].x.toFixed(2) + ' ' + innerPts[steps].y.toFixed(2);
    for (var k = steps - 1; k >= 0; k--) {
      d += ' L ' + innerPts[k].x.toFixed(2) + ' ' + innerPts[k].y.toFixed(2);
    }
    d += ' A ' + rCapStart.toFixed(2) + ' ' + rCapStart.toFixed(2) + ' 0 0 1 ' +
      outerPts[0].x.toFixed(2) + ' ' + outerPts[0].y.toFixed(2) + ' Z';
    return d;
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
    var ms = Date.UTC(y, 0, 1 + doy0);
    return dates && dates.formatShortDate ? dates.formatShortDate(ms) : String(doy0 + 1);
  }

  function msToUtcMidnight(ms) {
    var dt = new Date(ms);
    return Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate());
  }

  function msToShortDate(ms) {
    var utcMs = msToUtcMidnight(ms);
    return dates && dates.formatShortDate ? dates.formatShortDate(utcMs) : '';
  }

  function dateToDoy0(y, m, d) {
    return Math.floor((Date.UTC(y, m, d) - Date.UTC(y, 0, 1)) / DAY_MS);
  }

  function currentPrefs() {
    var S = WC.state && WC.state.data ? WC.state.data : {};
    return {
      mode: S.mode || 'jan1',
      start: S.start != null ? S.start : 0,
      hemi: S.hemi || 'in'
    };
  }

  function buildSeasonIcon(iconKey, color) {
    var g = svgEl('g', {
      fill: 'none',
      stroke: color || 'currentColor',
      'stroke-width': '1.75',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    });
    if (WC.icons && WC.icons.seasonIconInner) {
      g.innerHTML = WC.icons.seasonIconInner(iconKey, color);
    }
    return g;
  }

  /* ── 2. Season Segments ────────────────────────────────────────────────── */
  function buildSeasonSegments(hemiPref, year, dark) {
    var i18n = WC.i18n;
    var totalDays = daysInYear(year);
    var isIndia = dates && dates.isIndiaModel ? dates.isIndiaModel(hemiPref) : (hemiPref === 'in');
    var isSouth = dates && dates.isSouthern ? dates.isSouthern(hemiPref) : (hemiPref === 's');
    var specs = [];

    if (isIndia) {
      var ritus = (dates && dates.getRitusForYear) ? dates.getRitusForYear(year) : [];
      for (var i = 0; i < ritus.length; i++) {
        var rk = ritus[i].key || ritus[i].name.toLowerCase();
        var locName = i18n ? i18n.seasonName(rk) : ritus[i].name;
        specs.push({
          key: rk + (ritus[i].mergeInto != null ? '2' : ''),
          iconKey: rk,
          name: locName,
          startDoy: ritus[i].startDoy,
          endDoy: ritus[i].endDoy,
          mergeInto: ritus[i].mergeInto
        });
      }
    } else {
      var keys = isSouth
        ? ['summer', 'autumn', 'winter', 'spring']
        : ['winter', 'spring', 'summer', 'autumn'];
      var dMar20 = dateToDoy0(year, 2, 20);
      var dJun21 = dateToDoy0(year, 5, 21);
      var dSep22 = dateToDoy0(year, 8, 22);
      var dDec21 = dateToDoy0(year, 11, 21);
      var sName = function (k) { return i18n ? i18n.seasonName(k) : (k.charAt(0).toUpperCase() + k.slice(1)); };
      specs = [
        { key: keys[0],       iconKey: keys[0], name: sName(keys[0]), startDoy: 0,      endDoy: dMar20 - 1 },
        { key: keys[1],       iconKey: keys[1], name: sName(keys[1]), startDoy: dMar20, endDoy: dJun21 - 1 },
        { key: keys[2],       iconKey: keys[2], name: sName(keys[2]), startDoy: dJun21, endDoy: dSep22 - 1 },
        { key: keys[3],       iconKey: keys[3], name: sName(keys[3]), startDoy: dSep22, endDoy: dDec21 - 1 },
        { key: keys[0] + '2', iconKey: keys[0], name: sName(keys[0]), startDoy: dDec21, endDoy: totalDays - 1, mergeInto: 0 }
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
      return {
        idx: idx,
        key: s.key,
        iconKey: s.iconKey,
        name: s.name,
        color: col,
        startDoy: s.startDoy,
        endDoy: s.endDoy,
        startDeg: startDeg,
        endDeg: endDeg,
        midDeg: midDeg,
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
    var i18n = WC.i18n;
    var p = ((phase % 1) + 1) % 1;
    var idx = clamp(Math.floor(p * 30), 0, 29);
    var isFull = idx === 14 || Math.abs(p - 0.5) < 0.018;
    var isNew = idx === 29 || p < 0.018 || p > 0.982;
    var tithi = isFull ? 15 : (isNew ? 30 : idx + 1);
    var lbl = i18n ? i18n.tithiLabel(idx, isFull, isNew) : (isFull ? 'Purnima' : (isNew ? 'Amavasya' : 'Tithi ' + tithi));
    return { label: lbl, tithi: tithi };
  }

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
     SEASON WHEEL — Slim Horological Ring + Breathing Curve
     ═════════════════════════════════════════════════════════════════════════ */
  function buildSeasonCard(opts) {
    var i18n = WC.i18n;
    var t = i18n.t;
    var num = i18n.num;
    var prefs = currentPrefs();

    var rawAnchor = opts.anchorMs || Date.now();
    var nowUtc = dates && dates.todayUtcMs ? dates.todayUtcMs() : Date.now();
    var anchorUtc = (Math.abs(nowUtc - rawAnchor) < 6 * DAY_MS) ? nowUtc : rawAnchor;
    var year = new Date(anchorUtc).getUTCFullYear();
    var hemi = opts.hemi || prefs.hemi || 'in';
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';

    var data = buildSeasonSegments(hemi, year, dark);
    var segments = data.segments;
    var logical = data.logical;
    var totalDays = data.totalDays;

    var liveDoy0 = clamp(dates && dates.dayOfYear ? dates.dayOfYear(anchorUtc) : 0, 0, totalDays - 1);
    var liveDeg = ((liveDoy0 + 0.5) / totalDays) * 360;
    var liveWkArr = dates && dates.weekOf ? dates.weekOf(anchorUtc, prefs.mode, prefs.start) : [year, opts.weekNum || 1];

    var plate = htmlEl('div', 'rh-dial-plate rh-dial-plate--season');

    var hero = htmlEl('div', 'rh-hero-readout');
    var heroRow = htmlEl('div', 'rh-hero-row');
    var heroIcon = htmlEl('span', 'rh-hero-ico');
    var heroTitle = htmlEl('span', 'rh-hero-title');
    heroRow.appendChild(heroIcon);
    heroRow.appendChild(heroTitle);

    var heroSubRow = htmlEl('div', 'rh-hero-sub-row');
    var heroSub = htmlEl('span', 'rh-hero-sub');
    var resetBtn = htmlEl('button', 'rh-reset-pill', t('today'));
    resetBtn.type = 'button';
    resetBtn.hidden = true;
    heroSubRow.appendChild(heroSub);
    heroSubRow.appendChild(resetBtn);

    hero.appendChild(heroRow);
    hero.appendChild(heroSubRow);
    plate.appendChild(hero);

    var CX = 140, CY = 140;
    var R_IN_IDLE = 93.0, R_OUT_IDLE = 98.0;
    var R_IN_ACT = 91.8, R_OUT_ACT = 99.3;
    var R_TICK_IN = 76.5, R_TICK_OUT = 81.5;
    var R_COMPASS = 122.0;

    var svgWrap = htmlEl('div', 'rh-svg-wrap');
    var svg = svgEl('svg', {
      viewBox: '0 0 280 280',
      'class': 'rh-wheel rh-wheel--interactive',
      role: 'slider',
      'aria-label': t('seasonSliderAria'),
      'aria-valuemin': '1',
      'aria-valuemax': String(totalDays),
      'aria-valuenow': String(liveDoy0 + 1),
      tabindex: '0'
    });

    svg.appendChild(svgEl('circle', { cx: CX, cy: CY, r: '94.5', 'class': 'rh-track-base' }));

    var weekTicks = [];
    for (var w = 0; w < 52; w++) {
      var wDeg = (w / 52) * 360;
      var maj = (w % 13 === 0);
      var pA = polar(CX, CY, R_TICK_IN - (maj ? 2 : 0), wDeg);
      var pB = polar(CX, CY, R_TICK_OUT, wDeg);
      var line = svgEl('line', {
        x1: pA.x.toFixed(1), y1: pA.y.toFixed(1),
        x2: pB.x.toFixed(1), y2: pB.y.toFixed(1),
        'class': maj ? 'rh-week-tick maj' : 'rh-week-tick'
      });
      svg.appendChild(line);
      weekTicks.push({ el: line, deg: wDeg, maj: maj });
    }

    var compass = i18n.compassLabels();
    for (var c = 0; c < compass.length; c++) {
      var cp = polar(CX, CY, R_COMPASS, compass[c].deg);
      var ct = svgEl('text', {
        x: cp.x.toFixed(1), y: (cp.y + 3).toFixed(1),
        'text-anchor': 'middle', 'class': 'rh-compass'
      });
      ct.textContent = compass[c].lbl;
      svg.appendChild(ct);
    }
    for (var mo = 0; mo < 12; mo++) {
      if (mo % 3 === 0) continue;
      var mp = polar(CX, CY, R_COMPASS - 2, (mo / 12) * 360);
      svg.appendChild(svgEl('circle', {
        cx: mp.x.toFixed(1), cy: mp.y.toFixed(1), r: '1.25',
        'class': 'rh-compass-dot'
      }));
    }

    var arcEls = [];
    var GAP = 5.4;
    for (var i = 0; i < logical.length; i++) {
      var lSegItem = logical[i];
      var sStart = lSegItem.startDeg;
      var sEnd = lSegItem.endDeg;
      for (var m = 0; m < segments.length; m++) {
        if (segments[m].mergeInto === lSegItem.logicalIdx) {
          sStart = segments[m].startDeg - 360;
          break;
        }
      }
      var span = sEnd - sStart;
      var gUse = Math.min(GAP, span * 0.24);
      var sDeg = sStart + gUse / 2;
      var eDeg = sEnd - gUse / 2;
      var pathEl = svgEl('path', {
        d: '',
        fill: lSegItem.color,
        'class': 'rh-petal',
        'data-seg': String(lSegItem.logicalIdx)
      });
      pathEl.style.setProperty('--seg-c', lSegItem.color);
      svg.appendChild(pathEl);
      arcEls.push({ el: pathEl, seg: lSegItem, sDeg: sDeg, eDeg: eDeg });
    }

    var centerGroup = svgEl('g', { 'class': 'rh-season-center' });
    var iconHost = svgEl('g', {
      transform: 'translate(118, 105) scale(1.84)',
      'class': 'rh-season-icon-host'
    });
    var centerCue = svgEl('text', {
      x: CX, y: 169,
      'text-anchor': 'middle',
      'class': 'rh-center-cue'
    });
    centerGroup.appendChild(iconHost);
    centerGroup.appendChild(centerCue);
    svg.appendChild(centerGroup);

    var todayPt = polar(CX, CY, 94.5, liveDeg);
    var todayAnchor = svgEl('circle', {
      cx: todayPt.x.toFixed(2), cy: todayPt.y.toFixed(2), r: '3.2',
      'class': 'rh-today-anchor'
    });
    svg.appendChild(todayAnchor);

    var knobGroup = svgEl('g', { 'class': 'rh-scrub-knob' });
    var knobHalo = svgEl('circle', { cx: CX, cy: CY - 95, r: '12.5', 'class': 'rh-knob-halo' });
    var knobRing = svgEl('circle', { cx: CX, cy: CY - 95, r: '7.0', 'class': 'rh-knob-ring' });
    var knobCore = svgEl('circle', { cx: CX, cy: CY - 95, r: '3.1', 'class': 'rh-knob-core' });
    knobGroup.appendChild(knobHalo);
    knobGroup.appendChild(knobRing);
    knobGroup.appendChild(knobCore);
    svg.appendChild(knobGroup);

    svgWrap.appendChild(svg);
    plate.appendChild(svgWrap);

    var weekFoot = htmlEl('div', 'rh-week-foot');
    var weekDot = htmlEl('span', 'rh-week-dot');
    var weekTxt = htmlEl('span', 'rh-week-txt');
    weekFoot.appendChild(weekDot);
    weekFoot.appendChild(weekTxt);
    plate.appendChild(weekFoot);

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

      plate.style.setProperty('--rh-accent', lSeg.color);
      weekDot.style.background = lSeg.color;

      var sigma = dragging ? 20 : 24;
      var activeBulgeOut = dragging ? 3.2 : 2.2;
      var activeBulgeIn = dragging ? 0.8 : 0.4;
      var neighborBulgeOut = dragging ? 1.0 : 0.5;

      for (var k = 0; k < arcEls.length; k++) {
        var item = arcEls[k];
        var active = item.seg.logicalIdx === seg.logicalIdx;
        item.el.classList.toggle('is-active', active);
        var dPath = buildOrganicArcPath(
          CX, CY,
          item.sDeg, item.eDeg,
          active ? R_IN_ACT : R_IN_IDLE,
          active ? R_OUT_ACT : R_OUT_IDLE,
          normDeg,
          active ? activeBulgeOut : neighborBulgeOut,
          active ? activeBulgeIn : 0.15,
          sigma
        );
        item.el.setAttribute('d', dPath);
      }

      for (var tw = 0; tw < weekTicks.length; tw++) {
        var tk = weekTicks[tw];
        var dAng = Math.abs(shortestAngleDelta(tk.deg, normDeg));
        var inf = dAng < 32 ? Math.cos((dAng / 32) * (Math.PI / 2)) : 0;
        var rIn = R_TICK_IN - (tk.maj ? 2.0 : 0) - inf * 2.2;
        var rOut = R_TICK_OUT + inf * 2.8;
        var p1 = polar(CX, CY, rIn, tk.deg);
        var p2 = polar(CX, CY, rOut, tk.deg);
        tk.el.setAttribute('x1', p1.x.toFixed(1));
        tk.el.setAttribute('y1', p1.y.toFixed(1));
        tk.el.setAttribute('x2', p2.x.toFixed(1));
        tk.el.setAttribute('y2', p2.y.toFixed(1));
        tk.el.style.opacity = (tk.maj ? 0.44 + inf * 0.46 : 0.18 + inf * 0.56).toFixed(2);
      }

      var knobR = (R_IN_ACT + R_OUT_ACT) / 2 + activeBulgeOut * 0.42;
      var pt = polar(CX, CY, knobR, normDeg);
      knobHalo.setAttribute('cx', pt.x.toFixed(2));
      knobHalo.setAttribute('cy', pt.y.toFixed(2));
      knobRing.setAttribute('cx', pt.x.toFixed(2));
      knobRing.setAttribute('cy', pt.y.toFixed(2));
      knobCore.setAttribute('cx', pt.x.toFixed(2));
      knobCore.setAttribute('cy', pt.y.toFixed(2));
      knobCore.setAttribute('fill', lSeg.color);
      knobHalo.setAttribute('fill', lSeg.color);

      if (lastIconKey !== lSeg.iconKey + ':' + lSeg.color) {
        lastIconKey = lSeg.iconKey + ':' + lSeg.color;
        while (iconHost.firstChild) iconHost.removeChild(iconHost.firstChild);
        iconHost.appendChild(buildSeasonIcon(lSeg.iconKey, lSeg.color));
        heroIcon.innerHTML = WC.icons ? WC.icons.seasonSvg(lSeg.iconKey, lSeg.color, 21) : '';
      }

      var curUtcMs = Date.UTC(year, 0, 1 + doy0);
      var wkArr = dates && dates.weekOf ? dates.weekOf(curUtcMs, prefs.mode, prefs.start) : [year, 1];
      heroTitle.textContent = lSeg.name;
      heroSub.textContent = lSeg.rangeLabel;

      resetBtn.hidden = !previewState;
      todayAnchor.style.opacity = previewState ? '0.85' : '0';
      svg.setAttribute('aria-valuenow', String(doy0 + 1));

      if (previewState) {
        centerCue.textContent = doy0ToShortDate(year, doy0);
        weekTxt.textContent = t('weekWord') + ' ' + num(wkArr[1]) + ' · ' + lSeg.name;
      } else if (dates && dates.seasonInfo) {
        var info = dates.seasonInfo(anchorUtc, hemi);
        centerCue.textContent = t('weekWord') + ' ' + num(liveWkArr[1]);
        weekTxt.textContent = t('daysArrow', { d: info.daysUntil, next: info.nextEvent });
      } else {
        var nextIdx = (logical.indexOf(lSeg) + 1) % logical.length;
        centerCue.textContent = t('weekWord') + ' ' + num(liveWkArr[1]);
        weekTxt.textContent = t('daysArrow', { d: seg.endDoy - liveDoy0 + 1, next: logical[nextIdx].name });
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
      e.stopPropagation();
      var hit = clientToAngleDeg(svg, e.clientX, e.clientY);
      if (hit.dist < 46 || hit.dist > 142) return;
      dragging = true;
      activePointerId = e.pointerId;
      previewState = true;
      plate.classList.add('is-scrubbing');
      try { svg.setPointerCapture(e.pointerId); } catch (_) {}
      driver.glideTo(hit.deg, 100);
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
     DECLUTTERED, WEEK-ANCHORED MOON WHEEL
     - Shows the exact 7-day Current Week arc right on the lunar orbit
     - Zero 30-dot noise, zero double-decker dock, zero Tithi/Cycle spam
     - Highlights Full/New Moon if it falls inside this week, else Week # + countdown
     ═════════════════════════════════════════════════════════════════════════ */
  function buildMoonCard(opts) {
    var i18n = WC.i18n;
    var t = i18n.t;
    var num = i18n.num;
    var prefs = currentPrefs();

    var rawAnchor = opts.anchorMs || Date.now();
    var nowMs = Date.now();
    var isCurrent = Math.abs(nowMs - rawAnchor) < 6 * DAY_MS;
    var anchorMs = isCurrent ? nowMs : rawAnchor;
    var todayUtc = dates && dates.todayUtcMs ? dates.todayUtcMs() : msToUtcMidnight(anchorMs);

    var wStartMs = opts.weekStartMs || (msToUtcMidnight(rawAnchor) - 3 * DAY_MS);
    var wEndMs = wStartMs + 7 * DAY_MS;
    var liveWkArr = dates && dates.weekOf ? dates.weekOf(msToUtcMidnight(anchorMs), prefs.mode, prefs.start) : [new Date(anchorMs).getUTCFullYear(), opts.weekNum || 1];

    var elDeg = (lunar && typeof lunar.elongationAt === 'function')
      ? lunar.elongationAt(anchorMs)
      : (typeof opts.moonEl === 'number' ? opts.moonEl : 180);
    var liveInfo = (isCurrent && lunar && typeof lunar.liveInfo === 'function')
      ? lunar.liveInfo(todayUtc, anchorMs)
      : null;

    var livePhase = (((elDeg / 360) % 1) + 1) % 1;
    var liveDeg = livePhase * 360;

    /* Compute this week's 7-day angular span on the lunar orbit */
    var weekStartDeg = (lunar && typeof lunar.elongationAt === 'function')
      ? (((lunar.elongationAt(wStartMs) % 360) + 360) % 360)
      : ((liveDeg - 42 + 360) % 360);
    var weekEndDeg = (lunar && typeof lunar.elongationAt === 'function')
      ? (((lunar.elongationAt(wEndMs) % 360) + 360) % 360)
      : ((liveDeg + 42) % 360);
    var weekArcEnd = weekEndDeg < weekStartDeg ? weekEndDeg + 360 : weekEndDeg;
    if (weekArcEnd - weekStartDeg < 15 || weekArcEnd - weekStartDeg > 130) {
      weekArcEnd = weekStartDeg + (7 / SYNODIC) * 360;
    }

    /* Check if Purnima (Full) or Amavasya (New) lands inside this 7-day week */
    var weekMilestone = null;
    if (lunar && typeof lunar.dayInfo === 'function') {
      for (var d = 0; d < 7; d++) {
        var dayUtc = wStartMs + d * DAY_MS;
        var dInfo = lunar.dayInfo(dayUtc);
        var dk = dInfo && dInfo.event;
        if (dk === 'full' || dk === 'new') {
          weekMilestone = {
            kind: dk,
            eventName: dk === 'full' ? i18n.fullMoonName() : i18n.newMoonName(),
            dateStr: dates && dates.formatShortDate ? dates.formatShortDate(dayUtc) : msToShortDate(dayUtc)
          };
          break;
        }
      }
    }

    var plate = htmlEl('div', 'rh-dial-plate rh-dial-plate--moon');

    var hero = htmlEl('div', 'rh-hero-readout');
    var heroRow = htmlEl('div', 'rh-hero-row');
    var heroTitle = htmlEl('span', 'rh-hero-title');
    heroRow.appendChild(heroTitle);

    var heroSubRow = htmlEl('div', 'rh-hero-sub-row');
    var heroSub = htmlEl('span', 'rh-hero-sub');
    var resetBtn = htmlEl('button', 'rh-reset-pill', t('today'));
    resetBtn.type = 'button';
    resetBtn.hidden = true;
    heroSubRow.appendChild(heroSub);
    heroSubRow.appendChild(resetBtn);

    hero.appendChild(heroRow);
    hero.appendChild(heroSubRow);
    plate.appendChild(hero);

    var CX = 140, CY = 140, R_ORBIT = 95, R_CARD = 122, R_WELL = 51, R_MOON = 48;
    var clipId = uid('rh-moon-clip');
    var blurId = uid('rh-moon-term-blur');
    var limbId = uid('rh-moon-limb-grad');

    var svgWrap = htmlEl('div', 'rh-svg-wrap');
    var svg = svgEl('svg', {
      viewBox: '0 0 280 280',
      'class': 'rh-wheel rh-wheel--interactive',
      role: 'slider',
      'aria-label': t('moonSliderAria'),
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
    filt.appendChild(svgEl('feGaussianBlur', { stdDeviation: '2.3' }));
    defs.appendChild(filt);

    var limbGrad = svgEl('radialGradient', { id: limbId, cx: '50%', cy: '50%', r: '50%' });
    limbGrad.appendChild(svgEl('stop', { offset: '70%', 'stop-color': '#000000', 'stop-opacity': '0' }));
    limbGrad.appendChild(svgEl('stop', { offset: '92%', 'stop-color': '#000000', 'stop-opacity': '0.24' }));
    limbGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#000000', 'stop-opacity': '0.52' }));
    defs.appendChild(limbGrad);
    svg.appendChild(defs);

    /* Ultra-clean orbit: hairline circle + highlighted 7-day Current Week arc */
    svg.appendChild(svgEl('circle', { cx: CX, cy: CY, r: R_ORBIT, 'class': 'rh-moon-orbit' }));
    svg.appendChild(svgEl('path', {
      d: arcPath(CX, CY, R_ORBIT, weekStartDeg, weekArcEnd),
      'class': 'rh-moon-week-arc'
    }));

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
      { kind: 'new',   deg: 0,   phase: 0.0,  label: i18n.newMoonName() },
      { kind: 'first', deg: 90,  phase: 0.25, label: t('firstQuarter') },
      { kind: 'full',  deg: 180, phase: 0.50, label: i18n.fullMoonName() },
      { kind: 'last',  deg: 270, phase: 0.75, label: t('lastQuarter') }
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
        function activateCardinal(ev) {
          ev.stopPropagation();
          tickHaptic();
          previewState = true;
          driver.glideTo(card.deg, 320);
        }
        hit.addEventListener('click', activateCardinal);
        hit.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            activateCardinal(ev);
          }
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
    var knobRing = svgEl('circle', { cx: CX, cy: CY - R_ORBIT, r: '7.0', 'class': 'rh-knob-ring' });
    var knobCore = svgEl('circle', { cx: CX, cy: CY - R_ORBIT, r: '3.1', 'class': 'rh-knob-core rh-knob-core--moon' });
    knobGroup.appendChild(knobHalo);
    knobGroup.appendChild(knobRing);
    knobGroup.appendChild(knobCore);
    svg.appendChild(knobGroup);

    svgWrap.appendChild(svg);
    plate.appendChild(svgWrap);

    /* Single calm week-relation pill footer */
    var weekFoot = htmlEl('div', 'rh-week-foot');
    var weekDot = htmlEl('span', 'rh-week-dot');
    var weekTxt = htmlEl('span', 'rh-week-txt');
    weekFoot.appendChild(weekDot);
    weekFoot.appendChild(weekTxt);
    plate.appendChild(weekFoot);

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

      var deltaPhase = p - livePhase;
      if (deltaPhase > 0.5) deltaPhase -= 1;
      if (deltaPhase < -0.5) deltaPhase += 1;
      var targetMs = previewState ? (anchorMs + deltaPhase * SYNODIC * DAY_MS) : anchorMs;
      var targetUtc = msToUtcMidnight(targetMs);
      var wkArr = dates && dates.weekOf ? dates.weekOf(targetUtc, prefs.mode, prefs.start) : liveWkArr;
      var inThisWeek = targetUtc >= wStartMs && targetUtc < wEndMs;

      var illumPct = (!previewState && liveInfo)
        ? liveInfo.illum
        : Math.round(0.5 * (1 - Math.cos(p * TWO_PI)) * 100);
      var tInfo = (!previewState && liveInfo)
        ? { label: liveInfo.label, tithi: liveInfo.tithi }
        : phaseToTithiLabel(p);

      /* Clean 2-line top anchor: Phase/Tithi + % lit only */
      heroTitle.textContent = tInfo.label;
      heroSub.textContent = t('litPct', { n: illumPct });
      resetBtn.hidden = !previewState;
      todayAnchor.style.opacity = previewState ? '0.85' : '0';
      svg.setAttribute('aria-valuenow', String(Math.round(p * 100)));

      /* Single calm week-relation footer */
      if (previewState) {
        if (inThisWeek) {
          weekTxt.textContent = t('thisWeekDot', { date: msToShortDate(targetMs) });
        } else {
          weekTxt.textContent = t('weekWord') + ' ' + num(wkArr[1]) + ' · ' + msToShortDate(targetMs);
        }
      } else if (weekMilestone) {
        weekTxt.textContent = t('inThisWeek', { event: weekMilestone.eventName, date: weekMilestone.dateStr });
      } else {
        var distFull = ((0.5 - p + 1) % 1) * SYNODIC;
        var distNew = ((1.0 - p) % 1) * SYNODIC;
        var nextStr;
        if (Math.abs(p - 0.5) < 0.035) {
          nextStr = t('daysArrow', { d: Math.round(distNew), next: i18n.newMoonName() });
        } else if (p < 0.035 || p > 0.965) {
          nextStr = t('daysArrow', { d: Math.round(distFull), next: i18n.fullMoonName() });
        } else if (distFull < distNew) {
          nextStr = t('daysArrow', { d: Math.max(1, Math.round(distFull)), next: i18n.fullMoonName() });
        } else {
          nextStr = t('daysArrow', { d: Math.max(1, Math.round(distNew)), next: i18n.newMoonName() });
        }
        weekTxt.textContent = t('weekWord') + ' ' + num(liveWkArr[1]) + ' · ' + nextStr;
      }
    }

    var driver = createAngleDriver(liveDeg, renderMoonAt);
    plate._stopDriver = driver.stop;

    resetBtn.addEventListener('click', function () {
      tickHaptic();
      previewState = false;
      driver.glideTo(liveDeg, 320);
    });

    var dragging = false;
    var activePointerId = null;

    svg.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      var hit = clientToAngleDeg(svg, e.clientX, e.clientY);
      if (hit.dist < 44 || hit.dist > 142) return;
      dragging = true;
      activePointerId = e.pointerId;
      previewState = true;
      plate.classList.add('is-scrubbing');
      try { svg.setPointerCapture(e.pointerId); } catch (_) {}
      driver.glideTo(hit.deg, 100);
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
        driver.glideTo(liveDeg, 300);
      }
    });

    renderMoonAt(liveDeg);
    return plate;
  }

  /* ═════════════════════════════════════════════════════════════════════════
     IN-PAGE SLIDE VIEW LIFECYCLE (Inside #p1 or Week Sheet — Zero Full Blur!)
     ═════════════════════════════════════════════════════════════════════════ */
  function onKeyDown(e) {
    if (!activeDrawer) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeActive();
    }
  }

  function syncTileStates(grid, openKind) {
    if (!grid) return;
    var tiles = grid.querySelectorAll('.rt-tile[data-rt]');
    for (var i = 0; i < tiles.length; i++) {
      var k = tiles[i].getAttribute('data-rt');
      var on = !!openKind && k === openKind;
      tiles[i].classList.toggle('is-active', on);
      tiles[i].setAttribute('aria-expanded', String(on));
    }
  }

  function closeActive(immediate) {
    if (!activeDrawer) return false;
    var drawer = activeDrawer;
    var grid = activeGrid;
    activeDrawer = null;
    activeGrid = null;
    activeKind = null;
    if (drawer._stopDriver) {
      try { drawer._stopDriver(); } catch (_) {}
    }
    document.removeEventListener('keydown', onKeyDown, true);
    syncTileStates(grid, null);
    if (immediate || prefersReducedMotion()) {
      if (drawer.parentNode) drawer.parentNode.removeChild(drawer);
      prevFocus = null;
      return true;
    }
    drawer.classList.remove('is-open');
    drawer.classList.add('is-closing');
    setTimeout(function () {
      if (drawer.parentNode) drawer.parentNode.removeChild(drawer);
      prevFocus = null;
    }, 230);
    return true;
  }

  function openLens(kind, opts, triggerEl) {
    var i18n = WC.i18n;
    var t = i18n.t;
    opts = opts || {};

    var grid = (triggerEl && triggerEl.closest && triggerEl.closest('.wk-rhythm-grid')) ||
      document.querySelector('#p1 .wk-rhythm-grid');
    if (!grid || !grid.parentNode) return;

    var curKind = (kind === 'moon' && opts.lunarOn !== false) ? 'moon' : 'season';

    /* If same drawer & same kind is already open, collapse smoothly (toggle behavior) */
    if (activeDrawer && activeGrid === grid && activeKind === curKind && document.contains(activeDrawer)) {
      closeActive(false);
      return;
    }

    /* If same drawer is already open on the other kind, cross-fade in place without collapsing! */
    if (activeDrawer && activeGrid === grid && document.contains(activeDrawer)) {
      var bodyEl = activeDrawer.querySelector('.rh-drawer-body');
      activeKind = curKind;
      syncTileStates(grid, curKind);
      activeDrawer.setAttribute('aria-label', curKind === 'season' ? t('seasonWheelAria') : t('moonWheelAria'));
      if (activeDrawer._stopDriver) {
        try { activeDrawer._stopDriver(); } catch (_) {}
      }
      var mySeq = ++swapSeq;
      var swapCard = function () {
        if (mySeq !== swapSeq || !activeDrawer || !bodyEl) return;
        while (bodyEl.firstChild) bodyEl.removeChild(bodyEl.firstChild);
        var nextCard = (curKind === 'season') ? buildSeasonCard(opts) : buildMoonCard(opts);
        activeDrawer._stopDriver = nextCard._stopDriver;
        bodyEl.appendChild(nextCard);
        bodyEl.classList.remove('is-swapping');
      };
      if (prefersReducedMotion() || !bodyEl) {
        swapCard();
      } else {
        bodyEl.classList.add('is-swapping');
        setTimeout(swapCard, 110);
      }
      return;
    }

    if (activeDrawer) closeActive(true);
    prevFocus = triggerEl || document.activeElement;

    var drawer = htmlEl('div', 'rh-drawer');
    drawer.setAttribute('role', 'region');
    drawer.setAttribute('aria-label', curKind === 'season' ? t('seasonWheelAria') : t('moonWheelAria'));

    var clip = htmlEl('div', 'rh-drawer-clip');
    var cardShell = htmlEl('div', 'rh-drawer-card');

    var closeBtn = htmlEl('button', 'rh-drawer-close');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', t('close'));
    closeBtn.innerHTML =
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">' +
      '<path d="M18 6L6 18M6 6l12 12"/></svg>';
    closeBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      tickHaptic();
      closeActive(false);
    });

    var body = htmlEl('div', 'rh-drawer-body');
    var card = (curKind === 'season') ? buildSeasonCard(opts) : buildMoonCard(opts);
    drawer._stopDriver = card._stopDriver;
    body.appendChild(card);

    cardShell.appendChild(closeBtn);
    cardShell.appendChild(body);
    clip.appendChild(cardShell);
    drawer.appendChild(clip);

    /* Mount directly below .wk-rhythm-grid inside .wk-hero (seamless in-place flow) */
    grid.parentNode.insertBefore(drawer, grid.nextSibling);

    activeDrawer = drawer;
    activeGrid = grid;
    activeKind = curKind;
    syncTileStates(grid, curKind);
    document.addEventListener('keydown', onKeyDown, true);

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (activeDrawer === drawer) {
          drawer.classList.add('is-open');
        }
      });
    });
  }

  function enhanceTiles(container) {
    if (!container) return;
    var tiles = container.querySelectorAll('.rt-tile[data-rt]');
    for (var i = 0; i < tiles.length; i++) {
      var tile = tiles[i];
      tile.setAttribute('aria-expanded', 'false');
      var head = tile.querySelector('.rt-head');
      if (head && !head.querySelector('.rt-tap-cue')) {
        var oldBadge = head.querySelector('.rt-badge');
        if (oldBadge) oldBadge.remove();
        var cue = document.createElement('span');
        cue.className = 'rt-tap-cue';
        cue.setAttribute('aria-hidden', 'true');
        cue.innerHTML =
          '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M4.2 6.2L8 10L11.8 6.2"/>' +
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
        tile._rhOpts = opts || {};
        if (tile._rhBound) return;
        tile._rhBound = true;
        tile.addEventListener('click', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          var kind = tile.getAttribute('data-rt');
          if (kind === 'season' || kind === 'moon') {
            tickHaptic();
            openLens(kind, tile._rhOpts || {}, tile);
          }
        });
      })(tiles[i]);
    }
  }

  WC.rhythmDetail = {
    bindTiles: bindTiles,
    openLens: openLens,
    closeActive: closeActive,
    isOpen: function () { return !!activeDrawer; }
  };
})(window);
