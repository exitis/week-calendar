/*
 Unified Native-Feel Full-Height Modal Sheet Controller:
 - Opens expanded by default (92dvh) with clean bottom breathing room and primary × close button
 - Zero top drag-handle clutter; still supports smooth pull-down-to-dismiss from anywhere when
   scrolled to the top via direct touchstart/touchmove (passive: false) + mouse drag
 - Dynamic scroll-blur state (.scrolled on .sh-top) replaces hard divider lines with frosted depth
 - Solid ::after bottom apron prevents home-page bleed during elastic overscroll
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};
  var FOCUSABLE_SEL = 'button:not([disabled]), textarea:not([disabled]), [contenteditable="true"], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

  var activeOverlay = null;

  function getActiveOverlay() {
    return activeOverlay;
  }

  function rollText(el, val, dir) {
    if (!el) return;
    val = String(val);
    var cur = el.firstChild;
    if (!cur) {
      el.innerHTML = '<span class="v"></span>';
      cur = el.firstChild;
    }
    if (cur.textContent === val) return;
    var M = WC.motion;
    if (!dir || WC.gestures.prefersReducedMotion()) {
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
      [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(' + (-dir * 12) + 'px)' }],
      { duration: M.DUR_FAST, easing: M.EASE, fill: 'forwards' }
    ).onfinish = function () { ghost.remove(); };
    cur.animate(
      [{ opacity: 0, transform: 'translateX(' + (dir * 12) + 'px)' }, { opacity: 1, transform: 'none' }],
      { duration: M.DUR_MED, easing: M.EASE, fill: 'backwards' }
    );
  }

  function open(opts) {
    var appEl = opts.appEl;
    var gestures = WC.gestures;
    var store = WC.state;
    var M = WC.motion;

    [].forEach.call(document.querySelectorAll('.ov.closing'), function (el) { el.remove(); });
    if (activeOverlay) activeOverlay.shut(false, false);

    var overlay = document.createElement('div');
    overlay.className = 'ov';
    var topMarkup = '<div class="sh-top">' + (opts.headerHtml || '') + '</div>';
    var bodyMarkup = '<div class="sh-body">' + (opts.bodyHtml !== undefined ? opts.bodyHtml : (opts.html || '')) + '</div>';

    overlay.innerHTML =
      '<div class="ov-bg" aria-hidden="true"></div>' +
      '<div class="sh" role="dialog" aria-modal="true"' +
      (opts.labelId ? ' aria-labelledby="' + opts.labelId + '"' : '') +
      '>' + topMarkup + bodyMarkup + '</div>';

    var bgEl = overlay.querySelector('.ov-bg');
    var sheetEl = overlay.querySelector('.sh');
    var currentBgOpacity = 1;
    var SMOOTH_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
    var topEl = sheetEl.querySelector('.sh-top');
    var bodyEl = sheetEl.querySelector('.sh-body');
    var closed = false;
    var prevFocus = document.activeElement;
    activeOverlay = overlay;

    /* Frosted scroll-blur activates seamlessly as content scrolls under pinned header */
    function syncScrollBlur() {
      if (topEl) topEl.classList.toggle('scrolled', bodyEl.scrollTop > 4);
    }
    bodyEl.addEventListener('scroll', syncScrollBlur, { passive: true });

    function trapTab(e) {
      var list = sheetEl.querySelectorAll(FOCUSABLE_SEL);
      if (!list.length) return;
      var first = list[0];
      var last = list[list.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === sheetEl)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    function onKeyDown(e) {
      if (e.key === 'Escape') overlay.shut(true, true);
      else if (e.key === 'Tab') trapTab(e);
      else if (overlay.key) overlay.key(e);
    }

    function finalizeRemoval() {
      overlay.remove();
      if (opts.onAfterRemove) opts.onAfterRemove();
    }

    function onMouseMove(e) {
      if (drag) onDragMove(e.clientX, e.clientY, e);
    }
    function onMouseUp() {
      if (drag) onDragEnd(false);
    }

    overlay.shut = function (runCallback, animate) {
      if (closed) return;
      closed = true;
      if (activeOverlay === overlay) activeOverlay = null;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      store.saveNow();
      appEl.inert = false;
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKeyDown);
      overlay.classList.add('closing');
      overlay.style.pointerEvents = 'none';

      if (runCallback && opts.onClose) opts.onClose();
      if (prevFocus && prevFocus.focus && document.contains(prevFocus)) {
        prevFocus.focus({ preventScroll: true });
      }

      if (!animate || gestures.prefersReducedMotion()) {
        finalizeRemoval();
        return;
      }
      var curTransform = getComputedStyle(sheetEl).transform;
      var startTf = (curTransform && curTransform !== 'none') ? curTransform : 'translate3d(0,0,0)';
      var startBg = Math.max(0, Math.min(1, currentBgOpacity));
      var dur = (typeof animate === 'number') ? animate : 280;
      sheetEl.getAnimations().forEach(function (a) { a.cancel(); });
      bgEl.getAnimations().forEach(function (a) { a.cancel(); });
      sheetEl.style.transform = '';
      bgEl.style.opacity = '';
      var sheetAnim = sheetEl.animate(
        [{ transform: startTf }, { transform: 'translate3d(0,102%,0)' }],
        { duration: dur, easing: SMOOTH_OUT, fill: 'forwards' }
      );
      bgEl.animate(
        [{ opacity: startBg }, { opacity: 0 }],
        { duration: Math.max(180, dur - 20), easing: 'ease-out', fill: 'forwards' }
      );
      sheetAnim.onfinish = finalizeRemoval;
    };

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay || e.target === bgEl) overlay.shut(true, true);
    });

    /* Unified Touch + Mouse Gesture Driver (pull-down to dismiss + horizontal week swipe) */
    var drag = null;
    var suppressClickUntil = 0;

    function isEditableTarget(target) {
      var ed = target && target.closest('textarea, [contenteditable="true"], input');
      if (!ed) return false;
      return document.activeElement === ed || ed.scrollTop > 0 || ed.scrollHeight > ed.clientHeight + 2;
    }

    function onDragStart(x, y, target) {
      if (isEditableTarget(target)) return;
      var vw = window.innerWidth || document.documentElement.clientWidth || 0;
      drag = {
        x: x,
        y: y,
        onHeader: !!(target && target.closest('.sh-top')),
        edgeStart: vw > 0 && (x < 24 || x > vw - 24),
        mode: '',
        act: '',
        curY: 0,
        dx: 0,
        dy: 0,
        pts: [[performance.now(), x, y]]
      };
    }

    function onDragMove(x, y, e) {
      if (!drag) return;
      var dx = x - drag.x;
      var dy = y - drag.y;

      if (!drag.mode) {
        if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
        if (overlay.h && !drag.edgeStart && Math.abs(dx) > Math.abs(dy)) {
          drag.mode = 'x';
        } else {
          var canScroll = bodyEl.scrollHeight > bodyEl.clientHeight + 2;
          var atTop = bodyEl.scrollTop <= 1;
          var atBottom = bodyEl.scrollTop + bodyEl.clientHeight >= bodyEl.scrollHeight - 2;

          if (dy > 0) {
            if (!drag.onHeader && !atTop) {
              drag = null;
              return;
            }
            drag.mode = 'y';
            drag.act = 'down';
          } else {
            if (!drag.onHeader && canScroll && !atBottom) {
              drag = null;
              return;
            }
            drag.mode = 'y';
            drag.act = 'up';
          }
        }
      }

      if (e && e.cancelable) e.preventDefault();
      drag.dx = dx;
      drag.dy = dy;
      drag.pts.push([performance.now(), x, y]);
      if (drag.pts.length > 5) drag.pts.shift();

      if (drag.mode === 'x') {
        overlay.h.move(dx);
        return;
      }
      if (drag.act === 'up') {
        var pullUp = gestures.resistance(Math.min(0, dy), 28);
        drag.curY = pullUp;
        sheetEl.style.transform = 'translate3d(0,' + pullUp.toFixed(1) + 'px,0)';
        return;
      }
      /* Soft cushioned initial resistance before linear dismiss glide */
      var rawDown = Math.max(0, dy);
      var downY = rawDown <= 28 ? rawDown * 0.72 : (28 * 0.72) + (rawDown - 28);
      var h = Math.max(1, sheetEl.offsetHeight);
      drag.curY = downY;
      currentBgOpacity = Math.max(0, 1 - Math.min(1, downY / (h * 0.92)));
      sheetEl.style.transform = 'translate3d(0,' + downY.toFixed(1) + 'px,0)';
      bgEl.style.opacity = currentBgOpacity.toFixed(3);
    }

    function onDragEnd(cancelled) {
      if (!drag) return;
      var d = drag;
      drag = null;
      if (!d.mode) return;
      suppressClickUntil = Date.now() + 260;

      var pts = d.pts;
      var last = pts.length - 1;
      var dt = last > 0 ? Math.max(1, pts[last][0] - pts[0][0]) : 1;
      var vx = last > 0 ? (pts[last][1] - pts[0][1]) / dt : 0;
      var vy = last > 0 ? (pts[last][2] - pts[0][2]) / dt : 0;

      if (d.mode === 'x') {
        overlay.h.end(d.dx, vx, cancelled);
        return;
      }

      if (d.act === 'up') {
        var fromUp = d.curY || 0;
        sheetEl.style.transform = '';
        if (Math.abs(fromUp) > 1 && !gestures.prefersReducedMotion()) {
          sheetEl.animate(
            [{ transform: 'translate3d(0,' + fromUp.toFixed(1) + 'px,0)' }, { transform: 'translate3d(0,0,0)' }],
            { duration: 300, easing: SMOOTH_OUT }
          );
        }
        return;
      }

      if (!cancelled && (d.dy > 84 || vy > 0.42)) {
        var h = Math.max(1, sheetEl.offsetHeight);
        var remainRatio = Math.max(0.25, 1 - (d.curY / h));
        var speedFactor = Math.min(1, Math.max(0.55, 1 - Math.max(0, vy - 0.35) * 0.28));
        var closeDur = Math.round(Math.max(190, Math.min(290, 290 * remainRatio * speedFactor)));
        overlay.shut(true, closeDur);
        return;
      }
      var fromDown = d.curY || 0;
      var fromBg = currentBgOpacity;
      currentBgOpacity = 1;
      sheetEl.style.transform = '';
      bgEl.style.opacity = '';
      if (fromDown > 1 && !gestures.prefersReducedMotion()) {
        sheetEl.animate(
          [{ transform: 'translate3d(0,' + fromDown.toFixed(1) + 'px,0)' }, { transform: 'translate3d(0,0,0)' }],
          { duration: 300, easing: SMOOTH_OUT }
        );
        bgEl.animate(
          [{ opacity: fromBg }, { opacity: 1 }],
          { duration: 240, easing: 'ease-out' }
        );
      }
    }

    sheetEl.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      var t = e.touches[0];
      onDragStart(t.clientX, t.clientY, e.target);
    }, { passive: true });
    sheetEl.addEventListener('touchmove', function (e) {
      if (!drag || e.touches.length !== 1) return;
      var t = e.touches[0];
      onDragMove(t.clientX, t.clientY, e);
    }, { passive: false });
    sheetEl.addEventListener('touchend', function () { onDragEnd(false); }, { passive: true });
    sheetEl.addEventListener('touchcancel', function () { onDragEnd(true); }, { passive: true });

    sheetEl.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      onDragStart(e.clientX, e.clientY, e.target);
    });
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    sheetEl.addEventListener('click', function (e) {
      if (Date.now() < suppressClickUntil) {
        e.stopPropagation();
        e.preventDefault();
      }
    }, true);

    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    document.body.appendChild(overlay);
    appEl.inert = true;

    if (!gestures.prefersReducedMotion()) {
      bgEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
      sheetEl.animate(
        [{ transform: 'translate3d(0,100%,0)' }, { transform: 'translate3d(0,0,0)' }],
        { duration: 340, easing: SMOOTH_OUT }
      );
    }

    sheetEl.tabIndex = -1;
    sheetEl.focus({ preventScroll: true });
    return overlay;
  }

  WC.sheet = {
    open: open,
    rollText: rollText,
    getActiveOverlay: getActiveOverlay
  };
})(typeof window !== 'undefined' ? window : globalThis);
