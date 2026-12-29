/*
 Calm, minimal, replayable 4-step walkthrough for Week Calendar.
 - Auto-shows once for brand-new users (zero existing notes/ratings & guideDone === 0)
 - Replayable anytime from Settings -> App Guide -> Show walkthrough
 - Supports swipe navigation (with 24px Android edge deadzone), circular Tab trap,
   Escape / Android Back dismissal, and prefers-reduced-motion.
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};
  var FOCUSABLE_SEL = 'button:not([disabled]), [tabindex]:not([tabindex="-1"])';
  var EDGE_DEADZONE_PX = 24;

  var STEPS = [
    {
      title: 'Your year in seasons',
      desc: 'Every week is coloured by seasonal rhythm. Solid badges mark lived weeks; soft tints mark upcoming ones. Dots show Purnima (full moon) and Amavasya (new moon).',
      visual:
        '<div class="wt-visual-row">' +
          '<span class="wt-wk-demo lived" aria-hidden="true">18</span>' +
          '<span class="wt-pill">Lived</span>' +
          '<span class="wt-wk-demo future" aria-hidden="true">34</span>' +
          '<span class="wt-pill">Upcoming</span>' +
        '</div>' +
        '<div class="wt-visual-row">' +
          '<span class="wt-pill"><i class="lun-dot full inline" aria-hidden="true"></i>Purnima</span>' +
          '<span class="wt-pill"><i class="lun-dot new inline" aria-hidden="true"></i>Amavasya</span>' +
        '</div>'
    },
    {
      title: 'Glide through the year',
      desc: 'Drag horizontally across the colour ribbon at the bottom to preview any week, month, and season — and jump there smoothly.',
      visual:
        '<div class="wt-ribbon" aria-hidden="true">' +
          '<i style="background:#3d6b99"></i>' +
          '<i style="background:#2f8572"></i>' +
          '<i style="background:#b86b35"></i>' +
          '<i class="cur" style="background:#1f6e7a"></i>' +
          '<i class="fut" style="background:#2f7fa3"></i>' +
          '<i class="fut" style="background:#5c588e"></i>' +
        '</div>' +
        '<div class="wt-pill">W1 – W52 season ribbon</div>'
    },
    {
      title: 'Press & hold to peek',
      desc: 'Long-press any week row to pop open a quick peek showing its date range, season, moon milestone, note preview, and instant rating.',
      visual:
        '<div class="wt-pill">Hold any row · ~0.4s</div>' +
        '<div class="wt-rate-demo" aria-hidden="true">' +
          '<span class="r1">Rough</span>' +
          '<span class="r2">Okay</span>' +
          '<span class="r3">Strong</span>' +
        '</div>'
    },
    {
      title: 'Write, rate & swipe',
      desc: 'Tap any week to open its detail sheet, capture rich focus notes (auto-saved privately on this device), swipe left/right between weeks, or pull down to close.',
      visual:
        '<div class="wt-visual-row">' +
          '<span class="wt-pill"><b>B</b> <i>I</i> <s>S</s> · Lists</span>' +
          '<span class="wt-pill">100% offline</span>' +
        '</div>' +
        '<div class="wt-pill">Replay anytime in Settings → App Guide</div>'
    }
  ];

  var activeClose = null;

  function closeActive() {
    if (typeof activeClose === 'function') {
      activeClose();
      return true;
    }
    return false;
  }

  function open(ctx) {
    if (activeClose) return;
    var store = WC.state;
    var gestures = WC.gestures;
    var M = WC.motion || { EASE: 'cubic-bezier(.2,0,0,1)', DUR_FAST: 180, DUR_MED: 300 };
    var idx = 0;
    var closed = false;
    var prevFocus = document.activeElement;
    var appEl = ctx && ctx.appEl ? ctx.appEl : document.getElementById('app');

    var ov = document.createElement('div');
    ov.className = 'wt-ov';
    ov.innerHTML =
      '<div class="wt-card" role="dialog" aria-modal="true" aria-labelledby="wt-title" aria-describedby="wt-desc" tabindex="-1">' +
        '<div class="wt-top">' +
          '<span class="wt-step-lbl" id="wt-step" aria-live="polite"></span>' +
          '<button type="button" class="wt-skip" id="wt-skip" aria-label="Skip walkthrough">Skip</button>' +
        '</div>' +
        '<div class="wt-stage" id="wt-stage" aria-hidden="true"></div>' +
        '<div class="wt-copy">' +
          '<h3 class="wt-title" id="wt-title"></h3>' +
          '<p class="wt-desc" id="wt-desc"></p>' +
        '</div>' +
        '<div class="wt-dots" id="wt-dots" role="presentation" aria-hidden="true">' +
          STEPS.map(function () { return '<i></i>'; }).join('') +
        '</div>' +
        '<div class="wt-foot">' +
          '<button type="button" class="wt-btn" id="wt-prev" aria-label="Previous step">Back</button>' +
          '<button type="button" class="wt-btn primary" id="wt-next">Next</button>' +
        '</div>' +
      '</div>';

    var cardEl = ov.querySelector('.wt-card');
    var stepEl = ov.querySelector('#wt-step');
    var stageEl = ov.querySelector('#wt-stage');
    var titleEl = ov.querySelector('#wt-title');
    var descEl = ov.querySelector('#wt-desc');
    var dots = ov.querySelectorAll('#wt-dots i');
    var prevBtn = ov.querySelector('#wt-prev');
    var nextBtn = ov.querySelector('#wt-next');
    var skipBtn = ov.querySelector('#wt-skip');

    function render(dir) {
      var step = STEPS[idx];
      stepEl.textContent = 'Step ' + (idx + 1) + ' of ' + STEPS.length;
      stageEl.innerHTML = step.visual;
      titleEl.textContent = step.title;
      descEl.textContent = step.desc;
      for (var i = 0; i < dots.length; i++) {
        dots[i].classList.toggle('on', i === idx);
      }
      prevBtn.disabled = idx === 0;
      var isLast = idx === STEPS.length - 1;
      nextBtn.textContent = isLast ? 'Get started' : 'Next';
      nextBtn.setAttribute('aria-label', isLast ? 'Finish walkthrough' : 'Next step');
      skipBtn.hidden = isLast;

      if (dir && !gestures.prefersReducedMotion()) {
        [stageEl, titleEl, descEl].forEach(function (el) {
          el.getAnimations().forEach(function (a) { a.cancel(); });
          el.animate(
            [
              { opacity: 0.35, transform: 'translateX(' + (dir * 14) + 'px)' },
              { opacity: 1, transform: 'none' }
            ],
            { duration: M.DUR_MED, easing: M.EASE }
          );
        });
      }
    }

    function go(nextIdx) {
      var clamped = Math.max(0, Math.min(STEPS.length - 1, nextIdx));
      if (clamped === idx) return;
      var dir = clamped > idx ? 1 : -1;
      idx = clamped;
      if (gestures && gestures.haptic) gestures.haptic();
      render(dir);
    }

    function close() {
      if (closed) return;
      closed = true;
      activeClose = null;
      document.removeEventListener('keydown', onKey, true);
      if (appEl) appEl.inert = false;
      if (store && store.data) {
        store.data.guideDone = 1;
        store.saveNow();
      }
      if (prevFocus && prevFocus.focus && document.contains(prevFocus)) {
        prevFocus.focus({ preventScroll: true });
      }
      if (gestures.prefersReducedMotion()) {
        ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: M.DUR_FAST, easing: 'ease-out', fill: 'forwards' }).onfinish = function () {
          ov.remove();
        };
        return;
      }
      ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: M.DUR_FAST, easing: M.EASE, fill: 'forwards' }).onfinish = function () {
        ov.remove();
      };
      cardEl.animate(
        [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'translateY(10px) scale(.97)' }],
        { duration: M.DUR_FAST, easing: M.EASE, fill: 'forwards' }
      );
    }

    function onKey(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (idx < STEPS.length - 1) go(idx + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (idx > 0) go(idx - 1);
      } else if (e.key === 'Tab') {
        var list = cardEl.querySelectorAll(FOCUSABLE_SEL);
        if (!list.length) return;
        var first = list[0];
        var last = list[list.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === cardEl)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    ov.addEventListener('click', function (e) {
      if (e.target === ov) return close();
      var btn = e.target.closest('button');
      if (!btn || btn.disabled) return;
      if (btn.id === 'wt-skip') return close();
      if (btn.id === 'wt-prev') return go(idx - 1);
      if (btn.id === 'wt-next') {
        if (idx === STEPS.length - 1) return close();
        return go(idx + 1);
      }
    });

    /* Horizontal swipe between steps (excluding Android 24px edge zone) */
    if (gestures && gestures.pan) {
      gestures.pan(cardEl, {
        ok: function (e) {
          var vw = window.innerWidth || document.documentElement.clientWidth || 0;
          if (e.pointerType === 'touch' && vw > 0 &&
              (e.clientX < EDGE_DEADZONE_PX || e.clientX > vw - EDGE_DEADZONE_PX)) return false;
          return true;
        },
        dir: function (dx, dy) { return Math.abs(dx) > Math.abs(dy) ? 'x' : ''; },
        mv: function () {},
        up: function (d, cancelled) {
          if (cancelled) return;
          if (d.dx < -48 || (d.vx < -0.35 && d.dx < -16)) {
            if (idx < STEPS.length - 1) go(idx + 1);
          } else if (d.dx > 48 || (d.vx > 0.35 && d.dx > 16)) {
            if (idx > 0) go(idx - 1);
          }
        }
      });
    }

    activeClose = close;
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(ov);
    if (appEl) appEl.inert = true;
    render(0);

    if (!gestures.prefersReducedMotion()) {
      ov.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: M.EASE });
      cardEl.animate(
        [{ opacity: 0, transform: 'translateY(14px) scale(.96)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }],
        { duration: 260, easing: M.EASE }
      );
    }

    cardEl.focus({ preventScroll: true });
  }

  function maybeAutoShow(ctx) {
    var store = WC.state;
    if (!store || !store.data) return;
    if (store.data.guideDone === 1) return;
    if (store.hasExistingData && store.hasExistingData()) return;
    setTimeout(function () {
      if (activeClose) return;
      if (WC.sheet && WC.sheet.getActiveOverlay()) return;
      open(ctx);
    }, 450);
  }

  WC.walkthrough = {
    open: open,
    maybeAutoShow: maybeAutoShow,
    closeActive: closeActive,
    STEPS_COUNT: STEPS.length
  };
})(typeof window !== 'undefined' ? window : globalThis);
