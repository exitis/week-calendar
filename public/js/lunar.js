/*
 Offline high-precision Hindu Panchang Lunar, Paksha, and Tithi engine.
 Based on Jean Meeus ("Astronomical Algorithms", Ch. 25 & Ch. 47 — 25 periodic
 lunar terms + Terrestrial Time Delta-T + eccentricity factor E).
 Fully integrated with WC.i18n for English (Indian/Standard) & Hindi (Devanagari/Roman).
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};
  var DEG = Math.PI / 180;
  var DAY_MS = 864e5;
  var HOUR_MS = 36e5;
  var DELTA_T_MS = 69200;

  var TITHI_NAMES = [
    'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
    'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
    'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima',
    'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
    'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
    'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya'
  ];

  var dayCache = Object.create(null);

  function normDeg(d) {
    var r = d % 360;
    return r < 0 ? r + 360 : r;
  }

  function localOffsetMs(utcDayMs) {
    return -new Date(utcDayMs).getTimezoneOffset() * 60000;
  }

  function observerCoords(tzOffMs) {
    var tzHours = tzOffMs / HOUR_MS;
    if (Math.abs(tzHours - 5.5) < 0.05) {
      return { lat: 28.6139, lon: 77.2090 };
    }
    return { lat: 25.0, lon: tzHours * 15 };
  }

  function sunriseUtcMs(ms, tzOffMs) {
    var coords = observerCoords(tzOffMs);
    var n = Math.floor(ms / DAY_MS) - 10957.5;
    var g = normDeg(357.529 + 0.98560028 * n);
    var q = normDeg(280.459 + 0.98564736 * n);
    var L = normDeg(q + 1.915 * Math.sin(g * DEG) + 0.020 * Math.sin(2 * g * DEG));
    var e = 23.439 - 0.00000036 * n;
    var dec = Math.asin(Math.sin(e * DEG) * Math.sin(L * DEG));
    var ra = Math.atan2(Math.cos(e * DEG) * Math.sin(L * DEG), Math.cos(L * DEG)) / DEG;
    var eqTime = (q - ra) % 360;
    if (eqTime > 180) eqTime -= 360;
    if (eqTime < -180) eqTime += 360;
    var eqMin = eqTime * 4;
    var cosH = (Math.cos(90.833 * DEG) / (Math.cos(coords.lat * DEG) * Math.cos(dec)))
      - Math.tan(coords.lat * DEG) * Math.tan(dec);
    var H = Math.acos(Math.max(-1, Math.min(1, cosH))) / DEG;
    var solarNoonUtcMin = 720 - 4 * coords.lon - eqMin;
    var sunriseUtcMin = solarNoonUtcMin - 4 * H;
    return ms + sunriseUtcMin * 60000;
  }

  function elongationAt(ms) {
    var jd = (ms + DELTA_T_MS) / DAY_MS + 2440587.5;
    var T = (jd - 2451545.0) / 36525.0;
    var T2 = T * T;
    var T3 = T2 * T;

    var L0 = normDeg(280.46646 + 36000.76983 * T + 0.0003032 * T2);
    var M = normDeg(357.52911 + 35999.05029 * T - 0.0001537 * T2);
    var Mr = M * DEG;
    var Csun = (1.914602 - 0.004817 * T - 0.000014 * T2) * Math.sin(Mr)
      + (0.019993 - 0.000101 * T) * Math.sin(2 * Mr)
      + 0.000289 * Math.sin(3 * Mr);
    var sunLon = normDeg(L0 + Csun);

    var E = 1 - 0.002516 * T - 0.0000074 * T2;
    var Lp = normDeg(218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841);
    var D = normDeg(297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868);
    var Mp = normDeg(134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699);
    var F = normDeg(93.2720950 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000);

    var Dr = D * DEG;
    var Mpr = Mp * DEG;
    var Fr = F * DEG;

    var dLon = 6.288774 * Math.sin(Mpr)
      + 1.274027 * Math.sin(2 * Dr - Mpr)
      + 0.658314 * Math.sin(2 * Dr)
      + 0.213618 * Math.sin(2 * Mpr)
      - 0.185116 * E * Math.sin(Mr)
      - 0.114332 * Math.sin(2 * Fr)
      + 0.058793 * Math.sin(2 * Dr - 2 * Mpr)
      + 0.057066 * E * Math.sin(2 * Dr - Mr - Mpr)
      + 0.053322 * Math.sin(2 * Dr + Mpr)
      + 0.045758 * E * Math.sin(2 * Dr - Mr)
      - 0.040923 * E * Math.sin(Mr - Mpr)
      - 0.034720 * Math.sin(Dr)
      - 0.030383 * E * Math.sin(Mr + Mpr)
      + 0.015327 * Math.sin(2 * Dr - 2 * Fr)
      - 0.012528 * Math.sin(Mpr + 2 * Fr)
      + 0.010980 * Math.sin(Mpr - 2 * Fr)
      + 0.010675 * Math.sin(4 * Dr - Mpr)
      + 0.010034 * Math.sin(3 * Mpr)
      + 0.008548 * Math.sin(4 * Dr - 2 * Mpr)
      - 0.007888 * E * Math.sin(2 * Dr + Mr - Mpr)
      - 0.006766 * E * Math.sin(2 * Dr + Mr)
      - 0.005163 * Math.sin(Dr - Mpr)
      + 0.004987 * E * Math.sin(Dr + Mr)
      + 0.004036 * E * Math.sin(2 * Dr - Mr + Mpr)
      + 0.003994 * Math.sin(2 * Dr + 2 * Mpr);

    var moonLon = normDeg(Lp + dLon);
    return normDeg(moonLon - sunLon);
  }

  function findCrossing(t0, t1, targetDeg) {
    var lo = t0;
    var hi = t1;
    for (var i = 0; i < 18; i++) {
      var mid = (lo + hi) * 0.5;
      var diff = ((elongationAt(mid) - targetDeg + 540) % 360) - 180;
      if (diff < 0) lo = mid;
      else hi = mid;
    }
    return (lo + hi) * 0.5;
  }

  function formatLocalClock(utcMs) {
    if (WC.i18n && WC.i18n.formatClock) return WC.i18n.formatClock(utcMs);
    var d = new Date(utcMs);
    var h = d.getHours();
    var m = d.getMinutes();
    var ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return h + ':' + (m < 10 ? '0' : '') + m + ' ' + ap;
  }

  function dayInfo(ms) {
    if (dayCache[ms]) return dayCache[ms];

    var tzOff = localOffsetMs(ms);
    var winStart = ms + 14.75 * HOUR_MS - tzOff;
    var winEnd = winStart + DAY_MS;
    var elStart = elongationAt(winStart);
    var elEnd = elongationAt(winEnd);

    var isNew = elStart > 330 && elEnd < 30;
    var isFull = elStart < 180 && elEnd >= 180 && (elEnd - elStart) < 40;

    var srMs = sunriseUtcMs(ms, tzOff);
    var elSunrise = elongationAt(srMs);
    var elNoon = elongationAt(ms + 12 * HOUR_MS - tzOff);

    var udayaIdx = Math.min(29, Math.floor(elSunrise / 12));
    var illum = isFull ? 100 : (isNew ? 0 : Math.round((1 - Math.cos(elNoon * DEG)) * 50));
    var tithiIdx = isFull ? 14 : (isNew ? 29 : udayaIdx);
    var paksha = tithiIdx < 15 ? 'Shukla' : 'Krishna';
    var pakshaDay = (tithiIdx % 15) + 1;
    var tithiName = TITHI_NAMES[tithiIdx];
    var phaseShort = isFull
      ? 'Purnima'
      : (isNew ? 'Amavasya' : (paksha + ' ' + tithiName));

    var glyph = isFull ? '○' : (isNew ? '●' : (paksha === 'Shukla' ? '☽' : '☾'));

    var info = {
      elongation: elSunrise,
      sunriseMs: srMs,
      illum: illum,
      tithi: tithiIdx + 1,
      udayaTithi: udayaIdx + 1,
      pakshaDay: pakshaDay,
      tithiName: tithiName,
      paksha: paksha,
      isFull: isFull,
      isNew: isNew,
      event: isFull ? 'full' : (isNew ? 'new' : ''),
      label: phaseShort,
      glyph: glyph
    };
    dayCache[ms] = info;
    return info;
  }

  function liveInfo(todayUtcMs, nowMs) {
    var i18n = WC.i18n;
    var now = nowMs || Date.now();
    var tzOff = localOffsetMs(todayUtcMs);
    var base = dayInfo(todayUtcMs);
    var nextSrMs = sunriseUtcMs(todayUtcMs + DAY_MS, tzOff);
    var prevSrMs = sunriseUtcMs(todayUtcMs - DAY_MS, tzOff);

    var elNow = elongationAt(now);
    var liveIdx = Math.min(29, Math.floor(elNow / 12));
    var liveIllum = base.isFull ? 100 : (base.isNew ? 0 : Math.round((1 - Math.cos(elNow * DEG)) * 50));

    var nextDeg = ((liveIdx + 1) * 12) % 360;
    var endsAt = findCrossing(now, now + 32 * HOUR_MS, nextDeg);

    var todaySrIdx = base.udayaTithi - 1;
    var prevIdx = Math.min(29, Math.floor(elongationAt(prevSrMs) / 12));
    var nextSrIdx = Math.min(29, Math.floor(elongationAt(nextSrMs) / 12));
    var isVriddhi = (liveIdx === todaySrIdx) && (todaySrIdx === prevIdx || todaySrIdx === nextSrIdx);

    var effIdx = base.isFull ? 14 : (base.isNew ? 29 : liveIdx);
    var paksha = effIdx < 15 ? 'Shukla' : 'Krishna';
    var pakshaDay = (effIdx % 15) + 1;
    var tithiName = TITHI_NAMES[effIdx];
    var label = i18n
      ? i18n.tithiLabel(effIdx, base.isFull, base.isNew)
      : (base.isFull ? 'Purnima' : (base.isNew ? 'Amavasya' : (paksha + ' ' + tithiName)));
    var trend = i18n ? i18n.trendName(paksha) : (paksha === 'Shukla' ? 'Waxing' : 'Waning');

    var subText = '';
    if (base.isFull) {
      subText = i18n ? i18n.t('fullMoonLit') : 'Full Moon · 100% lit';
    } else if (base.isNew) {
      subText = i18n ? i18n.t('newMoonLit') : 'New Moon · 0% lit';
    } else if (i18n && i18n.isStandardEn()) {
      subText = trend + ' · ' + i18n.t('litPct', { n: liveIllum });
    } else if (endsAt > nextSrMs) {
      if (i18n) {
        subText = isVriddhi
          ? i18n.t('twoDayTithi', { n: liveIllum })
          : (trend + ' · ' + i18n.t('litPct', { n: liveIllum }));
      } else {
        subText = (isVriddhi ? '2-day Tithi · ' : (trend + ' · ')) + liveIllum + '% lit';
      }
    } else {
      subText = i18n
        ? i18n.t('tillClockLit', { t: formatLocalClock(endsAt), n: liveIllum })
        : ('Till ' + formatLocalClock(endsAt) + ' · ' + liveIllum + '% lit');
    }

    return {
      illum: liveIllum,
      tithi: effIdx + 1,
      pakshaDay: pakshaDay,
      paksha: paksha,
      tithiName: tithiName,
      isFull: base.isFull,
      isNew: base.isNew,
      isVriddhi: isVriddhi,
      endsAt: endsAt,
      endsClock: formatLocalClock(endsAt),
      label: label,
      trend: trend,
      subText: subText,
      kind: base.isFull ? 'full' : (base.isNew ? 'new' : (paksha === 'Shukla' ? 'waxing' : 'waning'))
    };
  }

  function weekSummary(weekStartMs) {
    var dates = WC.dates;
    var i18n = WC.i18n;
    var num = i18n ? i18n.num : String;
    for (var i = 0; i < 7; i++) {
      var ms = weekStartMs + i * DAY_MS;
      var d = dayInfo(ms);
      if (d.isFull) {
        var dlF = dates.weekdayShort(ms) + ' ' + num(dates.dayOfMonth(ms));
        return {
          event: 'full',
          glyph: '○',
          dayLabel: dlF,
          text: (i18n ? i18n.fullMoonName() : 'Full Moon (Purnima)') + ' · ' + dlF
        };
      }
      if (d.isNew) {
        var dlN = dates.weekdayShort(ms) + ' ' + num(dates.dayOfMonth(ms));
        return {
          event: 'new',
          glyph: '●',
          dayLabel: dlN,
          text: (i18n ? i18n.newMoonName() : 'New Moon (Amavasya)') + ' · ' + dlN
        };
      }
    }
    var mid = dayInfo(weekStartMs + 3 * DAY_MS);
    var trend = i18n ? i18n.trendName(mid.paksha) : (mid.paksha === 'Shukla' ? 'Waxing' : 'Waning');
    return {
      event: '',
      glyph: mid.glyph,
      dayLabel: '',
      text: (i18n ? i18n.t('moon') : 'Moon') + ' ' + num(mid.illum) + '% · ' + trend
    };
  }

  WC.lunar = {
    elongationAt: elongationAt,
    dayInfo: dayInfo,
    liveInfo: liveInfo,
    weekSummary: weekSummary
  };
})(typeof window !== 'undefined' ? window : globalThis);
