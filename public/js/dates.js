/*
 Date, week-numbering, continuous cross-year range, and dual season calculations:
 - India 6 Ritus (Shad Ritu: year-aware astronomical solstice + IMD 1971-2026 climate calibration)
 - Temperate 4 Seasons (Northern & Southern hemispheres via tropical year)
 All calendar maths use UTC-midnight millisecond timestamps so DST can never shift a day.
 Fully integrated with WC.i18n for English (Indian/Standard) & Hindi (Devanagari/Roman numerals).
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

  var RITU_DEFS = [
    { key: 'shishira', name: 'Shishira', desc: 'Peak Winter', month: 11, day: 22, nextKey: 'vasanta',  nextName: 'Vasanta',  solstice: 'winter' },
    { key: 'vasanta',  name: 'Vasanta',  desc: 'Spring',      month: 1,  day: 19, nextKey: 'grishma',  nextName: 'Grishma' },
    { key: 'grishma',  name: 'Grishma',  desc: 'Summer',      month: 3,  day: 10, nextKey: 'varsha',   nextName: 'Varsha' },
    { key: 'varsha',   name: 'Varsha',   desc: 'Monsoon',     month: 5,  day: 25, nextKey: 'sharad',   nextName: 'Sharad' },
    { key: 'sharad',   name: 'Sharad',   desc: 'Autumn',      month: 8,  day: 23, nextKey: 'hemanta',  nextName: 'Hemanta' },
    { key: 'hemanta',  name: 'Hemanta',  desc: 'Pre-Winter',  month: 10, day: 11, nextKey: 'shishira', nextName: 'Shishira' }
  ];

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

  function doyOf(year, month0, day) {
    return Math.floor((Date.UTC(year, month0, day) - Date.UTC(year, 0, 1)) / DAY_MS);
  }

  function winterSolsticeDecDay(year) {
    var wsUtc = MARCH_EQUINOX_2000 + (year - 2000 + 0.7534) * TROPICAL_YEAR_MS;
    var wsIst = new Date(wsUtc + 5.5 * 36e5);
    var d = wsIst.getUTCDate();
    return (d === 21 || d === 22) ? d : 22;
  }

  var rituYearCache = Object.create(null);

  function getRitusForYear(year) {
    if (rituYearCache[year]) return rituYearCache[year];
    var total = daysInYear(year);
    var wsDay = winterSolsticeDecDay(year);
    var dVas = doyOf(year, 1, 19);
    var dGri = doyOf(year, 3, 10);
    var dVar = doyOf(year, 5, 25);
    var dSha = doyOf(year, 8, 23);
    var dHem = doyOf(year, 10, 11);
    var dShi2 = doyOf(year, 11, wsDay);

    var list = [
      { key: 'shishira', name: 'Shishira', desc: 'Peak Winter', startDoy: 0,     endDoy: dVas - 1,  nextKey: 'vasanta',  nextName: 'Vasanta',  wrapStartDoy: dShi2 },
      { key: 'vasanta',  name: 'Vasanta',  desc: 'Spring',      startDoy: dVas,  endDoy: dGri - 1,  nextKey: 'grishma',  nextName: 'Grishma' },
      { key: 'grishma',  name: 'Grishma',  desc: 'Summer',      startDoy: dGri,  endDoy: dVar - 1,  nextKey: 'varsha',   nextName: 'Varsha' },
      { key: 'varsha',   name: 'Varsha',   desc: 'Monsoon',     startDoy: dVar,  endDoy: dSha - 1,  nextKey: 'sharad',   nextName: 'Sharad' },
      { key: 'sharad',   name: 'Sharad',   desc: 'Autumn',      startDoy: dSha,  endDoy: dHem - 1,  nextKey: 'hemanta',  nextName: 'Hemanta' },
      { key: 'hemanta',  name: 'Hemanta',  desc: 'Pre-Winter',  startDoy: dHem,  endDoy: dShi2 - 1, nextKey: 'shishira', nextName: 'Shishira' },
      { key: 'shishira', name: 'Shishira', desc: 'Peak Winter', startDoy: dShi2, endDoy: total - 1, nextKey: 'vasanta',  nextName: 'Vasanta',  mergeInto: 0 }
    ];
    rituYearCache[year] = list;
    return list;
  }

  var RITUS = getRitusForYear(2026).slice(0, 6);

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

  function computeVisibleRange(mFirst, mLast) {
    var i18n = WC.i18n;
    var num = i18n ? i18n.num : String;

    var sYr = mFirst.midCalYear;
    var sMoShort = mFirst.midMonthShort;
    var sMoLong = mFirst.midMonthLong;

    var useLastEnd = mLast.endCalYear > mLast.startCalYear;
    var eYr = useLastEnd ? mLast.endCalYear : mLast.midCalYear;
    var eMoShort = useLastEnd ? mLast.endMonthShort : mLast.midMonthShort;
    var eMoLong = useLastEnd ? mLast.endMonthLong : mLast.midMonthLong;

    var spansYears = sYr !== eYr;
    var yrText = spansYears ? (num(sYr) + ' – ' + num(eYr)) : num(sYr);
    var monthText;
    if (spansYears) {
      monthText = sMoShort + " '" + num(String(sYr).slice(-2)) + ' – ' + eMoShort + " '" + num(String(eYr).slice(-2));
    } else if (sMoLong === eMoLong) {
      monthText = sMoLong;
    } else {
      monthText = sMoShort + ' – ' + eMoShort;
    }
    return {
      spansYears: spansYears,
      yrText: yrText,
      monthText: monthText,
      startYear: sYr,
      endYear: eYr
    };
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
    var i18n = WC.i18n;
    if (isIndiaModel(hemiPref)) {
      var y = new Date(ms).getUTCFullYear();
      var doy = dayOfYear(ms);
      var total = daysInYear(y);
      var list = getRitusForYear(y);
      var cur = list[list.length - 1];
      var idx = list.length - 1;
      for (var i = 0; i < list.length; i++) {
        if (doy >= list[i].startDoy && doy <= list[i].endDoy) {
          cur = list[i];
          idx = i;
          break;
        }
      }
      var daysUntil;
      if (idx === list.length - 1) {
        var nextYearVas = getRitusForYear(y + 1)[1].startDoy;
        daysUntil = Math.max(1, (total - doy) + nextYearVas);
      } else {
        daysUntil = Math.max(1, list[idx + 1].startDoy - doy);
      }
      var locName = i18n ? i18n.seasonName(cur.key) : cur.name;
      var locNext = i18n ? i18n.seasonName(cur.nextKey) : cur.nextName;
      return {
        key: cur.key,
        name: locName,
        desc: locName,
        nextEvent: locNext,
        daysUntil: daysUntil,
        isIndia: true
      };
    }

    var f = seasonPhase(ms, hemiPref);
    var q = Math.min(3, Math.floor(f * 4));
    var days = Math.max(1, Math.ceil(((q + 1) / 4 - f) * 365.2422));
    var rawName = SEASON_NAMES[q];
    var key = rawName.toLowerCase();
    var locSeason = i18n ? i18n.seasonName(key) : rawName;
    var locNextEv = i18n ? i18n.nextEventName(NEXT_EVENTS[q]) : NEXT_EVENTS[q];
    return {
      key: key,
      name: locSeason,
      desc: locSeason,
      nextEvent: locNextEv,
      daysUntil: days,
      isIndia: false
    };
  }

  function formatShortDate(ms) {
    var i18n = WC.i18n;
    if (i18n && i18n.isHindi()) {
      var d = new Date(ms);
      return i18n.num(d.getUTCDate()) + ' ' + i18n.monthShort(d.getUTCMonth());
    }
    return fmtShort.format(ms);
  }

  function formatMonthShort(ms) {
    var i18n = WC.i18n;
    if (i18n && i18n.isHindi()) {
      return i18n.monthShort(new Date(ms).getUTCMonth());
    }
    return fmtMonth.format(ms);
  }

  function formatMonthLong(ms) {
    var i18n = WC.i18n;
    if (i18n && i18n.isHindi()) {
      return i18n.monthLong(new Date(ms).getUTCMonth());
    }
    return fmtMonthLong.format(ms);
  }

  function formatFullDate(ms) {
    var i18n = WC.i18n;
    if (i18n && i18n.isHindi()) {
      var d = new Date(ms);
      return i18n.weekdayLong(d.getUTCDay()) + ', ' + i18n.num(d.getUTCDate()) + ' ' + i18n.monthLong(d.getUTCMonth()) + ' ' + i18n.num(d.getUTCFullYear());
    }
    return fmtFull.format(ms);
  }

  function weekdayShort(ms) {
    var i18n = WC.i18n;
    var dow = new Date(ms).getUTCDay();
    if (i18n && i18n.isHindi()) return i18n.weekdayShort(dow);
    return WEEKDAYS[dow];
  }

  function dayOfMonth(ms) {
    return new Date(ms).getUTCDate();
  }

  function relativeWeekLabel(diff) {
    var i18n = WC.i18n;
    if (i18n) {
      if (diff === 0) return i18n.t('thisWeek');
      var a = Math.abs(diff);
      if (diff < 0) return i18n.t(a === 1 ? 'weekAgo1' : 'weeksAgoN', { n: a });
      return i18n.t(a === 1 ? 'inWeek1' : 'inWeeksN', { n: a });
    }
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
    RITU_DEFS: RITU_DEFS,
    getRitusForYear: getRitusForYear,
    todayUtcMs: todayUtcMs,
    clampYear: clampYear,
    dayOfYear: dayOfYear,
    daysInYear: daysInYear,
    weekOneStart: weekOneStart,
    weeksInYear: weeksInYear,
    weekYearOf: weekYearOf,
    weekOf: weekOf,
    computeVisibleRange: computeVisibleRange,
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
