/*
 Inline season & moon rhythm inspectors (wave 3):
 - Tap .rt-tile expands donut/ring in place inside .wk-rhythm-grid — no modal/sheet/scrim
 - SVG annular sectors (6 ritu / 4 seasons) + lunar phase ring
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};
  var dates = WC.dates;
  var colors = WC.colors;
  var lunar = WC.lunar;
  var expandedRef = null;

  var TEMP_SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
  var GAP_DEG = 2.2;

  function polar(cx, cy, r, deg) {
    var rad = (deg - 90) * Math.PI / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  }

  function annularSector(cx, cy, ri, ro, a0, a1) {
    if (a1 - a0 < 0.8) return '';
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

  function seasonSegments(anchorMs, activeName, hemi, isDark) {
    var year = new Date(anchorMs).getUTCFullYear();
    var cx = 100;
    var cy = 100;
    var ri = 52;
    var ro = 78;
    var paths = '';
    var legend = '';
    var isIndia = dates.isIndiaModel(hemi);
    var i;
    var days = dates.daysInYear(year);

    if (isIndia) {
      var ritus = dates.RITUS;
      for (i = 0; i < ritus.length; i++) {
        var a0 = (ritus[i].startDoy / days) * 360;
        var a1 = (i < ritus.length - 1 ? ritus[i + 1].startDoy : days) / days * 360;
        var midDoy = Math.floor((ritus[i].startDoy + (i < ritus.length - 1 ? ritus[i + 1].startDoy : days)) / 2);
        var col = colors.weekColor(yearMsForDoy(year, midDoy) + 3 * dates.DAY_MS, isDark, hemi).solid;
        var on = ritus[i].name === activeName;
        var sa0 = a0 + GAP_DEG * 0.5;
        var sa1 = a1 - GAP_DEG * 0.5;
        var d = annularSector(cx, cy, ri, ro, sa0, sa1);
        paths +=
          '<path d="' + d + '" fill="' + col + '"' +
          (on ? ' class="rt-sector on" stroke="var(--ink)" stroke-width="2"' : ' class="rt-sector"') + '/>';
        legend +=
          '<li class="' + (on ? 'on' : '') + '">' +
            '<i style="background:' + col + '"></i><span>' + ritus[i].name + '</span>' +
          '</li>';
      }
    } else {
      for (i = 0; i < 4; i++) {
        var ta0 = i * 90 + GAP_DEG * 0.5;
        var ta1 = (i + 1) * 90 - GAP_DEG * 0.5;
        var phase = (i * 0.25 + 0.125) % 1;
        var ms = Date.UTC(year, 0, 1) + Math.floor(phase * days) * dates.DAY_MS;
        var scol = colors.weekColor(ms, isDark, hemi).solid;
        var son = TEMP_SEASONS[i] === activeName;
        paths +=
          '<path d="' + annularSector(cx, cy, ri, ro, ta0, ta1) + '" fill="' + scol + '"' +
          (son ? ' class="rt-sector on" stroke="var(--ink)" stroke-width="2"' : ' class="rt-sector"') + '/>';
        legend +=
          '<li class="' + (son ? 'on' : '') + '">' +
            '<i style="background:' + scol + '"></i><span>' + TEMP_SEASONS[i] + '</span>' +
          '</li>';
      }
    }

    return {
      svg:
        '<svg class="rt-ring" viewBox="0 0 200 200" role="img" aria-labelledby="rt-season-lbl">' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="' + (ro + 4) + '" class="rt-ring-track" fill="none"/>' +
          paths +
          '<circle cx="' + cx + '" cy="' + cy + '" r="' + (ri - 6) + '" class="rt-ring-hole" fill="var(--card)" stroke="var(--border-card)" stroke-width="1"/>' +
          '<text id="rt-season-lbl" x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" class="rt-ring-center">' +
            activeName +
          '</text>' +
        '</svg>',
      legend: legend
    };
  }

  function moonSegments(opts) {
    var illum = opts.moonIllum != null ? opts.moonIllum : 0;
    var el = opts.moonEl != null ? opts.moonEl : lunar.elongationAt(opts.anchorMs);
    var caption = opts.escapeHtml(opts.moonCaption);
    var cx = 100;
    var cy = 100;
    var r = 72;
    var stroke = 11;
    var C = 2 * Math.PI * r;
    var litLen = illum <= 0 ? 0.01 : Math.max(0.01, (illum / 100) * C);
    var mark = polar(cx, cy, r, el);
    var newP = polar(cx, cy, r + 10, 0);
    var fullP = polar(cx, cy, r + 10, 180);

  return (
      '<svg class="rt-ring rt-ring--moon" viewBox="0 0 200 200" role="img" aria-label="Moon phase ring, ' + illum + '% lit">' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" class="rt-moon-track" fill="none" stroke-width="' + stroke + '"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" class="rt-moon-lit" fill="none" stroke-width="' + stroke + '" ' +
          'stroke-dasharray="' + litLen.toFixed(2) + ' ' + (C - litLen).toFixed(2) + '" ' +
          'transform="rotate(-90 ' + cx + ' ' + cy + ')"/>' +
        '<circle cx="' + newP[0].toFixed(1) + '" cy="' + newP[1].toFixed(1) + '" r="5" class="rt-moon-new" fill="none" stroke-width="1.8"/>' +
        '<circle cx="' + fullP[0].toFixed(1) + '" cy="' + fullP[1].toFixed(1) + '" r="5" class="rt-moon-full" fill="var(--lun-full)"/>' +
        '<circle cx="' + mark[0].toFixed(1) + '" cy="' + mark[1].toFixed(1) + '" r="6" class="rt-moon-now" fill="var(--card)" stroke="var(--ink)" stroke-width="2"/>' +
        '<text x="' + cx + '" y="' + (cy + 5) + '" text-anchor="middle" class="rt-ring-center">' + illum + '%</text>' +
      '</svg>' +
      '<p class="rt-expand-caption">' + caption + '</p>' +
      '<p class="rt-moon-legend">Hollow = Amavasya · Gold = Purnima</p>'
    );
  }

  function panelHtml(kind, opts) {
    if (kind === 'season') {
      var pack = seasonSegments(opts.anchorMs, opts.seasonName, opts.hemi, opts.isDark);
      return (
        '<div class="rt-expand-inner">' +
          '<div class="rt-expand-viz">' + pack.svg + '</div>' +
          '<ul class="rt-legend" aria-label="Season names">' + pack.legend + '</ul>' +
          '<p class="rt-expand-caption">' + opts.escapeHtml(opts.seasonCaption) + '</p>' +
          '<button type="button" class="rt-collapse">Collapse</button>' +
        '</div>'
      );
    }
    return (
      '<div class="rt-expand-inner">' +
        '<div class="rt-expand-viz">' + moonSegments(opts) + '</div>' +
        '<button type="button" class="rt-collapse">Collapse</button>' +
      '</div>'
    );
  }

  function collapseCell(cell) {
    if (!cell) return;
    var btn = cell.querySelector('.rt-tile');
    var panel = cell.querySelector('.rt-expand');
    if (!btn || !panel) return;
    btn.setAttribute('aria-expanded', 'false');
    btn.classList.remove('is-open');
    cell.classList.remove('is-open');
    panel.hidden = true;
    panel.innerHTML = '';
  }

  function collapseAllIn(root, except) {
    root.querySelectorAll('.rt-cell').forEach(function (cell) {
      if (cell !== except) collapseCell(cell);
    });
  }

  function expandCell(root, cell, opts) {
    var kind = cell.dataset.rtCell;
    var btn = cell.querySelector('.rt-tile');
    var panel = cell.querySelector('.rt-expand');
    if (!btn || !panel || (kind === 'moon' && !opts.lunarOn)) return;

    var wasOpen = btn.getAttribute('aria-expanded') === 'true';
    collapseAllIn(root, null);
    if (wasOpen && expandedRef && expandedRef.cell === cell) {
      expandedRef = null;
      return;
    }

    collapseAllIn(root, cell);
    panel.innerHTML = panelHtml(kind, opts);
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    btn.classList.add('is-open');
    cell.classList.add('is-open');

    expandedRef = { root: root, cell: cell };
  }

  function closeActive() {
    if (expandedRef && expandedRef.cell) {
      collapseCell(expandedRef.cell);
      expandedRef = null;
      return true;
    }
    return false;
  }

  function ensureIds(root) {
    if (root.dataset.rdUid) return;
    root.dataset.rdUid = 'rd' + Math.random().toString(36).slice(2, 9);
    root.querySelectorAll('.rt-cell').forEach(function (cell) {
      var kind = cell.dataset.rtCell;
      var panel = cell.querySelector('.rt-expand');
      var btn = cell.querySelector('.rt-tile');
      if (!panel || !btn) return;
      var pid = root.dataset.rdUid + '-' + kind;
      panel.id = pid;
      btn.setAttribute('aria-controls', pid);
      btn.setAttribute('aria-expanded', 'false');
    });
  }

  function bindTiles(root, opts) {
    if (!root) return;
    root._rdOpts = opts;
    ensureIds(root);
    if (root.dataset.rdBound === '1') return;
    root.dataset.rdBound = '1';

    root.addEventListener('click', function (e) {
      var collapseBtn = e.target.closest('.rt-collapse');
      if (collapseBtn) {
        e.preventDefault();
        e.stopPropagation();
        var collapseCellEl = collapseBtn.closest('.rt-cell');
        if (collapseCellEl) {
          collapseCell(collapseCellEl);
          if (expandedRef && expandedRef.cell === collapseCellEl) expandedRef = null;
          var trig = collapseCellEl.querySelector('.rt-tile');
          if (trig) trig.focus({ preventScroll: true });
        }
        return;
      }
      var o = root._rdOpts;
      if (!o) return;
      var tile = e.target.closest('.rt-tile[data-rt]');
      if (!tile || !root.contains(tile)) return;
      var cell = tile.closest('.rt-cell');
      if (!cell) return;
      e.preventDefault();
      expandCell(root, cell, o);
    });
  }

  WC.rhythmDetail = {
    bindTiles: bindTiles,
    closeActive: closeActive
  };
})(typeof window !== 'undefined' ? window : globalThis);