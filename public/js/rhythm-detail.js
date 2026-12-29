/*
 Season & moon rhythm explainer modals:
 - Tap .rt-tile[data-rt] on week hero / week sheet
 - SVG 6-Ritu (India) or 4-season wheel with OKLCH segment colours
 - Lunar phase ring from live elongation (semantic gold hollow/filled cues unchanged)
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};
  var dates = WC.dates;
  var colors = WC.colors;
  var lunar = WC.lunar;
  var activeClose = null;

  var TEMP_SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

  function polar(cx, cy, r, deg) {
    var rad = (deg - 90) * Math.PI / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  }

  function wedge(cx, cy, r, a0, a1) {
    var p0 = polar(cx, cy, r, a0);
    var p1 = polar(cx, cy, r, a1);
    var large = (a1 - a0) > 180 ? 1 : 0;
    return (
      'M ' + cx + ' ' + cy +
      ' L ' + p0[0].toFixed(2) + ' ' + p0[1].toFixed(2) +
      ' A ' + r + ' ' + r + ' 0 ' + large + ' 1 ' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2) + ' Z'
    );
  }

  function yearMsForDoy(year, doy) {
    return Date.UTC(year, 0, 1) + doy * dates.DAY_MS;
  }

  function seasonWheelSvg(anchorMs, activeName, hemi, isDark) {
    var year = new Date(anchorMs).getUTCFullYear();
    var cx = 100;
    var cy = 100;
    var r = 78;
    var segments = [];
    var isIndia = dates.isIndiaModel(hemi);

    if (isIndia) {
      var ritus = dates.RITUS;
      var days = dates.daysInYear(year);
      for (var i = 0; i < ritus.length; i++) {
        var a0 = (ritus[i].startDoy / days) * 360;
        var a1 = (i < ritus.length - 1 ? ritus[i + 1].startDoy : days) / days * 360;
        var midDoy = Math.floor((ritus[i].startDoy + (i < ritus.length - 1 ? ritus[i + 1].startDoy : days)) / 2);
        var col = colors.weekColor(yearMsForDoy(year, midDoy) + 3 * dates.DAY_MS, isDark, hemi).solid;
        var on = ritus[i].name === activeName;
        segments.push(
          '<path d="' + wedge(cx, cy, r, a0, a1) + '" fill="' + col + '"' +
          (on ? ' stroke="var(--ink)" stroke-width="2.5"' : ' stroke="var(--card)" stroke-width="1"') + '/>'
        );
      }
    } else {
      for (var j = 0; j < 4; j++) {
        var sa0 = j * 90;
        var sa1 = sa0 + 90;
        var phase = (j * 0.25 + 0.125) % 1;
        var ms = Date.UTC(year, 0, 1) + Math.floor(phase * dates.daysInYear(year)) * dates.DAY_MS;
        var scol = colors.weekColor(ms, isDark, hemi).solid;
        var son = TEMP_SEASONS[j] === activeName;
        segments.push(
          '<path d="' + wedge(cx, cy, r, sa0, sa1) + '" fill="' + scol + '"' +
          (son ? ' stroke="var(--ink)" stroke-width="2.5"' : ' stroke="var(--card)" stroke-width="1"') + '/>'
        );
      }
    }

    return (
      '<svg class="rd-wheel" viewBox="0 0 200 200" role="img" aria-hidden="true">' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r + 6) + '" fill="none" stroke="var(--line)" stroke-width="1"/>' +
        segments.join('') +
        '<circle cx="' + cx + '" cy="' + cy + '" r="22" fill="var(--card)" stroke="var(--border-card)" stroke-width="1"/>' +
      '</svg>'
    );
  }

  function moonRingSvg(anchorMs) {
    var el = lunar.elongationAt(anchorMs);
    var cx = 100;
    var cy = 100;
    var ro = 82;
    var ri = 58;
    var ticks = '';
    var i;
    for (i = 0; i < 30; i++) {
      var ang = (i / 30) * 360;
      var p0 = polar(cx, cy, ro, ang);
      var p1 = polar(cx, cy, ro - 5, ang);
      var full = i === 15;
      var mark = i === Math.round(el / 12) % 30;
      ticks +=
        '<line x1="' + p0[0].toFixed(1) + '" y1="' + p0[1].toFixed(1) + '" ' +
        'x2="' + p1[0].toFixed(1) + '" y2="' + p1[1].toFixed(1) + '" ' +
        'stroke="' + (full ? 'var(--lun-full)' : (mark ? 'var(--ink)' : 'var(--mute)')) + '" ' +
        'stroke-width="' + (mark ? 2.2 : (full ? 2 : 1)) + '" stroke-linecap="round"/>';
    }
    var illum = Math.round((1 - Math.cos(el * Math.PI / 180)) * 50);
    var litEnd = (el / 360) * 360;
    var litPath = wedge(cx, cy, ri - 4, 0, Math.max(4, litEnd));

    return (
      '<svg class="rd-wheel" viewBox="0 0 200 200" role="img" aria-hidden="true">' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + ro + '" fill="none" stroke="var(--line)" stroke-width="1"/>' +
        ticks +
        '<path d="' + litPath + '" fill="color-mix(in srgb, var(--lun-full) 22%, var(--card))" opacity="0.9"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + (ri - 10) + '" fill="var(--card)" stroke="var(--border-card)"/>' +
        '<text x="' + cx + '" y="' + (cy + 5) + '" text-anchor="middle" class="rd-moon-pct">' + illum + '%</text>' +
      '</svg>'
    );
  }

  function closeActive() {
    if (typeof activeClose === 'function') {
      activeClose();
      return true;
    }
    return false;
  }

  function open(kind, opts) {
    if (activeClose) return;
    var isDark = !!opts.isDark;
    var hemi = opts.hemi;
    var anchorMs = opts.anchorMs;
    var title = kind === 'season'
      ? (dates.isIndiaModel(hemi) ? 'Six seasons (Ritu)' : 'Season wheel')
      : 'Lunar phase ring';
    var caption = kind === 'season' ? opts.seasonCaption : opts.moonCaption;
    var svg = kind === 'season'
      ? seasonWheelSvg(anchorMs, opts.seasonName, hemi, isDark)
      : moonRingSvg(anchorMs);

    var ov = document.createElement('div');
    ov.className = 'rd-ov';
    ov.innerHTML =
      '<div class="rd-card" role="dialog" aria-modal="true" aria-labelledby="rd-title" tabindex="-1">' +
        '<div class="rd-head">' +
          '<h3 class="rd-title" id="rd-title">' + opts.escapeHtml(title) + '</h3>' +
          '<button type="button" class="sh-x rd-x" id="rd-close" aria-label="Close">×</button>' +
        '</div>' +
        '<div class="rd-viz">' + svg + '</div>' +
        '<p class="rd-caption">' + opts.escapeHtml(caption) + '</p>' +
      '</div>';

    var card = ov.querySelector('.rd-card');
    var prev = document.activeElement;
    var closed = false;

    function shut() {
      if (closed) return;
      closed = true;
      activeClose = null;
      document.removeEventListener('keydown', onKey, true);
      ov.remove();
      if (prev && prev.focus) prev.focus({ preventScroll: true });
    }

    function onKey(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        shut();
      }
    }

    ov.addEventListener('click', function (e) {
      if (e.target === ov) shut();
    });
    ov.querySelector('#rd-close').addEventListener('click', shut);

    activeClose = shut;
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(ov);
    card.focus({ preventScroll: true });
  }

  function bindTiles(root, opts) {
    if (!root) return;
    root._rdOpts = opts;
    if (root.dataset.rdBound === '1') return;
    root.dataset.rdBound = '1';
    root.addEventListener('click', function (e) {
      var o = root._rdOpts;
      if (!o) return;
      var tile = e.target.closest('.rt-tile[data-rt]');
      if (!tile || !root.contains(tile)) return;
      var kind = tile.dataset.rt;
      if (kind !== 'season' && kind !== 'moon') return;
      if (kind === 'moon' && !o.lunarOn) return;
      e.preventDefault();
      open(kind, o);
    });
  }

  WC.rhythmDetail = {
    bindTiles: bindTiles,
    closeActive: closeActive
  };
})(typeof window !== 'undefined' ? window : globalThis);