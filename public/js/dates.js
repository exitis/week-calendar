/*
 Date, week-numbering, continuous cross-year range, and dual season calculations:
 - India 6 Ritus (Shad Ritu: year-aware astronomical solstice + IMD 1971-2026 climate calibration)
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
   India 6 Ritus — Year-aware calibration blending Drik Panchang (Sayan/tropical solar rhythm)
   and IMD (1971-2026 North Indian plains climatology):
   - Shishira (Peak Winter):   Dec 22 (Winter Solstice) – Feb 18
   - Vasanta  (Spring):        Feb 19 – Apr 9  (spans Vernal Equinox Mar 20 & Holi)
   - Grishma  (Summer):        Apr 10 – Jun 24 (IMD pre-monsoon heatwave through Summer Solstice)
   - Varsha   (Monsoon):       Jun 25 – Sep 22 (IMD normal SW Monsoon onset to withdrawal / Equinox)
   - Sharad   (Autumn):        Sep 23 – Nov 10 (Clear post-monsoon skies, Navratri/Diwali)
   - Hemanta  (Pre-Winter):    Nov 11 – Dec 21 (Early winter chill, ends at Winter Solstice)
  */
  var RITU_DEFS = [
    { name: 'Shishira', desc: 'Peak Winter', month: 11, day: 22, nextName: 'Vasanta',  solstice: 'winter' },
    { name: 'Vasanta',  desc: 'Spring',      month: 1,  day: 19, nextName: 'Grishma' },
    { name: 'Grishma',  desc: 'Summer',      month: 3,  day: 10, nextName: 'Varsha' },
    { name: 'Varsha',   desc: 'Monsoon',     month: 5,  day: 25, nextName: 'Sharad' },
    { name: 'Sharad',   desc: 'Autumn',      month: 8,  day: 23, nextName: 'Hemanta' },
    { name: 'Hemanta',  desc: 'Pre-Winter',  month: 10, day: 11, nextName: 'Shishira' }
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

  function doyOf(year, month0, day) {
    return Math.floor((Date.UTC(year, month0, day) - Date.UTC(year, 0, 1)) / DAY_MS);
  }

  /* Astronomical Winter Solstice day in Dec (21 or 22) in IST (+5:30) for `year` */
  function winterSolsticeDecDay(year) {
    var wsUtc = MARCH_EQUINOX_2000 + (year - 2000 + 0.7534) * TROPICAL_YEAR_MS;
    var wsIst = new Date(wsUtc + 5.5 * 36e5);
    var d = wsIst.getUTCDate();
    return (d === 21 || d === 22) ? d : 22;
  }

  var rituYearCache = Object.create(null);

  /* Returns chronological Jan-1..Dec-31 Ritu segments for a specific calendar year (leap-safe) */
  function getRitusForYear(year) {
    if (rituYearCache[year]) return rituYearCache[year];
    var total = daysInYear(year);
    var wsDay = winterSolsticeDecDay(year);
    var dVas = doyOf(year, 1, 19);      /* Feb 19 */
    var dGri = doyOf(year, 3, 10);      /* Apr 10 */
    var dVar = doyOf(year, 5, 25);      /* Jun 25 */
    var dSha = doyOf(year, 8, 23);      /* Sep 23 */
    var dHem = doyOf(year, 10, 11);     /* Nov 11 */
    var dShi2 = doyOf(year, 11, wsDay); /* Dec 21/22 (Winter Solstice) */

    var list = [
      { name: 'Shishira', desc: 'Peak Winter', startDoy: 0,     endDoy: dVas - 1,  nextName: 'Vasanta',  wrapStartDoy: dShi2 },
      { name: 'Vasanta',  desc: 'Spring',      startDoy: dVas,  endDoy: dGri - 1,  nextName: 'Grishma' },
      { name: 'Grishma',  desc: 'Summer',      startDoy: dGri,  endDoy: dVar - 1,  nextName: 'Varsha' },
      { name: 'Varsha',   desc: 'Monsoon',     startDoy: dVar,  endDoy: dSha - 1,  nextName: 'Sharad' },
      { name: 'Sharad',   desc: 'Autumn',      startDoy: dSha,  endDoy: dHem - 1,  nextName: 'Hemanta' },
      { name: 'Hemanta',  desc: 'Pre-Winter',  startDoy: dHem,  endDoy: dShi2 - 1, nextName: 'Shishira' },
      { name: 'Shishira', desc: 'Peak Winter', startDoy: dShi2, endDoy: total - 1, nextName: 'Vasanta',  mergeInto: 0 }
    ];
    rituYearCache[year] = list;
    return list;
  }

  /* Backward-compatible reference list for 2026 */
  var RITUS = getRitusForYear(2026).slice(0, 6);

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

  /*
   Compute the exact visible header year & month range from first/last visible row metadata.
   Guarantees monthShort and year ALWAYS come from the same calendar UTC date (never mixes
   week-numbering year 2027 with Dec 2026 to emit "Dec '27").
  */
  function computeVisibleRange(mFirst, mLast) {
    var sYr = mFirst.midCalYear;
    var sMoShort = mFirst.midMonthShort;
    var sMoLong = mFirst.midMonthLong;

    var useLastEnd = mLast.endCalYear > mLast.startCalYear;
    var eYr = useLastEnd ? mLast.endCalYear : mLast.midCalYear;
    var eMoShort = useLastEnd ? mLast.endMonthShort : mLast.midMonthShort;
    var eMoLong = useLastEnd ? mLast.endMonthLong : mLast.midMonthLong;

    var spansYears = sYr !== eYr;
    var yrText = spansYears ? (sYr + ' – ' + eYr) : String(sYr);
    var monthText;
    if (spansYears) {
      monthText = sMoShort + " '" + String(sYr).slice(-2) + ' – ' + eMoShort + " '" + String(eYr).slice(-2);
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
        /* Late-December Shishira wraps smoothly into next year's Vasanta (Feb 19) */
        var nextYearVas = getRitusForYear(y + 1)[1].startDoy;
        daysUntil = Math.max(1, (total - doy) + nextYearVas);
      } else {
        daysUntil = Math.max(1, list[idx + 1].startDoy - doy);
      }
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
