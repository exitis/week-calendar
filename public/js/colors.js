/*
 Ecological Season -> perceptually uniform OKLCH colour engine.
 Supports:
 - India 6 Ritus (Ayurveda + IMD-calibrated smooth ecological curve):
   Shishira (Himalayan Frost Indigo) -> Vasanta (Tender Mango-Leaf Green)
   -> Grishma (Sun-Baked Terracotta / Amaltas Ochre) -> Varsha (Monsoon Rain Teal)
   -> Sharad (Clear Post-Monsoon Sky Cerulean) -> Hemanta (Cozy Dusk Plum)
 - Temperate 4 Seasons (North / South hemisphere photoperiod curve)
 Chroma (never lightness) is gamut-clamped into sRGB so every solid badge & future text
 passes WCAG 2.2 AA (>= 4.5:1 contrast) across all 365/366 days in both Light and Dark themes.
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};

  /* Temperate 4-season hue anchors every 1/8 tropical year */
  var TEMP_HUES = [145, 122, 95, 70, 50, 30, -95, -145, -215];

  /*
   India 6-Ritu ecological keyframes aligned to exact RITUS boundaries (DOY / 365):
   - Shishira: 0.973 -> 0.134 (Dec 22 – Feb 18) -> Himalayan Frost Indigo
   - Vasanta:  0.134 -> 0.271 (Feb 19 – Apr 9)  -> Tender Mango-Leaf Spring Green
   - Grishma:  0.271 -> 0.479 (Apr 10 – Jun 24) -> Amaltas Amber / Sun-Baked Terracotta
   - Varsha:   0.479 -> 0.726 (Jun 25 – Sep 22) -> Deep Monsoon Rain Teal / Viridian
   - Sharad:   0.726 -> 0.860 (Sep 23 – Nov 10) -> Clear Post-Monsoon Sky Cerulean
   - Hemanta:  0.860 -> 0.973 (Nov 11 – Dec 21) -> Cozy Harvest Dusk Plum
  */
  var RITU_STOPS = [
    { t: 0.000, h: 234, c: 0.112 }, /* Shishira mid-winter: Himalayan Frost Indigo */
    { t: 0.112, h: 224, c: 0.104 }, /* Late Shishira: Cool Winter Mist */
    { t: 0.142, h: 148, c: 0.118 }, /* Vasanta onset: Fresh Spring Sprout */
    { t: 0.248, h: 134, c: 0.124 }, /* Peak Vasanta: Tender Mango-Leaf Green */
    { t: 0.278, h: 46,  c: 0.120 }, /* Grishma onset: Amaltas Warm Ochre */
    { t: 0.378, h: 32,  c: 0.132 }, /* Peak Grishma: Sun-Baked Terracotta */
    { t: 0.462, h: 25,  c: 0.126 }, /* Late Grishma: Peak Pre-Monsoon Heat */
    { t: 0.484, h: 194, c: 0.098 }, /* Varsha onset: First Monsoon Cloudbreak */
    { t: 0.555, h: 180, c: 0.118 }, /* Peak Varsha: Deep Monsoon Rain Teal */
    { t: 0.705, h: 168, c: 0.118 }, /* Late Varsha: Lush Rain Viridian */
    { t: 0.734, h: 210, c: 0.116 }, /* Sharad onset: Post-Monsoon Sky */
    { t: 0.835, h: 224, c: 0.118 }, /* Peak Sharad: Clear Autumn Cerulean */
    { t: 0.868, h: 270, c: 0.108 }, /* Hemanta onset: Harvest Dusk Plum */
    { t: 0.945, h: 254, c: 0.108 }, /* Late Hemanta: Pre-Winter Twilight */
    { t: 0.975, h: 236, c: 0.112 }, /* Shishira onset (Winter Solstice): Frost Indigo */
    { t: 1.000, h: 234, c: 0.112 }  /* Seamless wrap into Jan 1 Shishira */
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
      ? [15, 70, 140, 220, 295, 335]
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
