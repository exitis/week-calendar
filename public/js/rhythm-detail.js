/*
 Frameless season & moon rhythm lenses (v2):
 - Tap .rt-tile opens frosted blur with floating SVG wheel only
 - Dismiss: backdrop tap, Escape, WC.handleBack()
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};
  var dates = WC.dates;
  var colors = WC.colors;
  var lunar = WC.lunar;

  var activeClose = null;
  var activeLens = null;
  var closeTimer = null;
  var FOCUSABLE_SEL = 'button:not([disabled]), [role="button"]:not([disabled]), [tabindex]:not([tabindex="-1"])';
  var TEMP_SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
  var GAP_DEG = 2;
  var MOON_MARKERS = [
    { id: 'new', label: 'Amavasya', illum: 0, el: 0 },
    { id: 'wax', label: 'First quarter', illum: 50, el: 90 },
    { id: 'full', label: 'Purnima', illum: 100, el: 180 },
    { id: 'wan', label: 'Last quarter', illum: 50, el: 270 }
  ];

  function polar(cx, cy, r, deg) {
    var rad = (deg - 90) * Math.PI / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  }

  function annularSector(cx, cy, ri, ro, a0, a1) {
    if (a1 - a0 < 0.6) return '';
    var p0o = polar(cx, cy, ro, a0);
    var p1o = polar(cx, cy, ro, a1);
    var p1i = polar(cx, cy, ri, a1);
    var p0i = polar(cx, cy, ri, a0);
    var large = (a1 - a0) > 180 ? 1 : 0;
    return (
      'M ' + p0o[0].toFixed(2) + ' ' + p0o[1].toFixed(2) +
      ' A ' + ro + ' ' + ro + ' 0 ' + large + ' 1 ' + p1o[0].toFixed(2) + ' ' + p1o[1].toFixed(2) +
      ' L ' + p1i[0].toFixed(2) + ' ' + p1i[1].toFixed(2) +
      ' A ' + ri + ' ' + ri + ' 0 ' + large + ' 0 ' + p0i[0].toFixed(2) + ' ' + p0i[1].toFixed(2) + ' Z'
    );
  }

  function yearMsForDoy(year, doy) {
    return Date.UTC(year, 0, 1) + doy * dates.DAY_MS;
  }

  function weekNumForDoy(year, doy, mode, weekStart) {
    var ms = yearMsForDoy(year, doy);
    var w1 = dates.weekOneStart(year, mode, weekStart);
    var tw = dates.weeksInYear(year, mode, weekStart);
    var wn = Math.floor((ms - w1) / dates.WEEK_MS) + 1;
    return Math.max(1, Math.min(tw, wn));
  }

  function buildSeasonCatalog(opts) {
    var year = opts.year || new Date(opts.anchorMs).getUTCFullYear();
    var days = dates.daysInYear(year);
    var mode = opts.mode || 'jan1';
    var start = opts.start != null ? opts.start : 0;
    var list = [];
    var i;

    if (dates.isIndiaModel(opts.hemi)) {
      var ritus = dates.RITUS;
      for (i = 0; i < ritus.length; i++) {
        var endDoy = i < ritus.length - 1 ? ritus[i + 1].startDoy - 1 : days - 1;
        list.push({
          name: ritus[i].name,
          a0: (ritus[i].startDoy / days) * 360,
          a1: ((i < ritus.length - 1 ? ritus[i + 1].startDoy : days) / days) * 360,
          startDoy: ritus[i].startDoy,
          endDoy: endDoy,
          weekCue: weekCueForName(ritus[i].name, ritus[i].startDoy, endDoy, opts, mode, start, year)
        });
      }
    } else {
      for (i = 0; i < 4; i++) {
        var ta0 = i * 90;
        var ta1 = (i + 1) * 90;
        var sd = Math.floor((i / 4) * days);
        var ed = Math.floor(((i + 1) / 4) * days) - 1;
        list.push({
          name: TEMP_SEASONS[i],
          a0: ta0 + GAP_DEG * 0.5,
          a1: ta1 - GAP_DEG * 0.5,
          startDoy: sd,
          endDoy: ed,
          weekCue: weekCueForName(TEMP_SEASONS[i], sd, ed, opts, mode, start, year)
        });
      }
    }
    return list;
  }

  function weekCueForName(name, startDoy, endDoy, opts, mode, start, year) {
    if (name === opts.seasonName) {
      return 'W' + opts.weekNum + ' \u00b7 ' + opts.totalWeeks;
    }
    var w0 = weekNumForDoy(year, startDoy, mode, start);
    var w1 = weekNumForDoy(year, endDoy, mode, start);
    return 'W' + w0 + '\u2013' + w1;
  }

  function weekTickSvg(cx, cy, ro, totalWeeks, currentWeek) {
    var lines = '';
    var tw = totalWeeks > 0 ? totalWeeks : 52;
    var cur = currentWeek > 0 ? currentWeek : 1;
    var tickIn = ro + 4;
    var tickOut = ro + 12;
    var tickOutOn = ro + 18;
    var w;
    for (w = 1; w <= tw; w++) {
      var ang = ((w - 0.5) / tw) * 360;
      var on = w === cur;
      var p0 = polar(cx, cy, tickIn, ang);
      var p1 = polar(cx, cy, on ? tickOutOn : tickOut, ang);
      lines +=
        '<line x1="' + p0[0].toFixed(2) + '" y1="' + p0[1].toFixed(2) + '" ' +
        'x2="' + p1[0].toFixed(2) + '" y2="' + p1[1].toFixed(2) + '" ' +
        'class="rh-week-tick' + (on ? ' on' : '') + '"/>';
    }
    return lines;
  }

  function seasonWheelHtml(opts, activeIdx) {
    var year = opts.year || new Date(opts.anchorMs).getUTCFullYear();
    var catalog = buildSeasonCatalog(opts);
    if (activeIdx < 0 || activeIdx >= catalog.length) {
      activeIdx = catalog.findIndex(function (c) { return c.name === opts.seasonName; });
      if (activeIdx < 0) activeIdx = 0;
    }
    var cx = 100;
    var cy = 100;
    var ri = 46;
    var ro = 72;
    var paths = '';
    var i;
    var active = catalog[activeIdx];

    for (i = 0; i < catalog.length; i++) {
      var c = catalog[i];
      var on = i === activeIdx;
      var riu = ri;
      var rou = on ? ro + 11 : ro - 2;
      var midDoy = Math.floor((c.startDoy + c.endDoy) / 2);
      var col = colors.weekColor(yearMsForDoy(year, midDoy) + 3 * dates.DAY_MS, opts.isDark, opts.hemi).solid;
      paths +=
        '<path role="button" tabindex="0" class="rh-sector' + (on ? ' is-active' : '') + '" ' +
        'data-season-idx="' + i + '" aria-label="' + opts.escapeHtml(c.name) + '" ' +
        'd="' + annularSector(cx, cy, riu, rou, c.a0 + GAP_DEG * 0.5, c.a1 - GAP_DEG * 0.5) + '" fill="' + col + '"/>';
    }

    return (
      '<svg class="rh-wheel rh-wheel--season" viewBox="0 0 200 200" role="img" aria-label="Season wheel">' +
        '<g class="rh-wheel-ring">' + paths + '</g>' +
        '<g class="rh-week-ticks">' + weekTickSvg(cx, cy, ro, opts.totalWeeks, opts.weekNum) + '</g>' +
        '<circle class="rh-wheel-readout" cx="' + cx + '" cy="' + cy + '" r="40"/>' +
        '<text x="' + cx + '" y="' + (cy - 2) + '" text-anchor="middle" class="rh-wheel-title" id="rh-season-title">' + opts.escapeHtml(active.name) + '</text>' +
        '<text x="' + cx + '" y="' + (cy + 14) + '" text-anchor="middle" class="rh-wheel-sub" id="rh-season-sub">' + active.weekCue + '</text>' +
      '</svg>'
    );
  }

  function moonPhaseLitPath(cx, cy, R, illum, waxing) {
    var f = Math.max(0, Math.min(100, illum)) / 100;
    if (f >= 0.999) {
      return 'M ' + (cx - R) + ' ' + cy + ' a ' + R + ' ' + R + ' 0 1 0 ' + (2 * R) + ' 0 a ' + R + ' ' + R + ' 0 1 0 ' + (-2 * R) + ' 0 z';
    }
    if (f <= 0.001) return '';
    if (Math.abs(f - 0.5) < 0.025) {
      if (waxing) {
        return 'M ' + cx + ' ' + (cy - R) + ' A ' + R + ' ' + R + ' 0 0 1 ' + (cx + R) + ' ' + cy +
          ' A ' + R + ' ' + R + ' 0 0 1 ' + cx + ' ' + (cy + R) + ' L ' + cx + ' ' + (cy - R) + ' Z';
      }
      return 'M ' + cx + ' ' + (cy - R) + ' A ' + R + ' ' + R + ' 0 0 0 ' + (cx - R) + ' ' + cy +
        ' A ' + R + ' ' + R + ' 0 0 0 ' + cx + ' ' + (cy + R) + ' L ' + cx + ' ' + (cy - R) + ' Z';
    }
    var k = 2 * f - 1;
    var kr = Math.abs(k) * R;
    var top = cy - R;
    var bot = cy + R;
    if (waxing) {
      if (f < 0.5) {
        return 'M ' + cx + ' ' + top + ' A ' + R + ' ' + R + ' 0 0 1 ' + (cx + R) + ' ' + cy +
          ' A ' + R + ' ' + R + ' 0 0 1 ' + cx + ' ' + bot + ' A ' + kr + ' ' + R + ' 0 0 0 ' + cx + ' ' + top + ' Z';
      }
      return 'M ' + cx + ' ' + top + ' A ' + R + ' ' + R + ' 0 0 1 ' + cx + ' ' + bot +
        ' A ' + kr + ' ' + R + ' 0 0 0 ' + cx + ' ' + top + ' Z';
    }
    if (f < 0.5) {
      return 'M ' + cx + ' ' + top + ' A ' + R + ' ' + R + ' 0 0 0 ' + (cx - R) + ' ' + cy +
        ' A ' + R + ' ' + R + ' 0 0 0 ' + cx + ' ' + bot + ' A ' + kr + ' ' + R + ' 0 0 1 ' + cx + ' ' + top + ' Z';
    }
    return 'M ' + cx + ' ' + top + ' A ' + R + ' ' + R + ' 0 0 0 ' + cx + ' ' + bot +
      ' A ' + kr + ' ' + R + ' 0 0 1 ' + cx + ' ' + top + ' Z';
  }

  function waxingFromEl(elDeg, illum) {
    if (illum <= 1 || illum >= 99) return elDeg < 180;
    return elDeg < 180;
  }

  function moonGlyphSvg(cx, cy, r, illum, elDeg, litGradId) {
    var waxing = waxingFromEl(elDeg, illum);
    var hollow = illum <= 1;
    var full = illum >= 99;
    var lit = moonPhaseLitPath(cx, cy, r, illum, waxing);
    var html = '<g class="rh-moon-glyph">';
    if (hollow) {
      html += '<circle class="rh-moon-hollow" cx="' + cx + '" cy="' + cy + '" r="' + r + '"/>';
    } else {
      html += '<circle class="rh-moon-shadow" cx="' + cx + '" cy="' + cy + '" r="' + r + '"/>';
      if (full) {
        html += '<circle class="rh-moon-lit-surf rh-moon-lit-surf--full" cx="' + cx + '" cy="' + cy + '" r="' + r + '"' +
          (litGradId ? ' fill="url(#' + litGradId + ')"' : '') + '/>';
      } else if (lit) {
        html += '<path class="rh-moon-lit-surf" d="' + lit + '"' +
          (litGradId ? ' fill="url(#' + litGradId + ')"' : '') + '/>';
      }
    }
    html += '<circle class="rh-moon-rim" cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none"/>';
    html += '</g>';
    return html;
  }

  function moonDefs(uid) {
    return (
      '<defs>' +
        '<radialGradient id="rh-mg-' + uid + '" cx="32%" cy="28%" r="68%">' +
          '<stop offset="0%" class="rh-moon-grad-hi"/>' +
          '<stop offset="55%" class="rh-moon-grad-mid"/>' +
          '<stop offset="100%" class="rh-moon-grad-lo"/>' +
        '</radialGradient>' +
        '<filter id="rh-mglow-' + uid + '" x="-30%" y="-30%" width="160%" height="160%">' +
          '<feGaussianBlur in="SourceGraphic" stdDeviation="1.1" result="blur"/>' +
          '<feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>' +
        '</filter>' +
      '</defs>'
    );
  }

  function moonWheelHtml(opts, preview) {
    var illum = preview ? preview.illum : (opts.moonIllum != null ? opts.moonIllum : 0);
    var el = preview ? preview.el : (opts.moonEl != null ? opts.moonEl : lunar.elongationAt(opts.anchorMs));
    var label = preview ? preview.label : (opts.moonPrimary || 'Moon');
    var cx = 100;
    var cy = 100;
    var ringR = 78;
    var discR = 32;
    var uid = String(Math.random()).slice(2, 9);
    var gradId = 'rh-mg-' + uid;
    var markers = '';
    var t;
    for (t = 0; t < 30; t++) {
      var tang = (t / 30) * 360;
      var p0 = polar(cx, cy, ringR - 1, tang);
      var p1 = polar(cx, cy, ringR - 6, tang);
      markers += '<line x1="' + p0[0].toFixed(1) + '" y1="' + p0[1].toFixed(1) + '" x2="' + p1[0].toFixed(1) + '" y2="' + p1[1].toFixed(1) + '" class="rh-moon-day-tick"/>';
    }
    var t0 = polar(cx, cy, ringR - 4, el);
    var t1 = polar(cx, cy, ringR + 12, el);
    var nowPos = polar(cx, cy, ringR + 18, el);
    var nowMark =
      '<line x1="' + t0[0].toFixed(1) + '" y1="' + t0[1].toFixed(1) + '" x2="' + t1[0].toFixed(1) + '" y2="' + t1[1].toFixed(1) + '" class="rh-moon-now-tick"/>' +
      '<g class="rh-moon-now">' + moonGlyphSvg(nowPos[0], nowPos[1], 9, illum, el, null) + '</g>';
    var hits = '';
    var m;
    for (m = 0; m < MOON_MARKERS.length; m++) {
      var mk = MOON_MARKERS[m];
      var waxFlag = mk.illum >= 99 ? true : mk.el < 180;
      var pos = polar(cx, cy, ringR + 1, mk.el);
      hits +=
        '<g role="button" tabindex="0" class="rh-moon-phase-hit" data-moon-phase="' + m + '" aria-label="' + opts.escapeHtml(mk.label) + '">' +
          moonGlyphSvg(pos[0], pos[1], 8, mk.illum, waxFlag, null) +
        '</g>';
    }

    return (
      '<svg class="rh-wheel rh-wheel--moon" viewBox="0 0 200 200" role="img" aria-label="Lunar phase wheel">' +
        moonDefs(uid) +
        '<circle class="rh-moon-orbit" cx="' + cx + '" cy="' + cy + '" r="' + ringR + '" fill="none"/>' +
        '<g class="rh-moon-ticks">' + markers + '</g>' +
        nowMark +
        hits +
        '<circle class="rh-wheel-readout" cx="' + cx + '" cy="' + cy + '" r="46"/>' +
        '<g filter="url(#rh-mglow-' + uid + ')">' + moonGlyphSvg(cx, cy, discR, illum, el, gradId) + '</g>' +
        '<text x="' + cx + '" y="' + (cy + discR + 17) + '" text-anchor="middle" class="rh-wheel-title" id="rh-moon-label">' + opts.escapeHtml(label) + '</text>' +
        '<text x="' + cx + '" y="' + (cy + discR + 31) + '" text-anchor="middle" class="rh-wheel-sub" id="rh-moon-pct">' + Math.round(illum) + '% lit</text>' +
      '</svg>'
    );
  }

  function lensFloatHtml(kind, opts) {
    if (kind === 'season') return seasonWheelHtml(opts, -1);
    return moonWheelHtml(opts, null);
  }

  function lensAriaLabel(kind, opts) {
    return kind === 'season'
      ? 'Season wheel, ' + opts.seasonName
      : 'Moon phase, ' + (opts.moonPrimary || 'lunar');
  }

  function closeActive() {
    if (typeof activeClose === 'function') {
      activeClose();
      return true;
    }
    return false;
  }

  function openLens(kind, opts, trigger) {
    if (kind === 'moon' && !opts.lunarOn) return;

    if (activeLens && activeLens.classList.contains('is-closing')) {
      clearTimeout(closeTimer);
      closeTimer = null;
      activeLens._rhTrigger = trigger;
      activeLens.classList.remove('is-closing');
      var fEl = activeLens.querySelector('.rh-lens-float');
      fEl.setAttribute('aria-label', lensAriaLabel(kind, opts));
      fEl.innerHTML = lensFloatHtml(kind, opts);
      if (kind === 'season') bindSeasonInteractions(fEl, opts);
      else bindMoonInteractions(fEl, opts);
      activeClose = activeLens._rhBeginClose;
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { activeLens.classList.add('is-open'); });
      });
      return;
    }
    if (activeLens && activeLens.classList.contains('is-open')) return;

    var lens = document.createElement('div');
    lens.className = 'rh-lens';
    lens.innerHTML =
      '<div class="rh-lens-bg" aria-hidden="true"></div>' +
      '<button type="button" class="rh-lens-dismiss" aria-label="Dismiss rhythm detail"></button>' +
      '<div class="rh-lens-float" role="dialog" aria-modal="true" tabindex="-1"></div>';

    var floatEl = lens.querySelector('.rh-lens-float');
    floatEl.setAttribute('aria-label', lensAriaLabel(kind, opts));
    floatEl.innerHTML = lensFloatHtml(kind, opts);
    if (kind === 'season') bindSeasonInteractions(floatEl, opts);
    else bindMoonInteractions(floatEl, opts);

    var prev = document.activeElement;
    lens._rhTrigger = trigger;
    lens._rhPrevFocus = prev;
    var removing = false;

    function trapTab(e) {
      if (!floatEl.contains(document.activeElement) && document.activeElement !== floatEl) return;
      var list = floatEl.querySelectorAll(FOCUSABLE_SEL);
      if (!list.length) {
        e.preventDefault();
        floatEl.focus();
        return;
      }
      var first = list[0];
      var last = list[list.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === floatEl)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    function finalizeRemove() {
      if (removing) return;
      removing = true;
      clearTimeout(closeTimer);
      closeTimer = null;
      activeClose = null;
      activeLens = null;
      document.removeEventListener('keydown', onKey, true);
      document.documentElement.classList.remove('rh-lens-open');
      var trig = lens._rhTrigger;
      var prior = lens._rhPrevFocus;
      lens.remove();
      if (trig && trig.focus) trig.focus({ preventScroll: true });
      else if (prior && prior.focus) prior.focus({ preventScroll: true });
    }

    function beginClose() {
      if (removing || lens.classList.contains('is-closing')) return;
      lens.classList.remove('is-open');
      lens.classList.add('is-closing');
      activeClose = null;
      clearTimeout(closeTimer);
      closeTimer = setTimeout(finalizeRemove, 220);
    }

    function onKey(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        beginClose();
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (e.key === 'Tab') trapTab(e);
    }

    function onFloatTransitionEnd(e) {
      if (!lens.classList.contains('is-closing')) return;
      if (e.target !== floatEl) return;
      if (e.propertyName !== 'opacity' && e.propertyName !== 'transform') return;
      finalizeRemove();
    }

    lens.querySelector('.rh-lens-dismiss').addEventListener('click', beginClose);
    floatEl.addEventListener('click', function (e) { e.stopPropagation(); });
    lens.addEventListener('click', function (e) {
      if (e.target === lens || e.target.classList.contains('rh-lens-dismiss')) beginClose();
    });
    floatEl.addEventListener('transitionend', onFloatTransitionEnd);

    lens._rhBeginClose = beginClose;
    activeLens = lens;
    activeClose = beginClose;
    document.documentElement.classList.add('rh-lens-open');
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(lens);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { lens.classList.add('is-open'); });
    });
    floatEl.focus({ preventScroll: true });
  }

  function bindSeasonInteractions(floatEl, opts) {
    var catalog = buildSeasonCatalog(opts);
    var activeIdx = catalog.findIndex(function (c) { return c.name === opts.seasonName; });
    if (activeIdx < 0) activeIdx = 0;

    function paint(idx) {
      activeIdx = idx;
      floatEl.innerHTML = seasonWheelHtml(opts, activeIdx);
      attach();
    }

    function attach() {
      floatEl.querySelectorAll('[data-season-idx]').forEach(function (node) {
        node.addEventListener('click', function (e) {
          e.stopPropagation();
          paint(+node.dataset.seasonIdx);
        });
        node.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            paint(+node.dataset.seasonIdx);
          }
        });
      });
    }
    attach();
  }

  function bindMoonInteractions(floatEl, opts) {
    function render(preview) {
      floatEl.innerHTML = moonWheelHtml(opts, preview);
      attach();
    }

    function attach() {
      floatEl.querySelectorAll('[data-moon-phase]').forEach(function (node) {
        node.addEventListener('click', function (e) {
          e.stopPropagation();
          var mk = MOON_MARKERS[+node.dataset.moonPhase];
          if (mk) render({ illum: mk.illum, el: mk.el, label: mk.label });
        });
        node.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            var mk = MOON_MARKERS[+node.dataset.moonPhase];
            if (mk) render({ illum: mk.illum, el: mk.el, label: mk.label });
          }
        });
      });
    }
    attach();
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