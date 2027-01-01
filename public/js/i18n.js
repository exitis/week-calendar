/*
 English (Indian / Standard terms) & Hindi UI strings, numerals, and locale formatters.
 Reads lang / numerals / terms from WC.state when present.
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};
  var HI_DIGITS = '०१२३४५६७८९';
  var HI_MONTHS_SHORT = ['जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुल', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'];
  var HI_MONTHS_LONG = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
  var HI_WD_SHORT = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'];
  var HI_WD_LONG = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];

  var SEASON_HI = {
    shishira: 'शिशिर',
    vasanta: 'वसंत',
    grishma: 'ग्रीष्म',
    varsha: 'वर्षा',
    sharad: 'शरद',
    hemanta: 'हेमंत',
    spring: 'वसंत',
    summer: 'ग्रीष्म',
    autumn: 'शरद',
    winter: 'शीत'
  };

  var EN_STRINGS = {
    thisWeek: 'This week',
    weekAgo1: '1 week ago',
    weeksAgoN: '{n} weeks ago',
    inWeek1: 'In 1 week',
    inWeeksN: 'In {n} weeks',
    fullMoonLit: 'Full Moon · 100% lit',
    newMoonLit: 'New Moon · 0% lit',
    litPct: '{n}% lit',
    twoDayTithi: '2-day Tithi · {n}% lit',
    tillClockLit: 'Till {t} · {n}% lit',
    moon: 'Moon',
    prevWeek: 'Previous week',
    nextWeek: 'Next week',
    weekWord: 'Week',
    closeWeekDetails: 'Close week details',
    notes: 'Notes',
    notePh: 'What matters most in Week {w}? Capture your focus, small wins, or reflections…',
    rateWeek: 'Rate this week',
    weekRatingAria: 'Week rating',
    illuminated100: '100% illuminated',
    darkMoonNight: 'Dark moon night',
    todayTrendLit: '{trend} · {n}% lit today',
    waxingMoon: 'Waxing moon',
    waningMoon: 'Waning moon',
    growingFull: 'Growing toward {full}',
    waningNew: 'Waning toward {new}',
    weekOfTotal: 'Week {w} of {tot}',
    weekNotesTitle: 'Week {w} · Notes',
    wt1Title: 'Your year at a glance',
    wt1Desc: 'Scroll through every week in the year. Season colours and lunar dots show rhythm at a glance.',
    wt2Title: 'Season colours',
    wt2Desc: 'Each week is tinted by its ecological season — India’s six Ritus or temperate four seasons.',
    wt3Title: 'Rate your weeks',
    wt3Desc: 'Tap one to three stars when a week felt rough, okay, or strong. Ratings stay private on your device.',
    wt3Hint: '~0.4s hold',
    wt4Title: 'Notes & settings',
    wt4Desc: 'Capture weekly reflections, tune week numbering, export backups, and replay this guide anytime.',
    wtSkipAria: 'Skip walkthrough',
    wtSkip: 'Skip',
    wtProgAria: 'Walkthrough progress',
    wtBack: 'Back',
    wtNext: 'Next',
    wtStart: 'Get started',
    wtStepOf: 'Step {i} of {n}'
  };

  var HI_STRINGS = {
    thisWeek: 'यह सप्ताह',
    weekAgo1: '१ सप्ताह पहले',
    weeksAgoN: '{n} सप्ताह पहले',
    inWeek1: '१ सप्ताह में',
    inWeeksN: '{n} सप्ताह में',
    fullMoonLit: 'पूर्णिमा · १००% प्रकाशित',
    newMoonLit: 'अमावस्या · ०% प्रकाशित',
    litPct: '{n}% प्रकाशित',
    twoDayTithi: 'द्वि-दिवसीय तिथि · {n}% प्रकाशित',
    tillClockLit: '{t} तक · {n}% प्रकाशित',
    moon: 'चंद्र',
    prevWeek: 'पिछला सप्ताह',
    nextWeek: 'अगला सप्ताह',
    weekWord: 'सप्ताह',
    closeWeekDetails: 'सप्ताह विवरण बंद करें',
    notes: 'नोट्स',
    notePh: 'सप्ताह {w} में क्या महत्वपूर्ण है? लिखें…',
    rateWeek: 'इस सप्ताह को रेट करें',
    weekRatingAria: 'सप्ताह रेटिंग',
    illuminated100: '१००% प्रकाशित',
    darkMoonNight: 'अंधेरी अमावस्या',
    todayTrendLit: '{trend} · आज {n}% प्रकाशित',
    waxingMoon: 'शुक्ल चंद्र',
    waningMoon: 'कृष्ण चंद्र',
    growingFull: '{full} की ओर',
    waningNew: '{new} की ओर',
    weekOfTotal: 'सप्ताह {w} / {tot}',
    weekNotesTitle: 'सप्ताह {w} · नोट्स',
    wt1Title: 'पूरे वर्ष का नज़रिया',
    wt1Desc: 'सभी सप्ताह स्क्रॉल करें। ऋतु रंग और चंद्र बिंदु लय दिखाते हैं।',
    wt2Title: 'ऋतु रंग',
    wt2Desc: 'हर सप्ताह अपनी ऋतु से रंगा है — छह ऋतु या चार मौसम।',
    wt3Title: 'सप्ताह रेट करें',
    wt3Desc: '१–३ तारे: कठिन, ठीक, या मजबूत सप्ताह।',
    wt3Hint: '~०.४ सेकंड दबाएँ',
    wt4Title: 'नोट्स और सेटिंग्स',
    wt4Desc: 'नोट्स लिखें, सप्ताह गिनती बदलें, बैकअप और गाइड।',
    wtSkipAria: 'गाइड छोड़ें',
    wtSkip: 'छोड़ें',
    wtProgAria: 'गाइड प्रगति',
    wtBack: 'पीछे',
    wtNext: 'आगे',
    wtStart: 'शुरू करें',
    wtStepOf: 'चरण {i} / {n}'
  };

  function cfg() {
    var s = WC.state && WC.state.data;
    return {
      lang: (s && s.lang) || 'en',
      numerals: (s && s.numerals) || 'devanagari',
      terms: (s && s.terms) || 'indian'
    };
  }

  function isHindi() {
    return cfg().lang === 'hi';
  }

  function isStandardEn() {
    return cfg().lang === 'en' && cfg().terms === 'standard';
  }

  function num(n) {
    var s = String(n);
    var c = cfg();
    if (c.lang !== 'hi' || c.numerals === 'roman') return s;
    return s.replace(/\d/g, function (d) {
      return HI_DIGITS[+d];
    });
  }

  function fill(template, params) {
    if (!params) return template;
    return Object.keys(params).reduce(function (out, k) {
      var v = params[k];
      if (v !== undefined && v !== null && (k === 'n' || k === 'w' || k === 'i' || k === 'tot')) {
        v = num(v);
      }
      return out.replace(new RegExp('\\{' + k + '\\}', 'g'), String(v));
    }, template);
  }

  function t(key, params) {
    var dict = isHindi() ? HI_STRINGS : EN_STRINGS;
    var base = dict[key] || EN_STRINGS[key] || key;
    return fill(base, params);
  }

  function seasonName(key) {
    if (!key) return '';
    var k = String(key).toLowerCase();
    if (isHindi()) return SEASON_HI[k] || k;
    var map = {
      shishira: 'Shishira',
      vasanta: 'Vasanta',
      grishma: 'Grishma',
      varsha: 'Varsha',
      sharad: 'Sharad',
      hemanta: 'Hemanta',
      spring: 'Spring',
      summer: 'Summer',
      autumn: 'Autumn',
      winter: 'Winter'
    };
    return map[k] || key;
  }

  function nextEventName(enKey) {
    if (!isHindi()) return enKey;
    var m = {
      'summer solstice': 'ग्रीष्म संक्रांति',
      'autumn equinox': 'शरद विषुव',
      'winter solstice': 'शिशिर संक्रांति',
      'spring equinox': 'वसंत विषुव'
    };
    return m[enKey] || enKey;
  }

  function monthShort(m) {
    return isHindi() ? HI_MONTHS_SHORT[m] : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m];
  }

  function monthLong(m) {
    return isHindi() ? HI_MONTHS_LONG[m] : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m];
  }

  function weekdayShort(dow) {
    return isHindi() ? HI_WD_SHORT[dow] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dow];
  }

  function weekdayLong(dow) {
    return isHindi() ? HI_WD_LONG[dow] : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dow];
  }

  function formatClock(utcMs) {
    var d = new Date(utcMs);
    if (isHindi()) {
      var h = d.getHours();
      var m = d.getMinutes();
      var ap = h >= 12 ? 'अपर' : 'पूर्व';
      h = h % 12 || 12;
      return num(h) + ':' + (m < 10 ? '0' : '') + num(m) + ' ' + ap;
    }
    return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(d);
  }

  function fullMoonName() {
    if (isHindi()) return 'पूर्णिमा';
    return isStandardEn() ? 'Full Moon' : 'Full Moon (Purnima)';
  }

  function newMoonName() {
    if (isHindi()) return 'अमावस्या';
    return isStandardEn() ? 'New Moon' : 'New Moon (Amavasya)';
  }

  function trendName(paksha) {
    if (paksha === 'Shukla') {
      return isHindi() ? 'शुक्ल' : (isStandardEn() ? 'Waxing' : 'Shukla');
    }
    return isHindi() ? 'कृष्ण' : (isStandardEn() ? 'Waning' : 'Krishna');
  }

  function pakshaName(paksha) {
    return trendName(paksha);
  }

  function tithiUnit() {
    return isHindi() ? 'तिथि' : 'Tithi';
  }

  function tithiLabel(idx, isFull, isNew) {
    if (isFull) return fullMoonName();
    if (isNew) return newMoonName();
    if (isHindi()) return (idx < 15 ? 'शुक्ल' : 'कृष्ण') + ' तिथि';
    if (isStandardEn()) return 'Lunar day ' + (idx + 1);
    return 'Tithi ' + (idx + 1);
  }

  function applyDocumentLang() {
    var el = document.documentElement;
    if (!el) return;
    if (isHindi()) {
      el.lang = 'hi';
      document.title = 'सप्ताह कैलेंडर';
    } else {
      el.lang = 'en';
      document.title = 'Week Calendar';
    }
  }

  WC.i18n = {
    t: t,
    num: num,
    isHindi: isHindi,
    isStandardEn: isStandardEn,
    seasonName: seasonName,
    nextEventName: nextEventName,
    monthShort: monthShort,
    monthLong: monthLong,
    weekdayShort: weekdayShort,
    weekdayLong: weekdayLong,
    formatClock: formatClock,
    tithiLabel: tithiLabel,
    trendName: trendName,
    fullMoonName: fullMoonName,
    newMoonName: newMoonName,
    tithiUnit: tithiUnit,
    pakshaName: pakshaName,
    applyDocumentLang: applyDocumentLang
  };
})(typeof window !== 'undefined' ? window : globalThis);