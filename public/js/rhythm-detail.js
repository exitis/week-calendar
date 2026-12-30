/*
 Frameless season & moon rhythm lenses (v3):
 - Circular dial plate + frosted backdrop; floating SVG instrument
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
    { id: 'new', label: 'Amavasya', p: 0, el: 0 },
    { id: 'wax', label: 'First quarter', p: 0.25, el: 90 },
    { id: 'full', label: 'Purnima', p: 0.5, el: 180 },
    { id: 'wan', label: 'Last quarter', p: 0.75, el: 270 }
  ];

  function wrapDialPlate(svgHtml, kind) {
    return '<div class="rh-dial-plate rh-dial-plate--' + kind + '">' + svgHtml + '</div>';
  }

  function elongToPhase(el) {
    var e = ((el % 360) + 360) % 360;
    return e / 360;
  }

  function moonLitPathD(cx, cy, R, p) {
    p = ((p % 1) + 1) % 1;
    if (p < 0.005 || p > 0.995) return '';
    var waxing = p < 0.5;
    var rx = Math.abs(Math.cos(2 * Math.PI * p)) * R;
    if (rx < R * 0.04) {
      if (waxing) {
        return (
          'M ' + cx + ' ' + (cy - R) + ' A ' + R + ' ' + R + ' 0 0 1 ' + cx + ' ' + (cy + R) +
          ' L ' + cx + ' ' + (cy + R) + ' L ' + cx + ' ' + (cy - R) + ' Z'
        );
      }
      return (
        'M ' + cx + ' ' + (cy - R) + ' A ' + R + ' ' + R + ' 0 0 0 ' + cx + ' ' + (cy + R) +
        ' L ' + cx + ' ' + (cy + R) + ' L ' + cx + ' ' + (cy - R) + ' Z'
      );
    }
    var gibbous = p > 0.25 && p < 0.75;
    var limbSweep = waxing ? 1 : 0;
    var termSweep = waxing ? (gibbous ? 1 : 0) : (gibbous ? 0 : 1);
    return (
      'M ' + cx + ' ' + (cy - R) +
      ' A ' + R + ' ' + R + ' 0 0 ' + limbSweep + ' ' + cx + ' ' + (cy + R) +
      ' A ' + rx.toFixed(3) + ' ' + R + ' 0 0 ' + termSweep + ' ' + cx + ' ' + (cy - R) + ' Z'
    );
  }

  function nearestPhaseMarkerIdx(el) {
    var e = ((el % 360) + 360) % 360;
    var best = 0;
    var bestD = 999;
    var m;
    for (m = 0; m < MOON_MARKERS.length; m++) {
      var d = Math.abs(e - MOON_MARKERS[m].el);
      if (d > 180) d = 360 - d;
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    return best;
  }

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
    var tickIn = ro + 2;
    var tickOut = ro + 10;
    var tickOutOn = ro + 16;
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
    var ri = 36;
    var ro = 54;
    var tickRo = ro + 4;
    var paths = '';
    var i;
    var active = catalog[activeIdx];

    for (i = 0; i < catalog.length; i++) {
      var c = catalog[i];
      var on = i === activeIdx;
      var riu = on ? ri - 3 : ri;
      var rou = on ? ro : ro - 4;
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
        '<g class="rh-week-ticks">' + weekTickSvg(cx, cy, tickRo, opts.totalWeeks, opts.weekNum) + '</g>' +
        '<circle class="rh-wheel-readout" cx="' + cx + '" cy="' + cy + '" r="34"/>' +
        '<text x="' + cx + '" y="' + (cy - 2) + '" text-anchor="middle" class="rh-wheel-title" id="rh-season-title">' + opts.escapeHtml(active.name) + '</text>' +
        '<text x="' + cx + '" y="' + (cy + 14) + '" text-anchor="middle" class="rh-wheel-sub" id="rh-season-sub">' + active.weekCue + '</text>' +
      '</svg>'
    );
  }

  function moonDefs(uid) {
    return (
      '<defs>' +
        '<radialGradient id="rh-mwell-' + uid + '" cx="38%" cy="32%" r="68%">' +
          '<stop offset="0%" stop-color="#161A22"/>' +
          '<stop offset="100%" stop-color="#0B0D12"/>' +
        '</radialGradient>' +
        '<radialGradient id="rh-mlit-' + uid + '" cx="34%" cy="28%" r="72%">' +
          '<stop offset="0%" stop-color="#F4F1E6"/>' +
          '<stop offset="58%" stop-color="#E8E4D8"/>' +
          '<stop offset="100%" stop-color="#CFCBBE"/>' +
        '</radialGradient>' +
        '<radialGradient id="rh-mlit-orbit-' + uid + '" cx="36%" cy="30%" r="78%">' +
          '<stop offset="0%" stop-color="#F4F1E6"/>' +
          '<stop offset="50%" stop-color="#E8E4D8"/>' +
          '<stop offset="100%" stop-color="#CFCBBE"/>' +
        '</radialGradient>' +
        '<filter id="rh-crater-' + uid + '" x="-30%" y="-30%" width="160%" height="160%">' +
          '<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="9" result="noise"/>' +
          '<feColorMatrix in="noise" type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.32  0 0 0 0 0.30  0 0 0 0.08 0" result="tex"/>' +
          '<feBlend in="SourceGraphic" in2="tex" mode="multiply"/>' +
        '</filter>' +
      '</defs>'
    );
  }

  function moonDiscSvg(cx, cy, R, p, uid, clipKey, flags) {
    flags = flags || {};
    var clipId = 'rh-mc-' + uid + '-' + clipKey;
    var wellId = 'rh-mwell-' + uid;
    var litId = 'rh-mlit-' + uid;
    var orbitLitId = 'rh-mlit-orbit-' + uid;
    var crater = flags.center ? ' filter="url(#rh-crater-' + uid + ')"' : '';
    p = ((p % 1) + 1) % 1;
    var isFull = p > 0.992 || Math.abs(p - 0.5) < 0.02;
    var discClass = 'rh-moon-disc';
    if (flags.orbitMarker && isFull) discClass += ' rh-moon-disc--orbit-full';
    var html =
      '<g class="' + discClass + '">' +
        '<defs><clipPath id="' + clipId + '"><circle cx="' + cx + '" cy="' + cy + '" r="' + R + '"/></clipPath></defs>' +
        '<g clip-path="url(#' + clipId + ')">';
    if (isFull && flags.orbitMarker) {
      html += '<circle class="rh-moon-lit rh-moon-orbit-full-face" cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="url(#' + orbitLitId + ')"/>';
    } else {
      html += '<circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="url(#' + wellId + ')"/>';
    if (p < 0.008) {
      html += '<circle class="rh-moon-dark-face" cx="' + cx + '" cy="' + cy + '" r="' + R + '"/>';
    } else if (isFull) {
      html += '<circle class="rh-moon-lit" cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="url(#' + litId + ')"' + crater + '/>';
    } else {
      html += '<circle class="rh-moon-dark-face" cx="' + cx + '" cy="' + cy + '" r="' + R + '"/>' +
              '<path class="rh-moon-lit" d="' + moonLitPathD(cx, cy, R, p) + '" fill="url(#' + litId + ')"' + crater + '/>';
    }
    }
    html += '</g>';
    if (p < 0.008) {
      html += '<circle class="rh-moon-new-rim" cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="none"/>';
    } else if (isFull && !flags.center) {
      html += '<circle class="rh-moon-full-glow" cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="none"/>';
    }
    if (!(isFull && flags.orbitMarker)) {
      html += '<circle class="rh-moon-limb-rim" cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="none"/>';
    }
    if (flags.current) {
      html += '<circle class="rh-moon-current-ring" cx="' + cx + '" cy="' + cy + '" r="' + (R + 2.4) + '" fill="none"/>';
    }
    html += '</g>';
    return html;
  }

  function moonWheelHtml(opts, preview) {
    var illum = preview ? preview.illum : (opts.moonIllum != null ? opts.moonIllum : 0);
    var el = preview ? preview.el : (opts.moonEl != null ? opts.moonEl : lunar.elongationAt(opts.anchorMs));
    var label = preview ? preview.label : (opts.moonPrimary || 'Moon');
    var cx = 100;
    var cy = 84;
    var discR = 17;
    var ringR = 42;
    var tickLen = 6;
    var markerR = 10;
    var markerGap = 8;
    var markerOrbitR = ringR + markerR + markerGap;
    var phaseP = preview && preview.p != null ? preview.p : elongToPhase(el);
    var activeMk = nearestPhaseMarkerIdx(el);
    var uid = String(Math.random()).slice(2, 9);
    var rimPad = 2.1;
    var readoutClear = 8;
    var titleBand = 11;
    var subBand = 10;
    var markerOuterY = cy + markerOrbitR + markerR + rimPad;
    var labelTop = markerOuterY + readoutClear;
    var pctTop = labelTop + titleBand + 4;
    var viewH = Math.ceil(pctTop + subBand + 10);

    var markers = '';
    var t;
    for (t = 0; t < 30; t++) {
      var tang = (t / 30) * 360;
      var major = t % 5 === 0;
      var p0 = polar(cx, cy, ringR, tang);
      var p1 = polar(cx, cy, ringR - (major ? tickLen + 2 : tickLen), tang);
      markers += '<line x1="' + p0[0].toFixed(1) + '" y1="' + p0[1].toFixed(1) + '" x2="' + p1[0].toFixed(1) + '" y2="' + p1[1].toFixed(1) + '" class="rh-moon-day-tick' + (major ? ' maj' : '') + '"/>';
    }
    var todayR = ringR;
    var elN = ((el % 360) + 360) % 360;
    var dm;
    for (dm = 0; dm < MOON_MARKERS.length; dm++) {
      var d = Math.abs(elN - MOON_MARKERS[dm].el);
      if (d > 180) d = 360 - d;
      if (d < 16) {
        todayR = markerOrbitR + markerR + 5;
        break;
      }
    }
    var orbitPos = polar(cx, cy, todayR, el);
    var nowMark =
      '<circle class="rh-moon-orbit-dot" cx="' + orbitPos[0].toFixed(1) + '" cy="' + orbitPos[1].toFixed(1) + '" r="3.1"/>';
    var hits = '';
    var m;
    for (m = 0; m < MOON_MARKERS.length; m++) {
      var mk = MOON_MARKERS[m];
      var pos = polar(cx, cy, markerOrbitR, mk.el);
      var on = m === activeMk;
      hits +=
        '<g role="button" tabindex="0" class="rh-moon-phase-hit' + (mk.id === 'full' ? ' rh-moon-phase-hit--purnima' : '') + (on ? ' is-phase-active' : '') + '" data-moon-phase="' + m + '" aria-label="' + opts.escapeHtml(mk.label) + '">' +
          moonDiscSvg(pos[0], pos[1], markerR, mk.p, uid, 'p' + m, { current: on, orbitMarker: true }) +
        '</g>';
    }

    return (
      '<svg class="rh-wheel rh-wheel--moon" viewBox="0 0 200 ' + viewH + '" role="img" aria-label="Lunar phase wheel">' +
        moonDefs(uid) +
        '<circle class="rh-moon-orbit" cx="' + cx + '" cy="' + cy + '" r="' + ringR + '" fill="none"/>' +
        '<g class="rh-moon-ticks">' + markers + '</g>' +
        nowMark +
        '<g class="rh-moon-phase-markers">' + hits + '</g>' +
        '<g class="rh-moon-center rh-moon-center-glow">' +
          moonDiscSvg(cx, cy, discR, phaseP, uid, 'cen', { center: true }) +
        '</g>' +
        '<g class="rh-moon-readout">' +
          '<text x="' + cx + '" y="' + labelTop + '" dominant-baseline="hanging" text-anchor="middle" class="rh-wheel-title rh-moon-readout-title" id="rh-moon-label">' + opts.escapeHtml(label) + '</text>' +
          '<text x="' + cx + '" y="' + pctTop + '" dominant-baseline="hanging" text-anchor="middle" class="rh-wheel-sub rh-moon-readout-sub" id="rh-moon-pct">' + Math.round(illum) + '% lit</text>' +
        '</g>' +
      '</svg>'
    );
  }

  function lensFloatHtml(kind, opts) {
    var svg = kind === 'season' ? seasonWheelHtml(opts, -1) : moonWheelHtml(opts, null);
    return wrapDialPlate(svg, kind);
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

  function lensKindFromActive(lens) {
    if (!lens) return null;
    if (lens.querySelector('.rh-dial-plate--moon')) return 'moon';
    if (lens.querySelector('.rh-dial-plate--season')) return 'season';
    return null;
  }

  function swapLensContent(kind, opts, trigger) {
    activeLens._rhTrigger = trigger;
    var fEl = activeLens.querySelector('.rh-lens-float');
    fEl.setAttribute('aria-label', lensAriaLabel(kind, opts));
    fEl.innerHTML = lensFloatHtml(kind, opts);
    if (kind === 'season') bindSeasonInteractions(fEl, opts);
    else bindMoonInteractions(fEl, opts);
    activeClose = activeLens._rhBeginClose;
  }

  function openLens(kind, opts, trigger) {
    if (kind === 'moon' && !opts.lunarOn) return;

    if (activeLens && activeLens.classList.contains('is-closing')) {
      clearTimeout(closeTimer);
      closeTimer = null;
      activeLens.classList.remove('is-closing');
      swapLensContent(kind, opts, trigger);
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { activeLens.classList.add('is-open'); });
      });
      return;
    }
    if (activeLens && activeLens.classList.contains('is-open')) {
      if (lensKindFromActive(activeLens) === kind) return;
      swapLensContent(kind, opts, trigger);
      return;
    }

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
      floatEl.innerHTML = wrapDialPlate(seasonWheelHtml(opts, activeIdx), 'season');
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
      floatEl.innerHTML = wrapDialPlate(moonWheelHtml(opts, preview), 'moon');
      attach();
    }

    function attach() {
      floatEl.querySelectorAll('[data-moon-phase]').forEach(function (node) {
        node.addEventListener('click', function (e) {
          e.stopPropagation();
          var mk = MOON_MARKERS[+node.dataset.moonPhase];
          if (mk) render({ illum: Math.round((mk.p <= 0.5 ? mk.p * 2 : (1 - mk.p) * 2) * 100), el: mk.el, label: mk.label, p: mk.p });
        });
        node.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            var mk = MOON_MARKERS[+node.dataset.moonPhase];
            if (mk) render({ illum: Math.round((mk.p <= 0.5 ? mk.p * 2 : (1 - mk.p) * 2) * 100), el: mk.el, label: mk.label, p: mk.p });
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