/*
 Date, week-numbering, and Earth-season calculations.
 All calendar maths use UTC-midnight millisecond timestamps so DST can never shift a day.
 Cached Intl.DateTimeFormat instances avoid recreating formatters inside render loops.
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};

  var DAY_MS = 864e5;
  var WEEK_MS = 7 * DAY_MS;
  var TROPICAL_YEAR_MS = 365.2422 * DAY_MS;
  var MARCH_EQUINOX_2000 = Date.UTC(2000, 2, 20, 7, 35);
  var WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Winter'];
  var NEXT_EVENTS = ['summer solstice', 'autumn equinox', 'winter solstice', 'spring equinox'];

  /* Cached UTC formatters (15-20x faster than repeated toLocaleDateString calls) */
  var fmtShort = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  var fmtMonth = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' });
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

  function isSouthern(hemiPref) {
    return hemiPref === 's' || (hemiPref === 'auto' && AUTO_SOUTH);
  }

  /* 0 = spring equinox, 0.25 = summer solstice, 0.5 = autumn equinox, 0.75 = winter solstice */
  function seasonPhase(ms, hemiPref) {
    var frac = ((ms - MARCH_EQUINOX_2000) / TROPICAL_YEAR_MS) % 1;
    if (frac < 0) frac += 1;
    return isSouthern(hemiPref) ? (frac + 0.5) % 1 : frac;
  }

  function seasonInfo(ms, hemiPref) {
    var f = seasonPhase(ms, hemiPref);
    var q = Math.min(3, Math.floor(f * 4));
    var daysUntil = Math.max(1, Math.ceil(((q + 1) / 4 - f) * 365.2422));
    return { name: SEASON_NAMES[q], nextEvent: NEXT_EVENTS[q], daysUntil: daysUntil };
  }

  function formatShortDate(ms) {
    return fmtShort.format(new Date(ms));
  }

  function formatMonthShort(ms) {
    return fmtMonth.format(new Date(ms));
  }

  function formatFullDate(ms) {
    return fmtFull.format(new Date(ms));
  }

  function weekdayShort(ms) {
    return WEEKDAYS[new Date(ms).getUTCDay()];
  }

  function dayOfMonth(ms) {
    return new Date(ms).getUTCDate();
  }

  WC.dates = {
    DAY_MS: DAY_MS,
    WEEK_MS: WEEK_MS,
    AUTO_SOUTH: AUTO_SOUTH,
    todayUtcMs: todayUtcMs,
    weekOneStart: weekOneStart,
    weeksInYear: weeksInYear,
    weekYearOf: weekYearOf,
    weekOf: weekOf,
    isSouthern: isSouthern,
    seasonPhase: seasonPhase,
    seasonInfo: seasonInfo,
    formatShortDate: formatShortDate,
    formatMonthShort: formatMonthShort,
    formatFullDate: formatFullDate,
    weekdayShort: weekdayShort,
    dayOfMonth: dayOfMonth
  };
})(typeof window !== 'undefined' ? window : globalThis);
