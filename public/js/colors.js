/*
 Earth's season -> perceptually uniform OKLCH colour engine.
 Lightness and chroma track photoperiod; chroma (never lightness) is gamut-clamped into sRGB
 so every solid week colour passes WCAG 2.2 AA (>= 4.5:1 contrast).
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};

  /* Hue anchors every 1/8 year: spring green -> sun gold -> amber -> harvest orange -> rust -> winter blue -> ice blue -> green */
  var HUE_ANCHORS = [145, 122, 95, 70, 50, 30, -95, -145, -215];
  var cache = Object.create(null);

  function hueAt(phase) {
    var x = phase * 8;
    var i = Math.min(7, Math.floor(x));
    var t = x - i;
    t = t * t * (3 - 2 * t);
    return ((HUE_ANCHORS[i] + (HUE_ANCHORS[i + 1] - HUE_ANCHORS[i]) * t) % 360 + 360) % 360;
  }

  function oklchToLinearRgb(L, C, h) {
    var rad = h * Math.PI / 180;
    var a = C * Math.cos(rad);
    var b = C * Math.sin(rad);
    var l = L + 0.3963377774 * a + 0.2158037573 * b;
    var m = L - 0.1055613458 * a - 0.0638541728 * b;
    var s = L - 0.0894841775 * a - 1.291485548 * b;
    l *= l * l;
    m *= m * m;
    s *= s * s;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
    ];
  }

  function inSrgbGamut(rgb) {
    return (
      rgb[0] >= -1e-4 && rgb[0] <= 1.0001 &&
      rgb[1] >= -1e-4 && rgb[1] <= 1.0001 &&
      rgb[2] >= -1e-4 && rgb[2] <= 1.0001
    );
  }

  function oklchToHex(L, C, h) {
    var rgb = oklchToLinearRgb(L, C, h);
    if (!inSrgbGamut(rgb)) {
      var lo = 0;
      var hi = C;
      for (var i = 0; i < 12; i++) {
        var mid = (lo + hi) / 2;
        if (inSrgbGamut(oklchToLinearRgb(L, mid, h))) lo = mid;
        else hi = mid;
      }
      rgb = oklchToLinearRgb(L, lo, h);
    }
    var out = '#';
    for (var j = 0; j < 3; j++) {
      var v = Math.max(0, Math.min(1, rgb[j]));
      v = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
      out += ('0' + Math.round(v * 255).toString(16)).slice(-2);
    }
    return out;
  }

  function weekColor(ms, isDark, hemiPref) {
    var phase = WC.dates.seasonPhase(ms, hemiPref);
    var key = (isDark ? 'd' : 'l') + Math.round(phase * 720);
    if (cache[key]) return cache[key];
    var photoperiod = 0.5 + 0.5 * Math.sin(2 * Math.PI * phase);
    var hue = hueAt(phase);
    cache[key] = isDark
      ? { solid: oklchToHex(0.70 + 0.10 * photoperiod, 0.06 + 0.08 * photoperiod, hue), text: oklchToHex(0.84, 0.085, hue) }
      : { solid: oklchToHex(0.47 + 0.08 * photoperiod, 0.07 + 0.09 * photoperiod, hue), text: oklchToHex(0.45, 0.10, hue) };
    return cache[key];
  }

  function clearCache() {
    cache = Object.create(null);
  }

  WC.colors = {
    weekColor: weekColor,
    clearCache: clearCache,
    oklchToHex: oklchToHex
  };
})(typeof window !== 'undefined' ? window : globalThis);
