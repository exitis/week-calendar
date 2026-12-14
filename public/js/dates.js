/*
 Date, week-numbering, and dual season calculations:
 - India 6 Ritus (Shad Ritu calibrated to IMD North Indian plains climate)
 - Temperate 4 Seasons (Northern & Southern hemispheres via tropical year)
 All calendar maths use UTC-midnight millisecond timestamps so DST can never shift a day.
 Cached Intl.DateTimeFormat instances accept numeric timestamps directly (zero Date allocations).
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};

  var DAY_MS = 864e5;
  var WEEK_MS = 7 * DAY_MS;
  var MIN_YEAR = 1900;
  var MAX_YEAR = 2199;
  var TROPICAL_YEAR_MS = 365.2422 * DAY_MS;
  var MARCH_EQUINOX_2000 = Date.UTC(2000, 2, 20, 7, 35);
  var WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Winter'];
  var NEXT_EVENTS = ['summer solstice', 'autumn equinox', 'winter solstice', 'spring equinox'];

  /*
   India 6 Ritus calibrated to IMD 1971-2026 North Indian plains climate:
   Shishira (Jan 1 - Feb 18), Vasanta (Feb 19 - Apr 5), Grishma (Apr 6 - Jun 26),
   Varsha (Jun 27 - Sep 25, matching IMD normal onset/withdrawal),
   Sharad (Sep 26 - Nov 14), Hemanta (Nov 15 - Dec 31).
  */
  var RITUS = [
    { name: 'Shishira', desc: 'Peak Winter', startDoy: 0, nextName: 'Vasanta' },
    { name: 'Vasanta', desc: 'Spring', startDoy: 49, nextName: 'Grishma' },
    { name: 'Grishma', desc: 'Summer', startDoy: 95, nextName: 'Varsha' },
    { name: 'Varsha', desc: 'Monsoon', startDoy: 177, nextName: 'Sharad' },
    { name: 'Sharad', desc: 'Autumn', startDoy: 268, nextName: 'Hemanta' },
    { name: 'Hemanta', desc: 'Early Winter', startDoy: 318, nextName: 'Shishira' }
  ];

  /* Cached UTC formatters */
  var fmtShort = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  var fmtMonth = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' });
  var fmtMonthLong = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' });
  var fmtFull = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  });

  function detectSouthernHemisphere() {
    try {
      var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (/^(Australia|Antarctica)\/|^Pacific\/(Auckland|Chatham|Fiji|Noumea|Tongatapu|Apia|Efate|Port_Moresby)|^America\/(Argentina|Sao_Paulo|Santiago|Montevideo|Asuncion|La_Paz|Lima|Punta_Arenas|Bahia|Recife|Fortaleza|Belem|Maceio|Cuiaba|Campo_Grande|Porto_Velho|Araguaina)|^Africa\/(Johannesburg|Maputo|Harare|Lusaka|Windhoek|Gaborone|Maseru|Mbabane|Blantyre|Lubumbashi|Luanda|Dar_es_Salaam|Kigali|Bujumbura)|^Indian\/(Mauritius|Reunion|Antananarivo|Mayotte|Comoro)|^Atlantic\/(Stanley|St_Helena)/.test(tz)) {
        return true;
      }
      var y = new Date().getFullYear();
      return new Date(y, 0, 1).getTimezoneOffset() < new Date(y, 6, 1).getTimezoneOffset();
    } catch (e) {
      return false;
    }
  }

  var AUTO_SOUTH = detectSouthernHemisphere();

  function todayUtcMs(date) {
    var d = date || new Date();
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function clampYear(year) {
    return Math.max(MIN_YEAR, Math.min(MAX_YEAR, year));
  }

  function dayOfYear(ms) {
    var d = new Date(ms);
    var jan1 = Date.UTC(d.getUTCFullYear(), 0, 1);
    return Math.floor((ms - jan1) / DAY_MS);
  }

  function daysInYear(year) {
    return (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) ? 366 : 365;
  }

  /* UTC-midnight ms of the first day of Week 1 for week-year `year` */
  function weekOneStart(year, mode, startDay) {
    var isIso = mode === 'iso';
    var anchor = Date.UTC(year, 0, isIso ? 4 : 1);
    var firstDow = isIso ? 1 : startDay;
    var offset = (new Date(anchor).getUTCDay() - firstDow + 7) % 7;
    return anchor - offset * DAY_MS;
  }

  function weeksInYear(year, mode, startDay) {
    return Math.round((weekOneStart(year + 1, mode, startDay) - weekOneStart(year, mode, startDay)) / WEEK_MS);
  }

  function weekYearOf(ms, mode, startDay) {
    var y = new Date(ms).getUTCFullYear();
    if (weekOneStart(y, mode, startDay) > ms) y--;
    else if (weekOneStart(y + 1, mode, startDay) <= ms) y++;
    return y;
  }

  function weekOf(ms, mode, startDay) {
    var wy = weekYearOf(ms, mode, startDay);
    var wn = Math.floor((ms - weekOneStart(wy, mode, startDay)) / WEEK_MS) + 1;
    return [wy, wn];
  }

  function isIndiaModel(hemiPref) {
    return hemiPref === 'in';
  }

  function isSouthern(hemiPref) {
    return hemiPref === 's' || (hemiPref === 'auto' && AUTO_SOUTH);
  }

  function seasonPhase(ms, hemiPref) {
    if (isIndiaModel(hemiPref)) {
      var y = new Date(ms).getUTCFullYear();
      return Math.min(0.9999, Math.max(0, dayOfYear(ms) / daysInYear(y)));
    }
    var frac = ((ms - MARCH_EQUINOX_2000) / TROPICAL_YEAR_MS) % 1;
    if (frac < 0) frac += 1;
    return isSouthern(hemiPref) ? (frac + 0.5) % 1 : frac;
  }

  function seasonInfo(ms, hemiPref) {
    if (isIndiaModel(hemiPref)) {
      var y = new Date(ms).getUTCFullYear();
      var doy = dayOfYear(ms);
      var total = daysInYear(y);
      var idx = RITUS.length - 1;
      for (var i = 0; i < RITUS.length; i++) {
        if (doy >= RITUS[i].startDoy) idx = i;
      }
      var cur = RITUS[idx];
      var nextStart = idx < RITUS.length - 1 ? RITUS[idx + 1].startDoy : total;
      var daysUntil = Math.max(1, nextStart - doy);
      return {
        name: cur.name,
        desc: cur.desc,
        nextEvent: cur.nextName,
        daysUntil: daysUntil,
        isIndia: true
      };
    }

    var f = seasonPhase(ms, hemiPref);
    var q = Math.min(3, Math.floor(f * 4));
    var days = Math.max(1, Math.ceil(((q + 1) / 4 - f) * 365.2422));
    return {
      name: SEASON_NAMES[q],
      desc: SEASON_NAMES[q],
      nextEvent: NEXT_EVENTS[q],
      daysUntil: days,
      isIndia: false
    };
  }

  function formatShortDate(ms) { return fmtShort.format(ms); }
  function formatMonthShort(ms) { return fmtMonth.format(ms); }
  function formatMonthLong(ms) { return fmtMonthLong.format(ms); }
  function formatFullDate(ms) { return fmtFull.format(ms); }
  function weekdayShort(ms) { return WEEKDAYS[new Date(ms).getUTCDay()]; }
  function dayOfMonth(ms) { return new Date(ms).getUTCDate(); }

  function relativeWeekLabel(diff) {
    if (diff === 0) return 'This week';
    var abs = Math.abs(diff);
    return diff < 0
      ? (abs + (abs === 1 ? ' week ago' : ' weeks ago'))
      : ('In ' + abs + (abs === 1 ? ' week' : ' weeks'));
  }

  WC.dates = {
    DAY_MS: DAY_MS,
    WEEK_MS: WEEK_MS,
    MIN_YEAR: MIN_YEAR,
    MAX_YEAR: MAX_YEAR,
    AUTO_SOUTH: AUTO_SOUTH,
    RITUS: RITUS,
    todayUtcMs: todayUtcMs,
    clampYear: clampYear,
    dayOfYear: dayOfYear,
    daysInYear: daysInYear,
    weekOneStart: weekOneStart,
    weeksInYear: weeksInYear,
    weekYearOf: weekYearOf,
    weekOf: weekOf,
    isIndiaModel: isIndiaModel,
    isSouthern: isSouthern,
    seasonPhase: seasonPhase,
    seasonInfo: seasonInfo,
    formatShortDate: formatShortDate,
    formatMonthShort: formatMonthShort,
    formatMonthLong: formatMonthLong,
    formatFullDate: formatFullDate,
    weekdayShort: weekdayShort,
    dayOfMonth: dayOfMonth,
    relativeWeekLabel: relativeWeekLabel
  };
})(typeof window !== 'undefined' ? window : globalThis);
