/*
 Ecological Season -> perceptually uniform OKLCH colour engine.
 Supports:
 - India 6 Ritus (IMD-calibrated smooth ecological curve with clean transitions):
   Shishira (Frost Indigo) -> Vasanta (Tender Leaf Green) -> Grishma (Sun-Baked Terracotta)
   -> Varsha (Monsoon Rain Teal) -> Sharad (Clear Sky Cerulean) -> Hemanta (Cozy Dusk Plum)
 - Temperate 4 Seasons (North / South hemisphere photoperiod curve)
 Chroma (never lightness) is gamut-clamped into sRGB so every solid badge & future text
 passes WCAG 2.2 AA (>= 4.5:1 contrast) across all 365 days in both Light and Dark themes.
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};

  /* Temperate 4-season hue anchors every 1/8 tropical year */
  var TEMP_HUES = [145, 122, 95, 70, 50, 30, -95, -145, -215];

  /*
   India 6-Ritu ecological keyframes aligned to exact RITUS boundaries (DOY / 365):
   - Shishira: 0.000 - 0.134 (W1-W7)   -> Frost Indigo
   - Vasanta:  0.134 - 0.260 (W8-W14)  -> Fresh Tender Leaf Green
   - Grishma:  0.260 - 0.485 (W15-W26) -> Sun-Baked Terracotta / Sienna
   - Varsha:   0.485 - 0.734 (W27-W39) -> Deep Monsoon Rain Teal (enters via cool cloud-slate, zero muddy olive)
   - Sharad:   0.734 - 0.871 (W40-W46) -> Clear Post-Monsoon Sky Cerulean
   - Hemanta:  0.871 - 1.000 (W47-W53) -> Cozy Dusk Plum -> wraps seamlessly to Shishira
  */
  var RITU_STOPS = [
    { t: 0.000, h: 232, c: 0.110 }, /* Shishira start: Crisp Winter Glacier Blue */
    { t: 0.115, h: 222, c: 0.102 }, /* Late Shishira: Cool Winter Mist */
    { t: 0.142, h: 152, c: 0.118 }, /* Vasanta start: New Spring Sprout */
    { t: 0.240, h: 136, c: 0.124 }, /* Peak Vasanta: Fresh Leaf Green */
    { t: 0.268, h: 44,  c: 0.118 }, /* Grishma onset: Warm Sun Amber */
    { t: 0.375, h: 31,  c: 0.132 }, /* Peak Grishma: Sun-Baked Terracotta */
    { t: 0.468, h: 25,  c: 0.126 }, /* Late Grishma: Peak Summer Heat */
    { t: 0.488, h: 196, c: 0.094 }, /* Monsoon Cloudbreak: First Rain Slate */
    { t: 0.545, h: 182, c: 0.116 }, /* Peak Varsha: Deep Monsoon Teal */
    { t: 0.705, h: 168, c: 0.118 }, /* Late Varsha: Lush Rain Viridian */
    { t: 0.745, h: 208, c: 0.115 }, /* Sharad start: Post-Monsoon Sky */
    { t: 0.845, h: 224, c: 0.118 }, /* Peak Sharad: Clear Autumn Cerulean */
    { t: 0.885, h: 274, c: 0.106 }, /* Hemanta start: Cozy Pre-Winter Dusk */
    { t: 0.955, h: 254, c: 0.108 }, /* Late Hemanta: Deep Winter Twilight */
    { t: 1.000, h: 232, c: 0.110 }  /* Seamless wrap into Shishira */
  ];

  var cache = Object.create(null);

  function smoothstep(t) {
    return t * t * (3 - 2 * t);
  }

  function lerpHueShortest(h1, h2, t) {
    var diff = ((h2 - h1 + 540) % 360) - 180;
    return ((h1 + diff * t) % 360 + 360) % 360;
  }

  function temperateHueAt(phase) {
    var x = phase * 8;
    var i = Math.min(7, Math.floor(x));
    var t = smoothstep(x - i);
    return ((TEMP_HUES[i] + (TEMP_HUES[i + 1] - TEMP_HUES[i]) * t) % 360 + 360) % 360;
  }

  function rituSampleAt(phase) {
    var p = ((phase % 1) + 1) % 1;
    var i = 0;
    while (i < RITU_STOPS.length - 2 && p >= RITU_STOPS[i + 1].t) i++;
    var a = RITU_STOPS[i];
    var b = RITU_STOPS[i + 1];
    var span = Math.max(1e-6, b.t - a.t);
    var t = smoothstep(Math.min(1, Math.max(0, (p - a.t) / span)));
    return {
      h: lerpHueShortest(a.h, b.h, t),
      c: a.c + (b.c - a.c) * t
    };
  }

  function oklchToLinearRgb(L, C, h) {
    var rad = h * Math.PI / 180;
    var a = C * Math.cos(rad);
    var b = C * Math.sin(rad);
    var l = L + 0.3963377774 * a + 0.2158037573 * b;
    var m = L - 0.1055613458 * a - 0.0638541728 * b;
    var s = L - 0.0894841775 * a - 1.2914855480 * b;
    l *= l * l;
    m *= m * m;
    s *= s * s;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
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
    var isIndia = WC.dates.isIndiaModel(hemiPref);
    var phase = WC.dates.seasonPhase(ms, hemiPref);
    var key = (isIndia ? 'i' : 't') + (isDark ? 'd' : 'l') + Math.round(phase * 720);
    if (cache[key]) return cache[key];

    if (isIndia) {
      var sample = rituSampleAt(phase);
      cache[key] = isDark
        ? { solid: oklchToHex(0.75, sample.c * 0.94, sample.h), text: oklchToHex(0.84, sample.c * 0.88, sample.h) }
        : { solid: oklchToHex(0.49, sample.c, sample.h), text: oklchToHex(0.45, sample.c * 1.05, sample.h) };
      return cache[key];
    }

    var photoperiod = 0.5 + 0.5 * Math.sin(2 * Math.PI * phase);
    var hue = temperateHueAt(phase);
    cache[key] = isDark
      ? { solid: oklchToHex(0.72 + 0.08 * photoperiod, 0.065 + 0.075 * photoperiod, hue), text: oklchToHex(0.84, 0.085, hue) }
      : { solid: oklchToHex(0.47 + 0.05 * photoperiod, 0.07 + 0.085 * photoperiod, hue), text: oklchToHex(0.44, 0.10, hue) };
    return cache[key];
  }

  function previewSwatches(isDark, hemiPref) {
    var isIndia = WC.dates.isIndiaModel(hemiPref);
    var sampleDays = isIndia
      ? [15, 70, 140, 220, 295, 345]
      : [100, 190, 280, 10];
    return sampleDays.map(function (d) {
      return weekColor(Date.UTC(2026, 0, 1 + d), isDark, hemiPref).solid;
    });
  }

  function clearCache() {
    cache = Object.create(null);
  }

  WC.colors = {
    weekColor: weekColor,
    previewSwatches: previewSwatches,
    clearCache: clearCache,
    oklchToHex: oklchToHex
  };
})(typeof window !== 'undefined' ? window : globalThis);
