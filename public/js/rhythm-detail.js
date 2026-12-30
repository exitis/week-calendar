/*
 Season & moon rhythm lens (wave 4):
 - One tap on .rt-tile opens a frosted blur lens over the app (not inline accordion, not bottom sheet)
 - Tap the blurred margin or Back closes; Escape / WC.handleBack() too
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
  var FOCUSABLE_SEL = 'button:not([disabled]), textarea:not([disabled]), [contenteditable="true"], input:not([disabled]), [tabindex]:not([tabindex="-1"])';
  var TEMP_SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
  var GAP_DEG = 2;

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

  function weekTickSvg(cx, cy, ri, ro, totalWeeks, currentWeek) {
    var lines = '';
    var tw = totalWeeks > 0 ? totalWeeks : 52;
    var cur = currentWeek > 0 ? currentWeek : 1;
    var tickIn = ro + 5;
    var tickOut = ro + 14;
    var tickOutOn = ro + 20;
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

  function seasonLensSvg(opts) {
    var year = opts.year || new Date(opts.anchorMs).getUTCFullYear();
    var cx = 100;
    var cy = 100;
    var ri = 48;
    var ro = 74;
    var paths = '';
    var legend = '';
    var isIndia = dates.isIndiaModel(opts.hemi);
    var days = dates.daysInYear(year);
    var i;

    if (isIndia) {
      var ritus = dates.RITUS;
      for (i = 0; i < ritus.length; i++) {
        var a0 = (ritus[i].startDoy / days) * 360;
        var a1 = (i < ritus.length - 1 ? ritus[i + 1].startDoy : days) / days * 360;
        var midDoy = Math.floor((ritus[i].startDoy + (i < ritus.length - 1 ? ritus[i + 1].startDoy : days)) / 2);
        var col = colors.weekColor(yearMsForDoy(year, midDoy) + 3 * dates.DAY_MS, opts.isDark, opts.hemi).solid;
        var on = ritus[i].name === opts.seasonName;
        paths +=
          '<path d="' + annularSector(cx, cy, ri, ro, a0 + GAP_DEG * 0.5, a1 - GAP_DEG * 0.5) + '" fill="' + col + '"' +
          (on ? ' class="rh-sector on"' : ' class="rh-sector"') + '/>';
        legend +=
          '<li class="' + (on ? 'on' : '') + '"><i style="background:' + col + '"></i><span>' + ritus[i].name + '</span></li>';
      }
    } else {
      for (i = 0; i < 4; i++) {
        var ta0 = i * 90 + GAP_DEG * 0.5;
        var ta1 = (i + 1) * 90 - GAP_DEG * 0.5;
        var phase = (i * 0.25 + 0.125) % 1;
        var ms = Date.UTC(year, 0, 1) + Math.floor(phase * days) * dates.DAY_MS;
        var scol = colors.weekColor(ms, opts.isDark, opts.hemi).solid;
        var son = TEMP_SEASONS[i] === opts.seasonName;
        paths +=
          '<path d="' + annularSector(cx, cy, ri, ro, ta0, ta1) + '" fill="' + scol + '"' +
          (son ? ' class="rh-sector on"' : ' class="rh-sector"') + '/>';
        legend +=
          '<li class="' + (son ? 'on' : '') + '"><i style="background:' + scol + '"></i><span>' + TEMP_SEASONS[i] + '</span></li>';
      }
    }

    var tw = opts.totalWeeks > 0 ? opts.totalWeeks : 52;
    var progR = (ri + ro) / 2;
    var progC = 2 * Math.PI * progR;
    var frac = Math.min(1, Math.max(0, (opts.weekNum > 0 ? opts.weekNum : 1) / tw));
    var progLen = Math.max(0.5, frac * progC);
    var dashStyle = ' style="--rh-circ:' + progC.toFixed(2) + ';--rh-prog-len:' + progLen.toFixed(2) + '"';

    return {
      svg:
        '<svg class="rh-ring" viewBox="0 0 200 200" role="img" aria-labelledby="rh-season-title">' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="' + (ro + 22) + '" class="rh-ring-plate"/>' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="' + (ro + 3) + '" class="rh-ring-rim" fill="none"/>' +
          paths +
          '<circle class="rh-season-progress" cx="' + cx + '" cy="' + cy + '" r="' + progR.toFixed(2) + '" fill="none" stroke-width="3.5"' +
            dashStyle + ' stroke-dasharray="' + progLen.toFixed(2) + ' ' + (progC - progLen).toFixed(2) + '" ' +
            'transform="rotate(-90 ' + cx + ' ' + cy + ')"/>' +
          '<g class="rh-week-ticks">' + weekTickSvg(cx, cy, ri, ro, opts.totalWeeks, opts.weekNum) + '</g>' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="' + (ri - 6) + '" class="rh-ring-hole"/>' +
          '<text id="rh-season-title" x="' + cx + '" y="' + (cy - 4) + '" text-anchor="middle" class="rh-ring-title">' + opts.escapeHtml(opts.seasonName) + '</text>' +
          '<text x="' + cx + '" y="' + (cy + 12) + '" text-anchor="middle" class="rh-ring-sub">Week ' + opts.weekNum + ' · ' + opts.totalWeeks + '</text>' +
        '</svg>',
      legend: legend,
      caption: 'Week ' + opts.weekNum + ' of ' + opts.totalWeeks + ' · ' + opts.seasonCaption
    };
  }

  function moonLensSvg(opts) {
    var illum = opts.moonIllum != null ? opts.moonIllum : 0;
    var el = opts.moonEl != null ? opts.moonEl : lunar.elongationAt(opts.anchorMs);
    var cx = 100;
    var cy = 100;
    var r = 70;
    var stroke = 10;
    var C = 2 * Math.PI * r;
    var litLen = illum <= 0 ? 0.01 : Math.max(0.01, (illum / 100) * C);
    var mark = polar(cx, cy, r, el);
    var newP = polar(cx, cy, r + 12, 0);
    var fullP = polar(cx, cy, r + 12, 180);
    var ticks = '';
    var i;
    for (i = 0; i < 30; i++) {
      var ang = (i / 30) * 360;
      var p0 = polar(cx, cy, r + 8, ang);
      var p1 = polar(cx, cy, r + 3, ang);
      ticks +=
        '<line x1="' + p0[0].toFixed(1) + '" y1="' + p0[1].toFixed(1) + '" ' +
        'x2="' + p1[0].toFixed(1) + '" y2="' + p1[1].toFixed(1) + '" class="rh-moon-tick' + (i === 15 ? ' syn' : '') + '"/>';
    }

    return (
      '<svg class="rh-ring rh-ring--moon" viewBox="0 0 200 200" role="img" aria-label="Moon phase, ' + illum + '% lit">' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r + 22) + '" class="rh-ring-plate"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" class="rh-moon-track" fill="none" stroke-width="' + stroke + '"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" class="rh-moon-lit" fill="none" stroke-width="' + stroke + '" ' +
          'style="--rh-circ:' + C.toFixed(2) + ';--rh-prog-len:' + litLen.toFixed(2) + '" ' +
          'stroke-dasharray="' + litLen.toFixed(2) + ' ' + (C - litLen).toFixed(2) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')"/>' +
        '<g>' + ticks + '</g>' +
        '<circle cx="' + newP[0].toFixed(1) + '" cy="' + newP[1].toFixed(1) + '" r="5.5" class="rh-moon-new"/>' +
        '<circle cx="' + fullP[0].toFixed(1) + '" cy="' + fullP[1].toFixed(1) + '" r="5.5" class="rh-moon-full"/>' +
        '<circle cx="' + mark[0].toFixed(1) + '" cy="' + mark[1].toFixed(1) + '" r="6" class="rh-moon-now"/>' +
        '<text x="' + cx + '" y="' + (cy + 5) + '" text-anchor="middle" class="rh-ring-title">' + illum + '%</text>' +
      '</svg>' +
      '<p class="rh-lens-note">' + opts.escapeHtml(opts.moonCaption) + '</p>' +
      '<p class="rh-lens-hint">Hollow = Amavasya · Gold = Purnima</p>'
    );
  }

  function lensTitle(kind, opts) {
    return kind === 'season'
      ? (dates.isIndiaModel(opts.hemi) ? 'Season year wheel' : 'Season wheel')
      : 'Lunar cycle';
  }

  function closeActive() {
    if (typeof activeClose === 'function') {
      activeClose();
      return true;
    }
    return false;
  }

  function lensBodyHtml(kind, opts) {
    if (kind === 'season') {
      var s = seasonLensSvg(opts);
      return (
        '<div class="rh-lens-viz">' + s.svg + '</div>' +
        '<ul class="rh-legend" aria-label="Season names">' + s.legend + '</ul>' +
        '<p class="rh-lens-note">' + opts.escapeHtml(s.caption) + '</p>'
      );
    }
    return '<div class="rh-lens-viz">' + moonLensSvg(opts) + '</div>';
  }

  function mountLensPanel(lens, panel, kind, opts) {
    var title = lensTitle(kind, opts);
    lens.querySelector('.rh-lens-heading').textContent = title;
    lens.querySelector('.rh-lens-body').innerHTML = lensBodyHtml(kind, opts);
    panel.focus({ preventScroll: true });
  }

  function openLens(kind, opts, trigger) {
    if (kind === 'moon' && !opts.lunarOn) return;

    if (activeLens && activeLens.classList.contains('is-closing')) {
      clearTimeout(closeTimer);
      closeTimer = null;
      activeLens._rhTrigger = trigger;
      activeLens.classList.remove('is-closing');
      mountLensPanel(activeLens, activeLens.querySelector('.rh-lens-panel'), kind, opts);
      activeClose = activeLens._rhBeginClose;
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { activeLens.classList.add('is-open'); });
      });
      return;
    }
    if (activeLens && activeLens.classList.contains('is-open')) return;

    var title = lensTitle(kind, opts);
    var lens = document.createElement('div');
    lens.className = 'rh-lens';
    lens.innerHTML =
      '<div class="rh-lens-bg" aria-hidden="true"></div>' +
      '<button type="button" class="rh-lens-dismiss" aria-label="Dismiss rhythm detail"></button>' +
      '<div class="rh-lens-panel" role="dialog" aria-modal="true" aria-labelledby="rh-lens-heading" tabindex="-1">' +
        '<header class="rh-lens-head">' +
          '<button type="button" class="rh-back" id="rh-lens-back" aria-label="Go back"><span class="rh-back-ico" aria-hidden="true"></span><span>Back</span></button>' +
          '<h2 class="rh-lens-heading" id="rh-lens-heading">' + opts.escapeHtml(title) + '</h2>' +
        '</header>' +
        '<div class="rh-lens-body">' + lensBodyHtml(kind, opts) + '</div>' +
      '</div>';

    var panel = lens.querySelector('.rh-lens-panel');
    var prev = document.activeElement;
    lens._rhTrigger = trigger;
    lens._rhPrevFocus = prev;
    var removing = false;

    function trapTab(e) {
      if (!panel.contains(document.activeElement) && document.activeElement !== panel) return;
      var list = panel.querySelectorAll(FOCUSABLE_SEL);
      if (!list.length) return;
      var first = list[0];
      var last = list[list.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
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

    function onPanelTransitionEnd(e) {
      if (!lens.classList.contains('is-closing')) return;
      if (e.target !== panel) return;
      if (e.propertyName !== 'opacity' && e.propertyName !== 'transform') return;
      finalizeRemove();
    }

    lens.querySelector('.rh-lens-dismiss').addEventListener('click', beginClose);
    lens.querySelector('#rh-lens-back').addEventListener('click', beginClose);
    panel.addEventListener('click', function (e) { e.stopPropagation(); });
    lens.addEventListener('click', function (e) {
      if (e.target === lens) beginClose();
    });
    panel.addEventListener('transitionend', onPanelTransitionEnd);

    lens._rhBeginClose = beginClose;
    activeLens = lens;
    activeClose = beginClose;
    document.documentElement.classList.add('rh-lens-open');
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(lens);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { lens.classList.add('is-open'); });
    });
    panel.focus({ preventScroll: true });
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