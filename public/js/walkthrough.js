/*
 Visual, Live-UI 4-Step Spotlight Tour for Week Calendar.
 Strictly 4 steps highlighting real on-screen UI:
   1. All weeks calendar grid (#p0 .cal)
   2. Bottom timeline scrubber (#p0 .strip-track) with animated left-right slide demo
   3. Current week view (#p1 .wk-hero) — switches live to Current Week tab
   4. Live Season & Moon dial — opens the actual inline Season view inside #p1 and spotlights the wheel
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};
  var FOCUSABLE_SEL = 'button:not([disabled]), [tabindex]:not([tabindex="-1"])';

  var activeClose = null;

  function closeActive() {
    if (typeof activeClose === 'function') {
      activeClose();
      return true;
    }
    return false;
  }

  function scrubDemoMarkup() {
    return (
      '<div class="wt-scrub-demo" aria-hidden="true">' +
        '<div class="wt-sd-bars">' +
          '<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>' +
        '</div>' +
        '<span class="wt-sd-thumb"></span>' +
      '</div>'
    );
  }

  function wheelDemoMarkup(label) {
    return (
      '<div class="wt-wheel-demo" aria-hidden="true">' +
        '<span class="wt-wd-orb"></span>' +
        '<span>' + label + '</span>' +
      '</div>'
    );
  }

  function open(ctx) {
    if (activeClose) return;
    var store = WC.state;
    var gestures = WC.gestures;
    var i18n = WC.i18n;
    var t = i18n.t;
    var num = i18n.num;
    var M = WC.motion || { EASE: 'cubic-bezier(.22,1,.36,1)', DUR_FAST: 180, DUR_MED: 280 };

    var STEPS = [
      {
        tab: 0,
        openSeason: false,
        sel: '#p0 .cal',
        pad: 6,
        radius: 20,
        prefer: 'bottom',
        title: t('wt1Title'),
        desc: t('wt1Desc'),
        extraHtml: ''
      },
      {
        tab: 0,
        openSeason: false,
        sel: '#p0 .strip-track',
        pad: 8,
        radius: 14,
        prefer: 'top',
        title: t('wt2Title'),
        desc: t('wt2Desc'),
        extraHtml: scrubDemoMarkup()
      },
      {
        tab: 1,
        openSeason: false,
        sel: '#p1 .wk-hero',
        pad: 6,
        radius: 20,
        prefer: 'bottom',
        title: t('wt3Title'),
        desc: t('wt3Desc'),
        extraHtml: ''
      },
      {
        tab: 1,
        openSeason: true,
        sel: '#p1 .rh-drawer-card',
        pad: 6,
        radius: 18,
        prefer: 'bottom',
        title: t('wt4Title'),
        desc: t('wt4Desc'),
        extraHtml: wheelDemoMarkup(t('wtTapHint'))
      }
    ];

    var idx = 0;
    var closed = false;
    var prevFocus = document.activeElement;
    var posTimer = 0;
    var posTimer2 = 0;

    var ov = document.createElement('div');
    ov.className = 'wt-tour';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-labelledby', 'wt-title');
    ov.setAttribute('aria-describedby', 'wt-desc');
    ov.innerHTML =
      '<div class="wt-spot" id="wt-spot" aria-hidden="true"></div>' +
      '<div class="wt-pop" id="wt-pop" tabindex="-1">' +
        '<div class="wt-pop-head">' +
          '<div class="wt-head-left">' +
            '<div class="wt-dots" id="wt-dots" role="group" aria-label="' + t('wtProgAria') + '">' +
              STEPS.map(function () { return '<i role="presentation"></i>'; }).join('') +
            '</div>' +
            '<span class="wt-step-tag" id="wt-step-tag"></span>' +
          '</div>' +
          '<button type="button" class="wt-skip" id="wt-skip" aria-label="' + t('wtSkipAria') + '">' + t('wtSkip') + '</button>' +
        '</div>' +
        '<div class="wt-extra" id="wt-extra" hidden></div>' +
        '<h3 class="wt-title" id="wt-title"></h3>' +
        '<p class="wt-desc" id="wt-desc"></p>' +
        '<div class="wt-foot">' +
          '<button type="button" class="wt-btn" id="wt-prev" aria-label="' + t('wtBack') + '">' + t('wtBack') + '</button>' +
          '<button type="button" class="wt-btn primary" id="wt-next">' + t('wtNext') + '</button>' +
        '</div>' +
      '</div>';

    var spotEl = ov.querySelector('#wt-spot');
    var popEl = ov.querySelector('#wt-pop');
    var extraEl = ov.querySelector('#wt-extra');
    var titleEl = ov.querySelector('#wt-title');
    var descEl = ov.querySelector('#wt-desc');
    var stepTagEl = ov.querySelector('#wt-step-tag');
    var dots = ov.querySelectorAll('#wt-dots i');
    var prevBtn = ov.querySelector('#wt-prev');
    var nextBtn = ov.querySelector('#wt-next');
    var skipBtn = ov.querySelector('#wt-skip');

    function positionElements() {
      if (closed) return;
      var step = STEPS[idx];
      var vw = window.innerWidth || document.documentElement.clientWidth || 390;
      var vh = window.innerHeight || document.documentElement.clientHeight || 844;
      var target = document.querySelector(step.sel);
      var rect = target ? target.getBoundingClientRect() : null;

      if (!rect || rect.width < 10 || rect.height < 10) {
        rect = { left: 16, top: vh * 0.24, width: vw - 32, height: 180, right: vw - 16, bottom: vh * 0.24 + 180 };
      }

      var pad = step.pad || 6;
      var sLeft = Math.max(8, rect.left - pad);
      var sTop = Math.max(8, rect.top - pad);
      var sWidth = Math.min(vw - sLeft - 8, rect.width + pad * 2);
      var sHeight = Math.min(vh - sTop - 8, rect.height + pad * 2);
      if (step.sel === '#p0 .cal' && sHeight > vh * 0.46) {
        sHeight = Math.round(vh * 0.44);
      }

      spotEl.style.left = sLeft.toFixed(1) + 'px';
      spotEl.style.top = sTop.toFixed(1) + 'px';
      spotEl.style.width = sWidth.toFixed(1) + 'px';
      spotEl.style.height = sHeight.toFixed(1) + 'px';
      spotEl.style.borderRadius = (step.radius || 16) + 'px';

      var popW = Math.min(344, vw - 24);
      popEl.style.width = popW + 'px';
      popEl.style.left = ((vw - popW) / 2).toFixed(1) + 'px';

      var popH = popEl.offsetHeight || 168;
      var gap = 14;
      var spaceBelow = vh - (sTop + sHeight) - 16;
      var spaceAbove = sTop - 16;
      var topY;

      if (step.prefer === 'top' && spaceAbove >= popH + gap) {
        topY = sTop - popH - gap;
      } else if (step.prefer === 'bottom' && spaceBelow >= popH + gap) {
        topY = sTop + sHeight + gap;
      } else if (spaceBelow >= spaceAbove) {
        topY = Math.min(vh - popH - 14, sTop + sHeight + gap);
      } else {
        topY = Math.max(14, sTop - popH - gap);
      }
      topY = Math.max(14, Math.min(vh - popH - 14, topY));
      popEl.style.top = topY.toFixed(1) + 'px';
    }

    function ensureSeasonOpen() {
      if (WC.rhythmDetail && WC.rhythmDetail.isOpen && WC.rhythmDetail.isOpen()) return;
      var seaTile = document.querySelector('#p1 .rt-tile[data-rt="season"]');
      if (seaTile && WC.rhythmDetail && WC.rhythmDetail.openLens) {
        WC.rhythmDetail.openLens('season', seaTile._rhOpts || {}, seaTile);
      }
    }

    function renderStep(dir) {
      var step = STEPS[idx];
      if (typeof WC.switchTab === 'function') {
        WC.switchTab(step.tab, true);
      }

      if (step.openSeason) {
        ensureSeasonOpen();
      } else if (WC.rhythmDetail && WC.rhythmDetail.isOpen && WC.rhythmDetail.isOpen()) {
        WC.rhythmDetail.closeActive(true);
      }

      titleEl.textContent = step.title;
      descEl.textContent = step.desc;
      stepTagEl.textContent = num(idx + 1) + ' / ' + num(STEPS.length);
      if (step.extraHtml) {
        extraEl.innerHTML = step.extraHtml;
        extraEl.hidden = false;
      } else {
        extraEl.innerHTML = '';
        extraEl.hidden = true;
      }

      for (var i = 0; i < dots.length; i++) {
        dots[i].classList.toggle('on', i === idx);
        if (i === idx) dots[i].setAttribute('aria-current', 'step');
        else dots[i].removeAttribute('aria-current');
      }

      prevBtn.hidden = idx === 0;
      prevBtn.disabled = idx === 0;
      var isLast = idx === STEPS.length - 1;
      nextBtn.textContent = isLast ? t('wtStart') : t('wtNext');
      skipBtn.hidden = isLast;

      clearTimeout(posTimer);
      clearTimeout(posTimer2);
      requestAnimationFrame(function () {
        positionElements();
        posTimer = setTimeout(positionElements, 140);
        posTimer2 = setTimeout(positionElements, 320);
      });

      if (dir && !gestures.prefersReducedMotion()) {
        popEl.getAnimations().forEach(function (a) { a.cancel(); });
        popEl.animate(
          [{ opacity: 0.72, transform: 'translateY(' + (dir * 6) + 'px)' }, { opacity: 1, transform: 'none' }],
          { duration: 200, easing: M.EASE }
        );
      }
    }

    function go(nextIdx) {
      var clamped = Math.max(0, Math.min(STEPS.length - 1, nextIdx));
      if (clamped === idx) return;
      var dir = clamped > idx ? 1 : -1;
      idx = clamped;
      if (gestures && gestures.haptic) gestures.haptic();
      renderStep(dir);
    }

    function close(stayOnCurrentTab) {
      if (closed) return;
      closed = true;
      activeClose = null;
      clearTimeout(posTimer);
      clearTimeout(posTimer2);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', positionElements);
      if (WC.rhythmDetail && WC.rhythmDetail.isOpen && WC.rhythmDetail.isOpen()) {
        WC.rhythmDetail.closeActive();
      }
      if (store && store.data) {
        store.data.guideDone = 1;
        store.saveNow();
      }
      if (!stayOnCurrentTab && typeof WC.switchTab === 'function') {
        WC.switchTab(0, true);
      }
      if (prevFocus && prevFocus.focus && document.contains(prevFocus)) {
        prevFocus.focus({ preventScroll: true });
      }
      if (gestures.prefersReducedMotion()) {
        ov.remove();
        return;
      }
      ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: M.DUR_FAST, easing: M.EASE, fill: 'forwards' }).onfinish = function () {
        ov.remove();
      };
    }

    function onKey(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close(false);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (idx < STEPS.length - 1) go(idx + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (idx > 0) go(idx - 1);
      } else if (e.key === 'Tab') {
        var list = popEl.querySelectorAll(FOCUSABLE_SEL);
        if (!list.length) return;
        var first = list[0];
        var last = list[list.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === popEl)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    ov.addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn || btn.disabled) return;
      if (btn.id === 'wt-skip') return close(false);
      if (btn.id === 'wt-prev') return go(idx - 1);
      if (btn.id === 'wt-next') {
        if (idx === STEPS.length - 1) return close(true);
        return go(idx + 1);
      }
    });

    activeClose = function () { close(false); };
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', positionElements);
    document.body.appendChild(ov);
    renderStep(0);

    if (!gestures.prefersReducedMotion()) {
      ov.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: M.EASE });
    }
    popEl.focus({ preventScroll: true });
  }

  function maybeAutoShow(ctx) {
    var store = WC.state;
    if (!store || !store.data) return;
    if (store.data.guideDone === 1) return;
    if (store.hasExistingData && store.hasExistingData()) return;
    setTimeout(function () {
      if (activeClose) return;
      if (store && store.data && store.data.guideDone === 1) return;
      if (WC.sheet && WC.sheet.getActiveOverlay()) return;
      open(ctx);
    }, 520);
  }

  WC.walkthrough = {
    open: open,
    maybeAutoShow: maybeAutoShow,
    closeActive: closeActive,
    STEPS_COUNT: 4
  };
})(typeof window !== 'undefined' ? window : globalThis);
