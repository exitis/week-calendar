/*
 Unified pointer gesture & motion engine:
 - Shared Material 3 emphasized motion tokens (WC.motion) for synced transitions across the entire app
 - Direction lock, velocity, pointer capture, click suppression, pointercancel safety
 - Elastic rubberband overscroll physics and smooth scroll glide respecting prefers-reduced-motion
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};

  var MOTION = {
    EASE: 'cubic-bezier(0.22, 1, 0.36, 1)',
    DUR_FAST: 180,
    DUR_MED: 300,
    DUR_SLOW: 420
  };

  var reduceMotionQuery = typeof matchMedia === 'function'
    ? matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };

  var glideFrame = 0;

  function prefersReducedMotion() {
    return !!reduceMotionQuery.matches;
  }

  function haptic() {
    try {
      if (navigator.vibrate) navigator.vibrate(8);
    } catch (e) {}
  }

  /* Smooth asymptotic damping for rubberband overscroll (vertical or horizontal) */
  function resistance(delta, limit) {
    var max = limit || 56;
    var abs = Math.abs(delta);
    var sign = delta < 0 ? -1 : 1;
    return sign * (max * abs / (abs + max * 2));
  }

  function rubberband(x, maxWidth) {
    if (x > 0) return resistance(x, 56);
    if (x < -maxWidth) return -maxWidth + resistance(x + maxWidth, 56);
    return x;
  }

  /* Optical eye-level focal point (~35% from top, ~1.5 rows above geometric center) */
  function centerTop(row, listEl) {
    return row.offsetTop - (listEl.clientHeight - row.offsetHeight) * 0.35;
  }

  function glide(listEl, targetTop, durationMs) {
    cancelAnimationFrame(glideFrame);
    var clamped = Math.max(0, Math.min(targetTop, listEl.scrollHeight - listEl.clientHeight));
    if (prefersReducedMotion() || !durationMs) {
      listEl.scrollTop = clamped;
      return;
    }
    var from = listEl.scrollTop;
    var startTime = performance.now();
    (function step(now) {
      var k = Math.min(1, Math.max(0, now - startTime) / durationMs);
      listEl.scrollTop = from + (clamped - from) * (1 - Math.pow(1 - k, 4));
      if (k < 1) glideFrame = requestAnimationFrame(step);
    })(startTime);
  }

  /* One gesture engine for pager, year scrubber, and bottom sheets */
  function pan(el, cfg) {
    var active = null;
    var suppressClick = false;
    var suppressTimer = 0;

    function start(e, dx, dy) {
      active.mode = cfg.dir ? cfg.dir(dx, dy, active) : 'x';
      if (!active.mode) {
        active = null;
        return false;
      }
      active.lastY = e.clientY;
      active.startScrollTop = el.scrollTop || 0;
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      if (cfg.go) cfg.go(active);
      return true;
    }

    el.addEventListener('pointerdown', function () {
      suppressClick = false;
      if (suppressTimer) {
        clearTimeout(suppressTimer);
        suppressTimer = 0;
      }
    }, true);

    el.addEventListener('pointerdown', function (e) {
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button) || (cfg.ok && !cfg.ok(e))) {
        return;
      }
      active = {
        x: e.clientX,
        y: e.clientY,
        lastY: e.clientY,
        mode: '',
        dx: 0,
        dy: 0,
        points: [],
        id: e.pointerId
      };
      if (cfg.now && start(e, 0, 0)) {
        cfg.mv(active, e);
      }
    });

    el.addEventListener('pointermove', function (e) {
      if (!active || e.pointerId !== active.id) return;
      var dx = e.clientX - active.x;
      var dy = e.clientY - active.y;
      if (!active.mode) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        if (!start(e, dx, dy)) return;
      }
      active.dx = dx;
      active.dy = dy;
      active.points.push([e.timeStamp, e.clientX, e.clientY]);
      if (active.points.length > 5) active.points.shift();
      cfg.mv(active, e);
    });

    function finish(e) {
      if (!active || e.pointerId !== active.id) return;
      var gesture = active;
      active = null;
      if (!gesture.mode) return;
      suppressClick = true;
      suppressTimer = setTimeout(function () {
        suppressClick = false;
        suppressTimer = 0;
      }, 110);
      var pts = gesture.points;
      var last = pts.length - 1;
      var dt = last > 0 ? Math.max(1, pts[last][0] - pts[0][0]) : 1;
      gesture.vx = last > 0 ? (pts[last][1] - pts[0][1]) / dt : 0;
      gesture.vy = last > 0 ? (pts[last][2] - pts[0][2]) / dt : 0;
      cfg.up(gesture, e.type === 'pointercancel');
    }

    el.addEventListener('pointerup', finish);
    el.addEventListener('pointercancel', finish);
    el.addEventListener('click', function (e) {
      if (suppressClick) {
        suppressClick = false;
        e.stopPropagation();
        e.preventDefault();
      }
    }, true);
  }

  WC.motion = MOTION;
  WC.gestures = {
    prefersReducedMotion: prefersReducedMotion,
    haptic: haptic,
    resistance: resistance,
    rubberband: rubberband,
    centerTop: centerTop,
    glide: glide,
    pan: pan
  };
})(typeof window !== 'undefined' ? window : globalThis);
