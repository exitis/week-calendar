/*
 Main UI controller for Week Calendar.
 Preserves the exact visual design, colour channels, and gestures while using
 targeted DOM updates, cached formatters, safe restore, and full multi-tab sync.
*/
(function (root) {
  'use strict';

  var WC = root.WC;
  var dates = WC.dates;
  var colors = WC.colors;
  var store = WC.state;
  var gestures = WC.gestures;
  var S = store.data;

  var appEl = document.getElementById('app');
  var toastEl = document.getElementById('toast');
  var darkQuery = matchMedia('(prefers-color-scheme: dark)');

  var RATING_NAMES = ['', 'Rough', 'Okay', 'Strong'];
  var EASE = 'cubic-bezier(.32,.72,0,1)';
  var DUR_MED = 320;
  var DUR_LONG = 420;

  var todayMs = dates.todayUtcMs();
  var viewYear = null;
  var currentKey = '';
  var isDark = false;

  /* Pager & interaction state */
  var pagerX = 0;
  var pagerWidth = 1;
  var activeTab = 0;
  var renderedTab = -1;
  var pagerFrame = 0;
  var pagerBaseX = 0;
  var scrubIndex = -1;
  var highlightTimer = 0;
  var toastTimer = 0;
  var resizeFrame = 0;

  /* Cached shell element references (created once in mountShell) */
  var ui = {};

  function escapeHtml(str) {
    return String(str).replace(/[&<>"]/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch];
    });
  }

  function showToast(message, durationMs) {
    if (!toastEl) return;
    clearTimeout(toastTimer);
    toastEl.textContent = message;
    toastEl.hidden = false;
    toastTimer = setTimeout(function () {
      toastEl.hidden = true;
    }, durationMs || 3200);
  }

  function currentWeekTuple() {
    return dates.weekOf(todayMs, S.mode, S.start);
  }

  function currentWeekYear() {
    return dates.weekYearOf(todayMs, S.mode, S.start);
  }

  function weekStartMs(year, weekNum) {
    return dates.weekOneStart(year, S.mode, S.start) + (weekNum - 1) * dates.WEEK_MS;
  }

  function weekColorFor(ms) {
    return colors.weekColor(ms, isDark, S.hemi);
  }

  function weekAriaLabel(key) {
    var parts = key.split('-');
    var start = weekStartMs(+parts[0], +parts[1]);
    var season = dates.seasonInfo(start + 3 * dates.DAY_MS, S.hemi);
    return (
      'Week ' + parts[1] + ', ' +
      dates.formatShortDate(start) + ' to ' + dates.formatShortDate(start + 6 * dates.DAY_MS) + ', ' +
      season.name +
      (S.rate[key] ? ', rated ' + RATING_NAMES[S.rate[key]] : '') +
      (S.notes[key] ? ', has notes' : '')
    );
  }

  function renderDayCards(year, weekNum) {
    var start = weekStartMs(year, weekNum);
    var html = '';
    for (var i = 0; i < 7; i++) {
      var ms = start + i * dates.DAY_MS;
      var cls = ms < todayMs ? 'p' : (ms === todayMs ? 't' : '');
      html += '<div class="d ' + cls + '">' + dates.weekdayShort(ms) + '<i>' + dates.dayOfMonth(ms) + '</i></div>';
    }
    return html;
  }

  /* ---------- Theme ---------- */
  function applyTheme() {
    isDark = S.theme === 'auto' ? darkQuery.matches : S.theme === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = isDark ? '#0b0f17' : '#f4f5f8';
  }

  function onColorSchemeChange() {
    if (S.theme === 'auto') {
      applyTheme();
      colors.clearCache();
      renderAll(false);
    }
  }

  if (darkQuery.addEventListener) darkQuery.addEventListener('change', onColorSchemeChange);
  else if (darkQuery.addListener) darkQuery.addListener(onColorSchemeChange);

  /* ---------- Surgical sync after a note or rating edit ---------- */
  function syncWeek(key) {
    var parts = key.split('-');
    var rating = S.rate[key];
    var row = ui.list && ui.list.querySelector('.row[data-k="' + key + '"]');
    if (row) {
      row.classList.remove('r1', 'r2', 'r3');
      if (rating) row.classList.add('r' + rating);
      row.querySelector('.wn').classList.toggle('n', !!S.notes[key]);
      row.setAttribute('aria-label', weekAriaLabel(key));
    }
    var bar = +parts[0] === viewYear && ui.strip && ui.strip.querySelector('i[data-n="' + parts[1] + '"]');
    if (bar) {
      bar.classList.remove('r1', 'r2', 'r3');
      if (rating && !bar.classList.contains('c')) bar.classList.add('r' + rating);
    }
    var homeNote = document.getElementById('hn');
    if (homeNote && key === currentKey && document.activeElement !== homeNote) {
      homeNote.value = S.notes[key] || '';
    }
  }

  function setNote(key, value) {
    if (value.trim()) S.notes[key] = value;
    else delete S.notes[key];
    store.save();
    syncWeek(key);
  }

  /* ---------- Pager & Tabs ---------- */
  function setPagerX(x) {
    pagerX = x;
    if (ui.track) ui.track.style.transform = 'translate3d(' + x + 'px,0,0)';
    if (ui.tabs) {
      var progress = Math.min(1, Math.max(0, -x / pagerWidth));
      ui.tabs.style.setProperty('--p', progress.toFixed(4));
    }
  }

  function syncTabs() {
    if (activeTab === renderedTab) return;
    renderedTab = activeTab;
    for (var i = 0; i < 2; i++) {
      var btn = ui['t' + i];
      var pane = ui['p' + i];
      if (btn) {
        btn.setAttribute('aria-selected', String(i === activeTab));
        btn.tabIndex = i === activeTab ? 0 : -1;
      }
      if (pane) pane.inert = i !== activeTab;
    }
  }

  function switchTab(targetIndex) {
    cancelAnimationFrame(pagerFrame);
    if (targetIndex !== activeTab) gestures.haptic();
    activeTab = targetIndex;
    syncTabs();
    var from = pagerX;
    var to = -targetIndex * pagerWidth;
    var startTime = performance.now();
    var dur = gestures.prefersReducedMotion() ? 1 : DUR_LONG;
    (function step(now) {
      var k = Math.min(1, Math.max(0, now - startTime) / dur);
      setPagerX(from + (to - from) * (1 - Math.pow(1 - k, 5)));
      if (k < 1) pagerFrame = requestAnimationFrame(step);
    })(startTime);
  }

  /* ---------- Shell & Targeted Rendering ---------- */
  function mountShell() {
    appEl.innerHTML =
      '<div class="app">' +
        '<div class="top">' +
          '<span class="brand">Week Calendar</span>' +
          '<button class="ico" data-a="set" aria-label="Settings">' +
            '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">' +
              '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>' +
            '</svg>' +
          '</button>' +
        '</div>' +
        '<div class="tabs" id="tabs" role="tablist">' +
          '<i class="ind"></i>' +
          '<button role="tab" id="t0" data-t="0" aria-controls="p0">All weeks</button>' +
          '<button role="tab" id="t1" data-t="1" aria-controls="p1">Current week</button>' +
        '</div>' +
        '<div class="pager" id="pg">' +
          '<div class="trk" id="trk">' +
            '<section class="pane pl" id="p0" role="tabpanel" aria-labelledby="t0">' +
              '<div class="lh">' +
                '<div class="yr">' +
                  '<button data-a="py" aria-label="Previous year">‹</button>' +
                  '<span id="yrLabel"></span>' +
                  '<button data-a="ny" aria-label="Next year">›</button>' +
                '</div>' +
                '<button class="today" id="ty" data-a="ty">This week</button>' +
              '</div>' +
              '<div class="cal">' +
                '<div class="wh" id="wh"></div>' +
                '<div id="list"></div>' +
              '</div>' +
              '<div class="strip" id="st" aria-hidden="true"></div>' +
            '</section>' +
            '<section class="pane" id="p1" role="tabpanel" aria-labelledby="t1"></section>' +
          '</div>' +
        '</div>' +
      '</div>';

    ui.tabs = document.getElementById('tabs');
    ui.t0 = document.getElementById('t0');
    ui.t1 = document.getElementById('t1');
    ui.p0 = document.getElementById('p0');
    ui.p1 = document.getElementById('p1');
    ui.pager = document.getElementById('pg');
    ui.track = document.getElementById('trk');
    ui.yrLabel = document.getElementById('yrLabel');
    ui.todayBtn = document.getElementById('ty');
    ui.weekHeader = document.getElementById('wh');
    ui.list = document.getElementById('list');
    ui.strip = document.getElementById('st');

    ui.list.addEventListener('scroll', updateTodayButton, { passive: true });
    pagerWidth = ui.pager.clientWidth || 1;
    setPagerX(-activeTab * pagerWidth);
    renderedTab = -1;
    syncTabs();
  }

  function renderYearGrid(centerCurrent) {
    var curTuple = currentWeekTuple();
    var curYear = curTuple[0];
    var curWeek = curTuple[1];
    if (viewYear === null) viewYear = curYear;

    var prevScroll = ui.list.scrollTop;
    var totalWeeks = dates.weeksInYear(viewYear, S.mode, S.start);
    var isCurrentYear = viewYear === curYear;
    var baseStart = dates.weekOneStart(viewYear, S.mode, S.start);
    var todayDow = new Date(todayMs).getUTCDay();

    ui.yrLabel.textContent = String(viewYear);

    var headerHtml = '<span></span>';
    for (var z = 0; z < 7; z++) {
      var dayMs = baseStart + z * dates.DAY_MS;
      var isTodayCol = isCurrentYear && new Date(dayMs).getUTCDay() === todayDow;
      headerHtml += '<span' + (isTodayCol ? ' class="t"' : '') + '>' + dates.weekdayShort(dayMs) + '</span>';
    }
    ui.weekHeader.innerHTML = headerHtml;

    var rowsHtml = '';
    var barsHtml = '';
    var seasonColors = [];

    for (var w = 1; w <= totalWeeks; w++) {
      var start = baseStart + (w - 1) * dates.WEEK_MS;
      var mid = start + 3 * dates.DAY_MS;
      var key = viewYear + '-' + w;
      var stateClass = isCurrentYear
        ? (w < curWeek ? 'past' : (w === curWeek ? 'cur' : ''))
        : (viewYear < curYear ? 'past' : '');
      var col = weekColorFor(mid);
      var rating = S.rate[key];
      var seasonName = dates.seasonInfo(mid, S.hemi).name;
      seasonColors.push(col.solid);

      var cellsHtml = '';
      for (var q = 0; q < 7; q++) {
        var ms = start + q * dates.DAY_MS;
        var dom = dates.dayOfMonth(ms);
        var isFirst = dom === 1;
        cellsHtml +=
          '<span class="c' + (ms < todayMs ? ' p' : (ms === todayMs ? ' t' : '')) + (isFirst ? ' m' : '') + '">' +
          (isFirst ? '<small>' + dates.formatMonthShort(ms) + '</small>' : '') +
          dom +
          '</span>';
      }

      var label =
        'Week ' + w + ', ' +
        dates.formatShortDate(start) + ' to ' + dates.formatShortDate(start + 6 * dates.DAY_MS) + ', ' +
        seasonName +
        (rating ? ', rated ' + RATING_NAMES[rating] : '') +
        (S.notes[key] ? ', has notes' : '');

      rowsHtml +=
        '<button class="row ' + stateClass + (rating ? ' r' + rating : '') + '" ' +
        'style="--s:' + col.solid + ';--st:' + col.text + '" ' +
        'aria-label="' + escapeHtml(label) + '" data-k="' + key + '" data-y="' + viewYear + '" data-w="' + w + '">' +
        '<span class="wn' + (S.notes[key] ? ' n' : '') + '">' + w + '</span>' +
        cellsHtml +
        '</button>';

      var barState = stateClass === 'past' ? 'p' : (stateClass === 'cur' ? 'c' : '');
      barsHtml +=
        '<i data-n="' + w + '" data-t="W' + w + ' · ' + dates.formatShortDate(start) + ' · ' + seasonName + '" ' +
        'style="--s:' + col.solid + '" class="' + barState + (rating && barState !== 'c' ? ' r' + rating : '') + '"></i>';
    }

    ui.list.innerHTML = rowsHtml;
    ui.strip.innerHTML = barsHtml;

    var curRow = ui.list.querySelector('.cur');
    if (centerCurrent && curRow) {
      gestures.glide(ui.list, gestures.centerTop(curRow, ui.list), 0);
    } else {
      ui.list.scrollTop = centerCurrent ? 0 : prevScroll;
    }
    updateTodayButton();

    return { seasonColors: isCurrentYear ? seasonColors : null };
  }

  function renderCurrentWeek(precomputedColors) {
    var prevScroll = ui.p1.scrollTop;
    var curTuple = currentWeekTuple();
    var curYear = curTuple[0];
    var curWeek = curTuple[1];
    var curStart = dates.weekOneStart(curYear, S.mode, S.start);
    var totalWeeks = dates.weeksInYear(curYear, S.mode, S.start);
    var pct = Math.min(100, Math.max(1, Math.round(((todayMs - curStart) / dates.DAY_MS + 1) / (totalWeeks * 7) * 100)));
    var season = dates.seasonInfo(todayMs, S.hemi);
    var weeksLeft = totalWeeks - curWeek;
    currentKey = curYear + '-' + curWeek;

    var ribbonColors = precomputedColors;
    if (!ribbonColors) {
      ribbonColors = [];
      for (var w = 1; w <= totalWeeks; w++) {
        ribbonColors.push(weekColorFor(curStart + (w - 1) * dates.WEEK_MS + 3 * dates.DAY_MS).solid);
      }
    }

    ui.p1.innerHTML =
      '<div class="tdy">' +
        '<span>Today</span>' +
        '<b>' + dates.formatFullDate(todayMs) + '</b>' +
        '<em class="sea">' +
          '<i style="background:' + weekColorFor(todayMs).solid + '"></i>' +
          '<span><b>' + season.name + '</b> · ' + season.daysUntil + ' day' + (season.daysUntil === 1 ? '' : 's') + ' to the ' + season.nextEvent + '</span>' +
        '</em>' +
      '</div>' +
      '<div class="big">' + curWeek + '</div>' +
      '<div class="days">' + renderDayCards(curYear, curWeek) + '</div>' +
      '<div class="q"><label for="hn">Notes</label></div>' +
      '<textarea id="hn" placeholder="Type here…">' + escapeHtml(S.notes[currentKey] || '') + '</textarea>' +
      '<div class="prog" role="progressbar" aria-label="Year progress" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100">' +
        '<i style="width:' + pct + '%;background-image:linear-gradient(90deg,' + ribbonColors.join(',') + ');background-size:' + (1e4 / pct).toFixed(2) + '% 100%"></i>' +
      '</div>' +
      '<div class="cap">' +
        '<span><b>' + pct + '%</b> done</span>' +
        '<span><b>' + weeksLeft + '</b> week' + (weeksLeft === 1 ? '' : 's') + ' left</span>' +
      '</div>';

    ui.p1.scrollTop = prevScroll;
    var noteInput = document.getElementById('hn');
    if (noteInput) {
      noteInput.addEventListener('input', function (e) {
        setNote(currentKey, e.target.value);
      });
    }
  }

  function renderAll(centerCurrent) {
    var gridInfo = renderYearGrid(centerCurrent);
    renderCurrentWeek(gridInfo.seasonColors);
  }

  function updateTodayButton() {
    var curRow = ui.list && ui.list.querySelector('.cur');
    if (ui.todayBtn) {
      var isCentered = !!curRow && Math.abs(gestures.centerTop(curRow, ui.list) - ui.list.scrollTop) < 30;
      ui.todayBtn.classList.toggle('at', isCentered);
    }
  }

  function jumpToToday() {
    var curYear = currentWeekYear();
    if (viewYear !== curYear) {
      viewYear = curYear;
      renderYearGrid(true);
      animateYearShift(0);
    } else {
      var curRow = ui.list.querySelector('.cur');
      if (curRow) gestures.glide(ui.list, gestures.centerTop(curRow, ui.list), DUR_LONG);
    }
  }

  function animateYearShift(direction) {
    if (gestures.prefersReducedMotion()) return;
    [ui.list, ui.strip].forEach(function (el) {
      if (el) {
        el.animate(
          [{ opacity: 0, transform: 'translateX(' + (direction * 28) + 'px)' }, { opacity: 1, transform: 'none' }],
          { duration: DUR_MED, easing: EASE }
        );
      }
    });
  }

  /* ---------- Bottom Sheets ---------- */
  function openSheet(html, labelId, onClose) {
    var overlay = document.createElement('div');
    overlay.className = 'ov';
    overlay.innerHTML =
      '<div class="sh" role="dialog" aria-modal="true"' +
      (labelId ? ' aria-labelledby="' + labelId + '"' : '') +
      '>' + html + '</div>';

    var sheetEl = overlay.firstChild;
    var closed = false;
    var prevFocus = document.activeElement;

    function onKeyDown(e) {
      if (e.key === 'Escape') overlay.shut(true, true);
      else if (overlay.key) overlay.key(e);
    }

    overlay.shut = function (runCallback, animate) {
      if (closed) return;
      closed = true;
      store.saveNow();
      appEl.inert = false;
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKeyDown);
      if (runCallback && onClose) onClose();
      if (prevFocus && prevFocus.focus && document.contains(prevFocus)) {
        prevFocus.focus({ preventScroll: true });
      }
      dayCheck();
      if (!animate || gestures.prefersReducedMotion()) {
        overlay.remove();
        return;
      }
      sheetEl.animate(
        [{ transform: getComputedStyle(sheetEl).transform }, { transform: 'translateY(100%)' }],
        { duration: DUR_MED, easing: EASE, fill: 'forwards' }
      );
      overlay.animate(
        [{ opacity: 1 }, { opacity: 0 }],
        { duration: DUR_MED, easing: EASE, fill: 'forwards' }
      ).onfinish = function () { overlay.remove(); };
    };

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) overlay.shut(true, true);
    });

    gestures.pan(sheetEl, {
      ok: function (e) {
        var ta = e.target.closest('textarea');
        return !(ta && (e.pointerType === 'mouse' || ta.scrollTop > 0));
      },
      dir: function (dx, dy, g) {
        var scrollable = sheetEl.scrollHeight > sheetEl.clientHeight + 1;
        if (overlay.h && Math.abs(dx) > Math.abs(dy)) return 'x';
        if (dy < 0 && !scrollable) return '';
        g.sc = sheetEl.scrollTop > 0 || (scrollable && dy < 0);
        return 'y';
      },
      mv: function (d, e) {
        if (d.mode === 'x') return overlay.h.move(d.dx);
        if (d.sc) {
          sheetEl.scrollTop -= e.clientY - d.lastY;
          d.lastY = e.clientY;
          return;
        }
        var y = Math.max(0, d.dy);
        sheetEl.style.transform = 'translateY(' + y + 'px)';
        overlay.style.background = 'rgba(0,0,0,' + (0.6 * (1 - Math.min(1, y / sheetEl.offsetHeight))).toFixed(3) + ')';
      },
      up: function (d) {
        if (d.mode === 'x') return overlay.h.end(d.dx, d.vx);
        if (d.sc) return;
        var y = Math.max(0, d.dy);
        if (y > 110 || d.vy > 0.6) return overlay.shut(true, true);
        sheetEl.style.transform = '';
        overlay.style.background = '';
        sheetEl.animate(
          [{ transform: 'translateY(' + y + 'px)' }, { transform: 'none' }],
          { duration: DUR_MED, easing: EASE }
        );
      }
    });

    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    document.body.appendChild(overlay);
    appEl.inert = true;
    sheetEl.tabIndex = -1;
    sheetEl.focus({ preventScroll: true });
    return overlay;
  }

  function revealWeek(year, weekNum) {
    if (year !== viewYear) {
      viewYear = year;
      renderYearGrid(true);
    }
    var row = ui.list && ui.list.querySelector('.row[data-k="' + year + '-' + weekNum + '"]');
    if (!row || !ui.list) return;
    var top = row.offsetTop;
    var scrollTop = ui.list.scrollTop;
    var height = ui.list.clientHeight;
    if (top < scrollTop + 14 || top + row.offsetHeight > scrollTop + height - 14) {
      gestures.glide(ui.list, gestures.centerTop(row, ui.list), DUR_LONG);
    }
  }

  function rollText(el, val, dir, delayMs) {
    val = String(val);
    var cur = el.firstChild;
    if (!cur) {
      el.innerHTML = '<span class="v"></span>';
      cur = el.firstChild;
    }
    if (cur.textContent === val) return;
    if (!dir || gestures.prefersReducedMotion()) {
      cur.textContent = val;
      return;
    }
    [].forEach.call(el.querySelectorAll('.g'), function (ghost) { ghost.remove(); });
    cur.getAnimations().forEach(function (anim) { anim.cancel(); });
    var ghost = cur.cloneNode(true);
    ghost.className = 'g';
    ghost.setAttribute('aria-hidden', 'true');
    el.appendChild(ghost);
    cur.textContent = val;
    ghost.animate(
      [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(' + (-dir * 5) + 'px)' }],
      { duration: 150, delay: delayMs || 0, easing: 'ease-out', fill: 'both' }
    ).onfinish = function () { ghost.remove(); };
    cur.animate(
      [{ opacity: 0, transform: 'translateY(' + (dir * 5) + 'px)' }, { opacity: 1, transform: 'none' }],
      { duration: 210, delay: (delayMs || 0) + 50, easing: EASE, fill: 'both' }
    );
  }

  function openWeekSheet(year, weekNum) {
    var initYear = year;
    var initWeek = weekNum;
    var key = '';
    var weekDiff = 0;
    var preview = null;
    var finishNav = null;

    var overlay = openSheet(
      '<div class="hd"></div>' +
      '<div class="wk">' +
        '<div class="sn">' +
          '<button class="nv" data-g="-1" aria-label="Previous week">‹</button>' +
          '<div>' +
            '<h3 id="wk-title">Week <em class="tk" id="tn"></em></h3>' +
            '<div class="rg">' +
              '<span class="chip" id="cp"><span id="c1"></span><i class="tk" id="cn"></i><span id="c2"></span></span>' +
              '<span class="tk" id="mo"></span> <span class="tk" id="yr"></span> · <span class="tk" id="se"></span>' +
            '</div>' +
          '</div>' +
          '<button class="nv" data-g="1" aria-label="Next week">›</button>' +
        '</div>' +
        '<div class="dw"><div class="days" id="dy">' + renderDayCards(year, weekNum) + '</div></div>' +
        '<div class="q"><label for="nt">Notes</label></div>' +
        '<textarea id="nt" placeholder="Type here…"></textarea>' +
        '<div class="q">Rating</div>' +
        '<div class="seg" id="sg" role="group" aria-label="Week rating">' +
          '<button data-r="1">Rough</button>' +
          '<button data-r="2">Okay</button>' +
          '<button data-r="3">Strong</button>' +
        '</div>' +
      '</div>' +
      '<div class="ft">' +
        '<button class="sec" id="tw" data-g="t">This week</button>' +
        '<button class="done" data-g="0">Done</button>' +
      '</div>',
      'wk-title',
      function () {
        if (year !== initYear || weekNum !== initWeek) revealWeek(year, weekNum);
      }
    );

    var $ = function (id) { return overlay.querySelector('#' + id); };
    var daysEl = $('dy');
    var daysWrap = daysEl.parentNode;
    var noteEl = $('nt');
    var ratingSeg = $('sg');

    function recompute() {
      key = year + '-' + weekNum;
      var cur = currentWeekTuple();
      weekDiff = Math.round((weekStartMs(year, weekNum) - weekStartMs(cur[0], cur[1])) / dates.WEEK_MS);
    }

    function updateHeader(dir) {
      var start = weekStartMs(year, weekNum);
      var end = start + 6 * dates.DAY_MS;
      var absDiff = Math.abs(weekDiff);
      var mStart = dates.formatMonthShort(start);
      var mEnd = dates.formatMonthShort(end);
      rollText($('tn'), weekNum, dir);
      $('c1').textContent = weekDiff > 0 ? 'In ' : '';
      rollText($('cn'), weekDiff ? absDiff : '', dir);
      $('c2').textContent = weekDiff ? ' week' + (absDiff === 1 ? '' : 's') + (weekDiff < 0 ? ' ago' : '') : 'This week';
      $('cp').classList.toggle('cc', !weekDiff);
      rollText($('mo'), mStart === mEnd ? mStart : mStart + ' – ' + mEnd, dir);
      /* Always show the week-year so Week 53 of a year never displays next year's number */
      rollText($('yr'), year, dir);
      rollText($('se'), dates.seasonInfo(start + 3 * dates.DAY_MS, S.hemi).name, dir);
    }

    function paintDays() {
      daysEl.innerHTML = renderDayCards(year, weekNum);
    }

    function syncRatingButtons() {
      var isFuture = weekDiff > 0;
      ratingSeg.classList.toggle('off', isFuture);
      ratingSeg.querySelectorAll('button').forEach(function (btn) {
        var on = +btn.dataset.r === (S.rate[key] || 0);
        btn.className = on ? 'on' : '';
        btn.disabled = isFuture;
        btn.setAttribute('aria-pressed', String(on));
        btn.setAttribute('aria-disabled', String(isFuture));
      });
    }

    function updateBody(dir) {
      noteEl.value = S.notes[key] || '';
      $('tw').disabled = !weekDiff;
      syncRatingButtons();
      if (dir && !gestures.prefersReducedMotion()) {
        noteEl.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: DUR_MED, easing: EASE });
      }
    }

    function translateDays(px) {
      daysEl.style.transform = px ? 'translateX(' + px + 'px)' : '';
    }

    function makeGhostDays(yy, nn) {
      var el = document.createElement('div');
      el.className = 'days';
      el.setAttribute('aria-hidden', 'true');
      el.style.cssText = 'position:absolute;left:0;top:0;width:100%;pointer-events:none';
      el.innerHTML = renderDayCards(yy, nn);
      daysWrap.appendChild(el);
      return el;
    }

    function neighborWeek(dir) {
      var nextW = weekNum + dir;
      var nextY = year;
      if (nextW < 1) {
        nextY = year - 1;
        nextW = dates.weeksInYear(nextY, S.mode, S.start);
      } else if (nextW > dates.weeksInYear(year, S.mode, S.start)) {
        nextY = year + 1;
        nextW = 1;
      }
      return [nextY, nextW];
    }

    function navigate(dir, offsetPx, targetTuple) {
      if (finishNav) finishNav();
      offsetPx = offsetPx || 0;
      var ghost = !targetTuple && preview && preview.dir === dir ? preview.el : null;
      if (preview && !ghost) preview.el.remove();
      preview = null;

      var target = targetTuple || neighborWeek(dir);
      year = target[0];
      weekNum = target[1];
      recompute();
      updateHeader(dir);
      updateBody(dir);
      gestures.haptic();

      if (gestures.prefersReducedMotion()) {
        if (ghost) ghost.remove();
        paintDays();
        translateDays(0);
        return;
      }

      var width = daysWrap.offsetWidth + 6;
      var kf = { duration: DUR_MED, easing: EASE, fill: 'forwards' };
      if (!ghost) ghost = makeGhostDays(year, weekNum);
      var anim = daysEl.animate(
        [{ transform: 'translateX(' + offsetPx + 'px)' }, { transform: 'translateX(' + (-dir * width) + 'px)' }],
        kf
      );
      ghost.animate(
        [{ transform: 'translateX(' + (dir * width + offsetPx) + 'px)' }, { transform: 'none' }],
        kf
      );
      translateDays(0);

      var complete = finishNav = function () {
        if (finishNav !== complete) return;
        finishNav = null;
        daysEl.getAnimations().forEach(function (a) { a.cancel(); });
        ghost.remove();
        paintDays();
      };
      anim.onfinish = complete;
    }

    overlay.h = {
      move: function (dx) {
        if (!dx) return;
        var dir = dx < 0 ? 1 : -1;
        var width = daysWrap.offsetWidth + 6;
        if (finishNav) finishNav();
        if (!preview || preview.dir !== dir) {
          if (preview) preview.el.remove();
          var next = neighborWeek(dir);
          preview = { dir: dir, el: makeGhostDays(next[0], next[1]) };
        }
        translateDays(dx);
        preview.el.style.transform = 'translateX(' + (dx + dir * width) + 'px)';
      },
      end: function (dx, vx) {
        var dir = Math.abs(dx) > 70
          ? (dx < 0 ? 1 : -1)
          : (Math.abs(vx) > 0.4 && Math.abs(dx) > 16 ? (vx < 0 ? 1 : -1) : 0);
        if (dir) return navigate(dir, dx);
        var width = daysWrap.offsetWidth + 6;
        var prev = preview;
        preview = null;
        translateDays(0);
        daysEl.animate([{ transform: 'translateX(' + dx + 'px)' }, { transform: 'none' }], { duration: DUR_MED, easing: EASE });
        if (prev) {
          prev.el.animate(
            [{ transform: 'translateX(' + (dx + prev.dir * width) + 'px)' }, { transform: 'translateX(' + (prev.dir * width) + 'px)' }],
            { duration: DUR_MED, easing: EASE, fill: 'forwards' }
          ).onfinish = function () { prev.el.remove(); };
        }
      }
    };

    overlay.addEventListener('input', function (e) {
      if (e.target.id === 'nt') setNote(key, e.target.value);
    });

    overlay.addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn || btn.disabled) return;
      if (btn.dataset.g === 't') {
        if (weekDiff) navigate(weekDiff < 0 ? 1 : -1, 0, currentWeekTuple());
        return;
      }
      if (btn.dataset.g !== undefined) {
        var dir = +btn.dataset.g;
        return dir ? navigate(dir) : overlay.shut(true, true);
      }
      if (btn.dataset.r) {
        if (weekDiff > 0) return;
        var val = +btn.dataset.r;
        if (S.rate[key] === val) delete S.rate[key];
        else S.rate[key] = val;
        store.saveNow();
        syncRatingButtons();
        syncWeek(key);
      }
    });

    overlay.key = function (e) {
      var target = e.target;
      if (target.tagName === 'TEXTAREA' || (target.tagName === 'BUTTON' && target.closest('#sg'))) return;
      if (e.key === 'ArrowRight') navigate(1);
      else if (e.key === 'ArrowLeft') navigate(-1);
    };

    recompute();
    updateHeader(0);
    updateBody(0);
  }

  function openSettingsSheet() {
    var pendingBackup = null;
    var confirmTimer = 0;

    function segHtml(id, label, opts, current) {
      return (
        '<div class="seg" id="' + id + '" role="group" aria-label="' + label + '">' +
        opts.map(function (pair) {
          var on = pair[0] == current;
          return '<button data-v="' + pair[0] + '" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '">' + pair[1] + '</button>';
        }).join('') +
        '</div>'
      );
    }

    var overlay = openSheet('<div class="hd"></div><div id="sb"></div>', 'set-title', function () {
      clearTimeout(confirmTimer);
    });
    var body = overlay.querySelector('#sb');

    function resetPendingRestore() {
      pendingBackup = null;
      clearTimeout(confirmTimer);
      var actions = body.querySelector('#rs-actions');
      if (actions) actions.innerHTML = '<button id="rs">Restore</button>';
    }

    function paint() {
      var preservedInput = body.querySelector('#im') ? body.querySelector('#im').value : '';
      var html =
        '<h3 id="set-title">Settings</h3>' +
        '<div class="q">Week numbering</div>' +
        segHtml('m', 'Week numbering', [['jan1', 'Jan 1 = Week 1'], ['iso', 'ISO 8601']], S.mode);

      if (S.mode === 'jan1') {
        html += '<div class="q">Week starts on</div>' + segHtml('s', 'Week starts on', [[0, 'Sunday'], [1, 'Monday']], S.start);
      }

      html +=
        '<div class="q">Theme</div>' +
        segHtml('t', 'Theme', [['auto', 'Auto'], ['dark', 'Dark'], ['light', 'Light']], S.theme) +
        '<div class="q">Season colours</div>' +
        segHtml('h', 'Season colours', [['auto', 'Auto'], ['n', 'Northern'], ['s', 'Southern']], S.hemi) +
        '<div class="hint">Every week is coloured by your hemisphere\'s season and day length. Auto: ' +
        (dates.AUTO_SOUTH ? 'Southern' : 'Northern') + '.</div>' +
        '<div class="q">Backup</div>' +
        '<div class="seg"><button id="bk">Copy my data</button></div>' +
        '<textarea id="im" aria-label="Backup data" style="margin-top:8px;min-height:64px" placeholder="Paste backup here">' +
        escapeHtml(preservedInput) +
        '</textarea>' +
        '<div class="seg" id="rs-actions" style="margin-top:8px"><button id="rs">Restore</button></div>';

      body.innerHTML = html;
      pendingBackup = null;
      clearTimeout(confirmTimer);
    }

    overlay.addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;
      var groupId = btn.parentNode.id;
      var inputEl = body.querySelector('#im');

      if (btn.dataset.v !== undefined) {
        var val = btn.dataset.v;
        var oldMode = S.mode;
        var oldStart = S.start;
        var changedCalendar = false;

        if (groupId === 'm') {
          if (S.mode === val) return;
          S.mode = val;
          viewYear = null;
          changedCalendar = true;
        } else if (groupId === 's') {
          if (S.start === +val) return;
          S.start = +val;
          viewYear = null;
          changedCalendar = true;
        } else if (groupId === 't') {
          if (S.theme === val) return;
          S.theme = val;
        } else if (groupId === 'h') {
          if (S.hemi === val) return;
          S.hemi = val;
        }

        store.remapEntries(oldMode, oldStart);
        colors.clearCache();
        store.saveNow();
        applyTheme();
        renderAll(changedCalendar);
        paint();
        return;
      }

      if (btn.id === 'bk') {
        var payload = store.exportBackup();
        var fallback = function () {
          inputEl.value = payload;
          inputEl.focus();
          inputEl.select();
          btn.textContent = 'Select & copy below';
        };
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(payload).then(function () {
              btn.textContent = 'Copied ✓';
            }, fallback);
          } else {
            fallback();
          }
        } catch (err) {
          fallback();
        }
        return;
      }

      if (btn.id === 'rs-cancel') {
        resetPendingRestore();
        return;
      }

      if (btn.id === 'rs-confirm' && pendingBackup) {
        var toRestore = pendingBackup;
        resetPendingRestore();
        store.applyBackup(toRestore);
        colors.clearCache();
        applyTheme();
        viewYear = null;
        renderAll(true);
        paint();
        var rsBtn = body.querySelector('#rs');
        if (rsBtn) rsBtn.textContent = 'Restored ✓';
        showToast('Backup restored (' + toRestore.noteCount + ' notes, ' + toRestore.rateCount + ' ratings).');
        return;
      }

      if (btn.id === 'rs') {
        try {
          var parsed = store.parseBackup(inputEl.value);
          if (store.hasExistingData()) {
            pendingBackup = parsed;
            var actions = body.querySelector('#rs-actions');
            actions.innerHTML =
              '<button id="rs-confirm" class="danger">Replace with ' + parsed.noteCount + ' notes &amp; ' + parsed.rateCount + ' ratings?</button>' +
              '<button id="rs-cancel">Cancel</button>';
            clearTimeout(confirmTimer);
            confirmTimer = setTimeout(resetPendingRestore, 7000);
          } else {
            store.applyBackup(parsed);
            colors.clearCache();
            applyTheme();
            viewYear = null;
            renderAll(true);
            paint();
            var doneBtn = body.querySelector('#rs');
            if (doneBtn) doneBtn.textContent = 'Restored ✓';
            showToast('Backup restored.');
          }
        } catch (err) {
          btn.textContent = 'Invalid data';
        }
      }
    });

    paint();
  }

  /* ---------- Global Input, Scrubber & Pager ---------- */
  function clearScrubHighlight() {
    clearTimeout(highlightTimer);
    if (ui.list) ui.list.classList.remove('scrub');
    [].forEach.call(document.querySelectorAll('.strip .h, .row.hl'), function (el) {
      el.classList.remove('h', 'hl');
    });
  }

  function bindGlobalEvents() {
    appEl.addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;
      var action = btn.dataset.a;
      if (btn.dataset.t !== undefined) return switchTab(+btn.dataset.t);
      if (action === 'set') return openSettingsSheet();
      if (action === 'py') {
        viewYear--;
        renderYearGrid(true);
        return animateYearShift(-1);
      }
      if (action === 'ny') {
        viewYear++;
        renderYearGrid(true);
        return animateYearShift(1);
      }
      if (action === 'ty') return jumpToToday();
      if (btn.dataset.w) openWeekSheet(+btn.dataset.y, +btn.dataset.w);
    });

    /* Year scrubber: highlight row under finger while gliding list to it */
    gestures.pan(appEl, {
      now: true,
      ok: function (e) { return !!e.target.closest('#st'); },
      mv: function (d, e) {
        if (!ui.strip || !ui.list) return;
        var count = ui.strip.children.length;
        var rect = ui.strip.getBoundingClientRect();
        var i = Math.min(count - 1, Math.max(0, Math.floor((e.clientX - rect.left) / rect.width * count)));
        if (i === scrubIndex) return;
        scrubIndex = i;
        clearScrubHighlight();
        ui.list.classList.add('scrub');
        ui.strip.children[i].classList.add('h');
        var row = ui.list.querySelectorAll('.row')[i];
        if (row) {
          row.classList.add('hl');
          gestures.glide(ui.list, gestures.centerTop(row, ui.list), 170);
        }
      },
      up: function () {
        scrubIndex = -1;
        if (ui.list) ui.list.classList.remove('scrub');
        var activeBar = ui.strip && ui.strip.querySelector('.h');
        if (activeBar) activeBar.classList.remove('h');
        highlightTimer = setTimeout(clearScrubHighlight, 700);
      }
    });

    /* Page pager with edge resistance */
    gestures.pan(appEl, {
      ok: function (e) {
        return !!e.target.closest('#pg') && !e.target.closest('#st') && !(e.pointerType === 'mouse' && e.target.closest('textarea'));
      },
      dir: function (dx, dy) { return Math.abs(dy) > Math.abs(dx) ? '' : 'x'; },
      go: function () {
        cancelAnimationFrame(pagerFrame);
        pagerBaseX = pagerX;
      },
      mv: function (d) { setPagerX(gestures.rubberband(pagerBaseX + d.dx, pagerWidth)); },
      up: function (d) {
        var next = Math.abs(d.vx) > 0.3 ? (d.vx < 0 ? 1 : 0) : (pagerX < -pagerWidth / 2 ? 1 : 0);
        switchTab(next);
      }
    });

    appEl.addEventListener('keydown', function (e) {
      var target = e.target;
      if (target.getAttribute && target.getAttribute('role') === 'tab' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        var nextTab = e.key === 'ArrowRight' ? 1 : 0;
        switchTab(nextTab);
        ui['t' + nextTab].focus();
      }
    });

    /* Flush debounced note saves before leaving or backgrounding */
    window.addEventListener('pagehide', function () { store.saveNow(); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) store.saveNow();
      else dayCheck();
    });

    /* Full multi-tab sync: notes, ratings, and settings */
    window.addEventListener('storage', function (e) {
      if (e.key !== store.STORAGE_KEY || !e.newValue) return;
      try {
        var diff = store.applyExternalSync(e.newValue);
        if (!diff) return;
        if (diff.appearanceChanged) {
          colors.clearCache();
          applyTheme();
        }
        if (diff.structureChanged) viewYear = null;
        if (!document.querySelector('.ov')) {
          renderAll(diff.structureChanged);
        }
      } catch (err) {}
    });

    /* rAF-throttled resize */
    window.addEventListener('resize', function () {
      if (resizeFrame) return;
      resizeFrame = requestAnimationFrame(function () {
        resizeFrame = 0;
        if (ui.pager) {
          pagerWidth = ui.pager.clientWidth || 1;
          setPagerX(-activeTab * pagerWidth);
          updateTodayButton();
        }
      });
    });
  }

  /* Roll over at midnight — never while user is typing or has a sheet open */
  function dayCheck() {
    var nextToday = dates.todayUtcMs();
    if (nextToday === todayMs) return;
    var focused = document.activeElement;
    if (document.querySelector('.ov') || (focused && focused.tagName === 'TEXTAREA')) return;
    todayMs = nextToday;
    viewYear = null;
    renderAll(true);
  }

  /* ---------- Boot ---------- */
  store.setSaveErrorHandler(function () {
    showToast('Could not save changes — device storage may be full or restricted.', 4500);
  });
  store.load();
  applyTheme();
  mountShell();
  renderAll(true);
  bindGlobalEvents();
  setInterval(dayCheck, 6e4);
})(window);
