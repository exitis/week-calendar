/*
 Unified Week Inspector & Editor Sheet:
 - Shares the exact same visual card architecture (.wk-hero, .wk-badge, .days, .wk-rhythm,
   Rating bar, Rich auto-save Notes) as the Current Week tab for 100% visual consistency
 - Clean pinned header with featherweight prev/next chevrons, subtle "Today" jump when away,
   and primary circular × close button (no redundant Done bar)
 - Prominent relative-time chip ("3 weeks ago" / "This week" / "In 2 weeks") inside Hero Card
 - Opens expanded by default via WC.sheet with smooth swipe navigation & frosted scroll blur
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};

  var CHEV_PREV = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>';
  var CHEV_NEXT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>';
  var ICON_CLOSE = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>';

  function open(year, weekNum, ctx) {
    var dates = WC.dates;
    var lunar = WC.lunar;
    var store = WC.state;
    var gestures = WC.gestures;
    var sheet = WC.sheet;
    var M = WC.motion;
    var S = store.data;

    var initYear = year;
    var initWeek = weekNum;
    var key = '';
    var weekDiff = 0;
    var preview = null;
    var finishNav = null;

    var overlay = sheet.open({
      appEl: ctx.appEl,
      labelId: 'wk-title',
      headerHtml:
        '<div class="wk-bar">' +
          '<div class="wk-nav">' +
            '<button class="wk-arrow" id="wk-prev" data-g="-1" aria-label="Previous week">' + CHEV_PREV + '</button>' +
            '<h3 id="wk-title">Week <span class="tk" id="tn"></span></h3>' +
            '<button class="wk-arrow" id="wk-next" data-g="1" aria-label="Next week">' + CHEV_NEXT + '</button>' +
          '</div>' +
          '<div class="wk-actions">' +
            '<button class="wk-jump" id="tw" data-g="t">This week</button>' +
            '<button class="sh-x" data-g="0" aria-label="Close week details">' + ICON_CLOSE + '</button>' +
          '</div>' +
        '</div>',
      bodyHtml:
        '<div class="wk">' +
          '<div class="wk-hero" id="wk-hero">' +
            '<div class="wk-hero-top">' +
              '<div class="wk-hero-meta">' +
                '<span class="wk-rel" id="cp"></span>' +
                '<b class="wk-dates" id="wk-dates"></b>' +
              '</div>' +
              '<div class="wk-badge" id="wk-badge"><span>Week</span><strong id="wk-bn"></strong></div>' +
            '</div>' +
            '<div class="dw"><div class="days" id="dy">' + ctx.renderDayCards(year, weekNum) + '</div></div>' +
            '<div id="wk-rhythm"></div>' +
          '</div>' +
          '<div class="wk-body" id="wk-body">' +
            '<div class="wk-rate-block">' +
              '<div class="q wk-q-first" id="wk-rq">Rate this week</div>' +
              '<p class="wk-rate-hint" id="wk-rq-hint"></p>' +
              '<div class="seg wk-rate-seg" id="sg" role="group" aria-label="Week rating" aria-describedby="wk-rq-hint">' +
              '<button data-r="1">Rough</button>' +
              '<button data-r="2">Okay</button>' +
              '<button data-r="3">Strong</button>' +
              '</div>' +
            '</div>' +
            '<div class="q">Notes</div>' +
            WC.richNote.renderHtml('nt', 'What matters most this week? Capture your focus, small wins, or reflections…', '') +
          '</div>' +
        '</div>',
      onClose: function () {
        store.saveNow();
        if (year !== initYear || weekNum !== initWeek) ctx.revealWeek(year, weekNum);
      },
      onAfterRemove: ctx.onSheetRemoved
    });

    var $ = function (id) { return overlay.querySelector('#' + id); };
    var daysEl = $('dy');
    var daysWrap = daysEl.parentNode;
    var noteEl = $('nt');
    var ratingSeg = $('sg');
    var bodyWrap = $('wk-body');
    var prevBtn = $('wk-prev');
    var nextBtn = $('wk-next');
    var jumpBtn = $('tw');
    var relEl = $('cp');
    var datesEl = $('wk-dates');
    var badgeEl = $('wk-badge');
    var badgeNumEl = $('wk-bn');
    var rhythmEl = $('wk-rhythm');
    var rqEl = $('wk-rq');
    var rqHintEl = $('wk-rq-hint');

    function recompute() {
      key = year + '-' + weekNum;
      var cur = ctx.currentWeekTuple();
      weekDiff = Math.round((ctx.weekStartMs(year, weekNum) - ctx.weekStartMs(cur[0], cur[1])) / dates.WEEK_MS);
    }

    function canStep(dir) {
      if (dir < 0 && year <= dates.MIN_YEAR && weekNum <= 1) return false;
      if (dir > 0 && year >= dates.MAX_YEAR && weekNum >= dates.weeksInYear(year, S.mode, S.start)) return false;
      return true;
    }

    function syncSlideFade(el, dir, dist) {
      if (!el || !dir || gestures.prefersReducedMotion()) return;
      el.getAnimations().forEach(function (a) { a.cancel(); });
      el.animate(
        [
          { opacity: 0.35, transform: 'translateX(' + (dir * dist) + 'px)' },
          { opacity: 1, transform: 'none' }
        ],
        { duration: M.DUR_MED, easing: M.EASE }
      );
    }



    function updateHeader(dir) {
      var start = ctx.weekStartMs(year, weekNum);
      var end = start + 6 * dates.DAY_MS;
      var mid = start + 3 * dates.DAY_MS;
      var col = ctx.weekColorFor(mid);
      var season = dates.seasonInfo(mid, S.hemi);
      var totalWeeks = dates.weeksInYear(year, S.mode, S.start);

      sheet.rollText($('tn'), weekNum, dir);
      var heroEl = $('wk-hero');
      if (heroEl) heroEl.style.setProperty('--s', col.solid);
      if (badgeEl) badgeEl.style.setProperty('--s', col.solid);
      if (badgeNumEl) badgeNumEl.textContent = String(weekNum);

      if (relEl) {
        relEl.textContent = dates.relativeWeekLabel(weekDiff);
        relEl.classList.toggle('now', weekDiff === 0);
      }

      if (datesEl) {
        var rangeText = dates.formatShortDate(start) + ' – ' + dates.formatShortDate(end) + ', ' + year;
        datesEl.textContent = rangeText;
        syncSlideFade(datesEl, dir, 10);
      }

      if (rhythmEl) {
        var mMain = '', mSub = '', mKind = 'waxing', mBadge = '';
        var mIllum = null;
        var mEl = null;
        if (S.lunar && lunar) {
          var sum = lunar.weekSummary(start);
          var midLun = lunar.dayInfo(mid);
          if (sum.event === 'full') {
            mKind = 'full';
            mBadge = 'Full Moon';
            mMain = 'Purnima · ' + sum.dayLabel;
            mSub = '100% illuminated';
            mIllum = 100;
          } else if (sum.event === 'new') {
            mKind = 'new';
            mBadge = 'New Moon';
            mMain = 'Amavasya · ' + sum.dayLabel;
            mSub = 'Dark moon night';
            mIllum = 0;
          } else if (weekDiff === 0 && lunar.liveInfo) {
            var live = lunar.liveInfo(dates.todayUtcMs());
            mKind = live.paksha === 'Shukla' ? 'waxing' : 'waning';
            mBadge = 'Tithi ' + live.pakshaDay + '/15';
            mMain = live.label;
            mSub = 'Today · ' + (live.paksha === 'Shukla' ? 'Waxing' : 'Waning') + ' · ' + live.illum + '% lit';
            mIllum = live.illum;
            mEl = lunar.elongationAt(Date.now());
          } else {
            var isShukla = midLun.paksha === 'Shukla';
            mKind = isShukla ? 'waxing' : 'waning';
            mBadge = isShukla ? 'Shukla' : 'Krishna';
            mMain = isShukla ? 'Waxing Moon' : 'Waning Moon';
            mSub = isShukla ? 'Growing toward Purnima' : 'Waning toward Amavasya';
            mIllum = midLun.illum;
            mEl = lunar.elongationAt(mid);
          }
        }
        rhythmEl.innerHTML = ctx.renderRhythmTiles({
          color: col.solid,
          seasonName: season.name,
          seasonSub: 'Week ' + weekNum + ' of ' + totalWeeks,
          moonKind: mKind,
          moonBadge: mBadge,
          moonMain: mMain,
          moonSub: mSub
        });
        if (WC.rhythmDetail && WC.rhythmDetail.bindTiles) {
          WC.rhythmDetail.bindTiles(rhythmEl, ctx.rhythmDetailOpts(
            mid,
            season.name,
            'Week ' + weekNum + ' of ' + totalWeeks,
            mMain,
            mSub,
            mIllum,
            mEl
          ));
        }
        syncSlideFade(rhythmEl, dir, 12);
      }

      if (rqEl) rqEl.textContent = 'Rate this week';
      if (rqHintEl) {
        rqHintEl.textContent = weekDiff > 0
          ? 'Ratings unlock when this week arrives on your calendar.'
          : 'One tap for the whole week — Rough, Okay, or Strong.';
      }
      if (jumpBtn) jumpBtn.hidden = weekDiff === 0;
      prevBtn.disabled = !canStep(-1);
      nextBtn.disabled = !canStep(1);
    }

    function paintDays() {
      daysEl.innerHTML = ctx.renderDayCards(year, weekNum);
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
      var clean = WC.richNote.sanitize(S.notes[key] || '');
      noteEl.innerHTML = clean;
      noteEl.setAttribute('data-ph', 'What matters most in Week ' + weekNum + '? Capture your focus, small wins, or reflections…');
      WC.richNote.updateStatus($('nt-st'), WC.richNote.textFromCleanHtml(clean), false);
      syncRatingButtons();
      syncSlideFade(bodyWrap, dir, 14);
    }

    function translateDays(px) {
      daysEl.style.transform = px ? 'translateX(' + px + 'px)' : '';
    }

    function makeGhostDays(yy, nn) {
      var el = document.createElement('div');
      el.className = 'days';
      el.setAttribute('aria-hidden', 'true');
      el.style.cssText = 'position:absolute;left:0;top:0;width:100%;pointer-events:none';
      el.innerHTML = ctx.renderDayCards(yy, nn);
      daysWrap.appendChild(el);
      return el;
    }

    function neighborWeek(dir) {
      var nextW = weekNum + dir;
      var nextY = year;
      if (nextW < 1) {
        if (year <= dates.MIN_YEAR) return null;
        nextY = year - 1;
        nextW = dates.weeksInYear(nextY, S.mode, S.start);
      } else if (nextW > dates.weeksInYear(year, S.mode, S.start)) {
        if (year >= dates.MAX_YEAR) return null;
        nextY = year + 1;
        nextW = 1;
      }
      return [nextY, nextW];
    }

    function navigate(dir, offsetPx, targetTuple) {
      store.saveNow();
      if (finishNav) finishNav();
      offsetPx = offsetPx || 0;
      var target = targetTuple || neighborWeek(dir);
      if (!target) return;

      var ghost = !targetTuple && preview && preview.dir === dir ? preview.el : null;
      if (preview && !ghost) preview.el.remove();
      preview = null;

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

      var width = daysWrap.offsetWidth + 8;
      var kf = { duration: M.DUR_MED, easing: M.EASE, fill: 'forwards' };
      if (!ghost) ghost = makeGhostDays(year, weekNum);
      var anim = daysEl.animate(
        [{ transform: 'translateX(' + offsetPx + 'px)', opacity: 1 }, { transform: 'translateX(' + (-dir * width) + 'px)', opacity: 0.4 }],
        kf
      );
      ghost.animate(
        [{ transform: 'translateX(' + (dir * width + offsetPx) + 'px)', opacity: 0.4 }, { transform: 'none', opacity: 1 }],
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

    overlay.syncFromState = function () {
      var clean = WC.richNote.sanitize(S.notes[key] || '');
      if (document.activeElement !== noteEl) noteEl.innerHTML = clean;
      WC.richNote.updateStatus($('nt-st'), WC.richNote.textFromCleanHtml(clean), false);
      syncRatingButtons();
      updateHeader(0);
      paintDays();
    };

    overlay.h = {
      move: function (dx) {
        if (!dx) return;
        var dir = dx < 0 ? 1 : -1;
        if (!canStep(dir)) {
          translateDays(gestures.resistance(dx, 32));
          return;
        }
        var width = daysWrap.offsetWidth + 8;
        if (finishNav) finishNav();
        if (!preview || preview.dir !== dir) {
          if (preview) preview.el.remove();
          var next = neighborWeek(dir);
          if (!next) return;
          preview = { dir: dir, el: makeGhostDays(next[0], next[1]) };
        }
        translateDays(dx);
        preview.el.style.transform = 'translateX(' + (dx + dir * width) + 'px)';
      },
      end: function (dx, vx, cancelled) {
        var dir = cancelled ? 0 : (
          Math.abs(dx) > 68
            ? (dx < 0 ? 1 : -1)
            : (Math.abs(vx) > 0.38 && Math.abs(dx) > 16 ? (vx < 0 ? 1 : -1) : 0)
        );
        if (dir && canStep(dir)) return navigate(dir, dx);

        var width = daysWrap.offsetWidth + 8;
        var prev = preview;
        preview = null;
        translateDays(0);
        if (gestures.prefersReducedMotion()) {
          if (prev) prev.el.remove();
          return;
        }
        var snapAnim = daysEl.animate(
          [{ transform: 'translateX(' + dx + 'px)' }, { transform: 'none' }],
          { duration: M.DUR_MED, easing: M.EASE }
        );
        if (prev) {
          prev.el.animate(
            [{ transform: 'translateX(' + (dx + prev.dir * width) + 'px)' }, { transform: 'translateX(' + (prev.dir * width) + 'px)' }],
            { duration: M.DUR_MED, easing: M.EASE, fill: 'forwards' }
          );
        }
        var completeSnap = finishNav = function () {
          if (finishNav !== completeSnap) return;
          finishNav = null;
          daysEl.getAnimations().forEach(function (a) { a.cancel(); });
          if (prev) prev.el.remove();
        };
        snapAnim.onfinish = completeSnap;
      }
    };

    WC.richNote.bind(noteEl, $('nt-st'), function (val, plain) { ctx.setNote(key, val, plain, true); }, null, false, function () { return 'Week ' + weekNum + ' · Notes'; }, function () { return S.notes[key] || ''; });

    overlay.addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn || btn.disabled) return;
      if (btn.dataset.g === 't') {
        if (weekDiff) navigate(weekDiff < 0 ? 1 : -1, 0, ctx.currentWeekTuple());
        return;
      }
      if (btn.dataset.g !== undefined) {
        var dir = +btn.dataset.g;
        return dir ? navigate(dir) : overlay.shut(true, true);
      }
      if (btn.dataset.r) {
        if (weekDiff > 0) return;
        ctx.toggleRating(key, +btn.dataset.r);
        syncRatingButtons();
      }
    });

    overlay.key = function (e) {
      var target = e.target;
      if (target.tagName === 'TEXTAREA' || target.isContentEditable || (target.tagName === 'BUTTON' && target.closest('#sg'))) return;
      if (e.key === 'ArrowRight') navigate(1);
      else if (e.key === 'ArrowLeft') navigate(-1);
    };

    recompute();
    updateHeader(0);
    updateBody(0);
    return overlay;
  }

  WC.weekSheet = { open: open };
})(typeof window !== 'undefined' ? window : globalThis);
