/*
 Internationalization (English: Indian/Standard terms, Hindi: pure Devanagari with
 Devanagari/Roman numerals) + Shared Geometric Season & Custom 3-Star Rating SVG Icons.
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};

  var DEV_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

  var WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var WEEKDAYS_EN_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var WEEKDAYS_HI = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'];
  var WEEKDAYS_HI_LONG = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];

  var MONTHS_SHORT_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTHS_LONG_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var MONTHS_SHORT_HI = ['जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुला', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'];
  var MONTHS_LONG_HI = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];

  var SEASONS = {
    shishira: { hi: 'शिशिर',   en_in: 'Shishira', en_std: 'Peak Winter' },
    vasanta:  { hi: 'वसंत',    en_in: 'Vasanta',  en_std: 'Spring' },
    grishma:  { hi: 'ग्रीष्म', en_in: 'Grishma',  en_std: 'Summer' },
    varsha:   { hi: 'वर्षा',   en_in: 'Varsha',   en_std: 'Monsoon' },
    sharad:   { hi: 'शरद',    en_in: 'Sharad',   en_std: 'Autumn' },
    hemanta:  { hi: 'हेमंत',   en_in: 'Hemanta',  en_std: 'Pre-Winter' },
    spring:   { hi: 'वसंत',    en_in: 'Spring',   en_std: 'Spring' },
    summer:   { hi: 'ग्रीष्म', en_in: 'Summer',   en_std: 'Summer' },
    autumn:   { hi: 'शरद',    en_in: 'Autumn',   en_std: 'Autumn' },
    winter:   { hi: 'शीत',    en_in: 'Winter',   en_std: 'Winter' }
  };

  var NEXT_EVENTS = {
    'summer solstice': { hi: 'ग्रीष्म संक्रांति', en: 'summer solstice' },
    'autumn equinox':  { hi: 'शरद विषुव',       en: 'autumn equinox' },
    'winter solstice': { hi: 'शीत संक्रांति',    en: 'winter solstice' },
    'spring equinox':  { hi: 'वसंत विषुव',       en: 'spring equinox' }
  };

  var TITHI_EN = [
    'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
    'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
    'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima',
    'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
    'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
    'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya'
  ];

  var TITHI_HI = [
    'प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पंचमी',
    'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी',
    'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी', 'पूर्णिमा',
    'प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पंचमी',
    'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी',
    'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी', 'अमावस्या'
  ];

  var STRINGS = {
    en: {
      brand: 'Week Calendar',
      tabAll: 'All weeks',
      tabCur: 'Current week',
      settings: 'Settings',
      settingsSub: 'Changes save automatically',
      closeSettings: 'Close settings',
      close: 'Close',
      done: 'Done',
      cancel: 'Cancel',
      prevYear: 'Previous year',
      nextYear: 'Next year',
      prevWeek: 'Previous week',
      nextWeek: 'Next week',
      thisWeek: 'This week',
      today: 'Today',
      wkCol: 'WK',
      weekWord: 'Week',
      weekShortPrefix: 'W',
      season: 'Season',
      moon: 'Moon',
      notes: 'Notes',
      rateWeek: 'Rate this week',
      weekRatingAria: 'Week rating',
      curWeekRatingAria: 'Current week rating',
      quickRatingAria: 'Quick week rating',
      starAria1: '1 star',
      starAria2: '2 stars',
      starAria3: '3 stars',
      ratedStars: '{n} stars',
      ratedStar1: '1 star',
      hasNotes: 'has notes',
      notePh: 'What matters most in Week {w}? Capture your focus, small wins, or reflections…',
      notePhGeneric: 'Write your notes…',
      weekNotesTitle: 'Week {w} · Notes',
      weekNotesFallback: 'Week Notes',
      autoSaves: 'Auto-saves',
      saving: 'Saving…',
      saved: 'Saved',
      noteLimitToast: 'Note limit is {n} characters per week.',
      bold: 'Bold',
      italic: 'Italic',
      strike: 'Strikethrough',
      bulletList: 'Bullet list',
      numList: 'Numbered list',
      noteFmt: 'Note formatting',
      yearProgress: 'Year progress',
      pctOfYear: '{pct}% of {yr} · Day {d} of {tot}',
      weeksLeft1: '{n} week left',
      weeksLeftN: '{n} weeks left',
      weekOfTotal: 'Week {w} of {tot}',
      daysLeftArrow: '{d}d left → {next}',
      daysArrow: '{d}d → {next}',
      openWeek: 'Open week →',
      weekAgo1: '{n} week ago',
      weeksAgoN: '{n} weeks ago',
      inWeek1: 'In {n} week',
      inWeeksN: 'In {n} weeks',
      closeWeekDetails: 'Close week details',
      weekQuickPeek: 'Week quick peek',
      openSeasonWheel: 'Open season year wheel: {name}',
      openMoonWheel: 'Open lunar cycle: {name}',
      seasonWheelAria: 'Season wheel',
      moonWheelAria: 'Moon phase wheel',
      seasonSliderAria: 'Season wheel — drag or tap to explore seasons',
      moonSliderAria: 'Moon phase wheel — drag or tap to explore the lunar cycle',
      dismiss: 'Dismiss',
      litPct: '{n}% lit',
      illuminated100: '100% illuminated',
      darkMoonNight: 'Dark moon night',
      fullMoonLit: 'Full Moon · 100% lit',
      newMoonLit: 'New Moon · 0% lit',
      twoDayTithi: '2-day Tithi · {n}% lit',
      tillClockLit: 'Till {t} · {n}% lit',
      todayTrendLit: 'Today · {trend} · {n}% lit',
      waxingMoon: 'Waxing Moon',
      waningMoon: 'Waning Moon',
      growingFull: 'Growing toward {full}',
      waningNew: 'Waning toward {new}',
      firstQuarter: 'First Quarter',
      lastQuarter: 'Last Quarter',
      waxingCrescent: 'Waxing Crescent',
      waxingGibbous: 'Waxing Gibbous',
      waningGibbous: 'Waning Gibbous',
      waningCrescent: 'Waning Crescent',
      lunarRhythmTitle: 'Lunar rhythm',
      /* Settings */
      theme: 'Theme',
      themeSub: 'Match device or lock Light / Dark',
      themeAuto: 'Auto',
      themeLight: 'Light',
      themeDark: 'Dark',
      language: 'Language',
      languageSub: 'App interface & calendar script',
      langEn: 'English',
      langHi: 'हिन्दी',
      numerals: 'Numerals',
      numeralsSub: 'Script for dates & week numbers',
      numDev: 'देवनागरी (१२३)',
      numRom: 'रोमन (123)',
      namingStyle: 'Naming style',
      namingStyleSub: 'Season & lunar labels across app',
      namingIndian: 'Indian',
      namingStandard: 'Standard',
      seasonPalette: 'Season palette',
      seasonPaletteSub: 'Colours each week by natural seasonal shift',
      seaInTitle: 'India · 6 Seasons',
      seaInDesc: 'Shishira (winter), Vasanta (spring), Grishma (summer), Varsha (monsoon), Sharad (autumn), Hemanta (pre-winter).',
      seaInDescStd: 'Peak Winter, Spring, Summer, Monsoon, Autumn, Pre-Winter.',
      seaNTitle: 'Northern Hemisphere',
      seaNDesc: 'Europe, USA, Canada, Japan: 4 seasons — Spring (Mar–May), Summer (Jun–Aug), Autumn (Sep–Nov), Winter (Dec–Feb).',
      seaSTitle: 'Southern Hemisphere',
      seaSDesc: 'Australia, New Zealand, South Africa, Brazil: Summer (Dec–Feb) and Winter (Jun–Aug).',
      lunarRhythm: 'Lunar rhythm',
      lunarRhythmSub: 'Full Moon, New Moon & Moon phase',
      monthHighlight: 'Month highlights',
      monthHighlightSub: 'Soft colour shading & month borders',
      monthTint: 'Colour style',
      monthTintSub: 'Two-tone month pairs or per-week season tint',
      mhStone: 'Sand & Slate',
      mhSage: 'Sage & Sand',
      mhDusk: 'Dusk & Clay',
      mhSeason: 'Season',
      cycleRange: 'Cycle {a} – {b}',
      on: 'On',
      off: 'Off',
      numbering: 'Numbering',
      weekNumberingAria: 'Week numbering',
      modeIsoHint: 'ISO 8601 · Always starts Monday',
      modeJan1Hint: 'Week 1 contains Jan 1',
      modeJan1: 'Jan 1',
      modeIso: 'ISO 8601',
      weekStarts: 'Week starts',
      weekStartsSub: 'First column of each week',
      sunShort: 'Sun',
      monShort: 'Mon',
      backupSync: 'Backup & Sync',
      storedPrivately: 'Stored privately on this device',
      deviceSummary: '{n} note{ns} · {r} rating{rs} on this device',
      personalData: 'Personal Data',
      personalDataSub: 'Notes & ratings only',
      exportBtn: 'Export',
      importBtn: 'Import',
      exportNotesHead: 'Export notes & ratings',
      importNotesHead: 'Import notes & ratings',
      downloadJson: 'Download .json',
      copyJson: 'Copy JSON',
      copiedTick: 'Copied ✓',
      chooseJson: 'Choose .json file',
      pasteDataPh: 'Or paste your exported notes JSON here…',
      restoreData: 'Restore data',
      replaceConfirm: 'Replace with {n} notes & {r} ratings?',
      settingsPreset: 'Settings Preset',
      settingsPresetSub: 'Shareable · no notes included',
      shareSetHead: 'Share theme, seasons & rules',
      applySetHead: 'Apply shared settings',
      pasteSetPh: 'Or paste a shared settings JSON here…',
      applySettings: 'Apply settings',
      appGuide: 'App Guide',
      appGuideSub: 'Seasons, ribbon scrubber, peek & notes',
      showGuide: 'Show guide',
      toastImported: 'Imported {n} note{ns} & {r} rating{rs}.',
      toastSetApplied: 'Settings applied — your notes & ratings are untouched.',
      toastDataDl: 'Personal data JSON downloaded.',
      toastDataCp: 'Notes & ratings JSON copied.',
      toastSetDl: 'Settings preset downloaded.',
      toastSetCp: 'Shareable settings JSON copied.',
      toastDlBlocked: 'Download blocked — try Copy JSON.',
      toastCpBlocked: 'Copy blocked here — use Download .json.',
      toastFileTooBig: 'File too large (max 2 MB JSON).',
      toastFileReadErr: 'Could not read file.',
      toastTabSync: 'Calendar settings updated in another tab.',
      toastSaveErr: 'Could not save changes — device storage may be full or restricted.',
      /* Walkthrough */
      wtSkip: 'Skip tour',
      wtSkipAria: 'Skip tour and close',
      wtBack: 'Back',
      wtNext: 'Next',
      wtStart: 'Get started',
      wtStepOf: 'Step {i} of {n}',
      wtProgAria: 'Walkthrough progress',
      wt1Title: 'All weeks at a glance',
      wt1Desc: 'Each row is a week, tinted by season. Tap any week to open it, or hold to peek.',
      wt2Title: 'Glide through the year',
      wt2Desc: 'Slide left or right on this bar to smoothly scrub across every week.',
      wt3Title: 'Your current week',
      wt3Desc: 'Jot quick notes and rate your week with 1–3 stars. Everything saves on this device.',
      wt3Hint: '~0.4s hold',
      wt4Title: 'Season & Moon dials',
      wt4Desc: 'Drag the ring to explore seasons across the year, or switch to Moon above.',
      wtTapHint: 'Drag ring to explore',
      inThisWeek: 'इस सप्ताह {event} · {date}',
      thisWeekDot: 'यह सप्ताह · {date}',
      inThisWeek: '{event} this week · {date}',
      thisWeekDot: 'This week · {date}'
    },
    hi: {
      brand: 'सप्ताह कैलेंडर',
      tabAll: 'सभी सप्ताह',
      tabCur: 'वर्तमान सप्ताह',
      settings: 'सेटिंग्स',
      settingsSub: 'बदलाव अपने-आप सेव होते हैं',
      closeSettings: 'सेटिंग्स बंद करें',
      close: 'बंद करें',
      done: 'पूर्ण',
      cancel: 'रद्द करें',
      prevYear: 'पिछला वर्ष',
      nextYear: 'अगला वर्ष',
      prevWeek: 'पिछला सप्ताह',
      nextWeek: 'अगला सप्ताह',
      thisWeek: 'यह सप्ताह',
      today: 'आज',
      wkCol: 'सप्ताह',
      weekWord: 'सप्ताह',
      weekShortPrefix: 'स',
      season: 'ऋतु',
      moon: 'चंद्रमा',
      notes: 'नोट्स',
      rateWeek: 'सप्ताह की रेटिंग',
      weekRatingAria: 'सप्ताह की रेटिंग',
      curWeekRatingAria: 'वर्तमान सप्ताह की रेटिंग',
      quickRatingAria: 'त्वरित सप्ताह रेटिंग',
      starAria1: '१ सितारा',
      starAria2: '२ सितारे',
      starAria3: '३ सितारे',
      ratedStars: '{n} सितारे',
      ratedStar1: '१ सितारा',
      hasNotes: 'नोट्स हैं',
      notePh: 'सप्ताह {w} में क्या महत्वपूर्ण है? अपने लक्ष्य, जीत या विचार लिखें…',
      notePhGeneric: 'अपने नोट्स लिखें…',
      weekNotesTitle: 'सप्ताह {w} · नोट्स',
      weekNotesFallback: 'सप्ताह नोट्स',
      autoSaves: 'ऑटो-सेव',
      saving: 'सेव हो रहा है…',
      saved: 'सेव हुआ',
      noteLimitToast: 'प्रति सप्ताह अधिकतम {n} अक्षरों की सीमा है।',
      bold: 'बोल्ड',
      italic: 'इटैलिक',
      strike: 'स्ट्राइकथ्रू',
      bulletList: 'बुलेट सूची',
      numList: 'क्रमांकित सूची',
      noteFmt: 'नोट फ़ॉर्मेटिंग',
      yearProgress: 'वर्ष की प्रगति',
      pctOfYear: '{yr} का {pct}% · दिन {d} / {tot}',
      weeksLeft1: '{n} सप्ताह शेष',
      weeksLeftN: '{n} सप्ताह शेष',
      weekOfTotal: 'सप्ताह {w} / {tot}',
      daysLeftArrow: '{d} दिन शेष → {next}',
      daysArrow: '{d} दिन → {next}',
      openWeek: 'सप्ताह खोलें →',
      weekAgo1: '{n} सप्ताह पहले',
      weeksAgoN: '{n} सप्ताह पहले',
      inWeek1: '{n} सप्ताह बाद',
      inWeeksN: '{n} सप्ताह बाद',
      closeWeekDetails: 'सप्ताह विवरण बंद करें',
      weekQuickPeek: 'सप्ताह झलक',
      openSeasonWheel: 'ऋतु चक्र खोलें: {name}',
      openMoonWheel: 'चंद्र चक्र खोलें: {name}',
      seasonWheelAria: 'ऋतु चक्र',
      moonWheelAria: 'चंद्र कला चक्र',
      seasonSliderAria: 'ऋतु चक्र — ऋतुएँ देखने के लिए घुमाएँ या टैप करें',
      moonSliderAria: 'चंद्र चक्र — चंद्र कलाएँ देखने के लिए घुमाएँ या टैप करें',
      dismiss: 'बंद करें',
      litPct: '{n}% प्रकाशित',
      illuminated100: '१००% प्रकाशित',
      darkMoonNight: 'अमावस्या की रात्रि',
      fullMoonLit: 'पूर्ण चंद्र · १००% प्रकाशित',
      newMoonLit: 'अमावस्या · ०% प्रकाशित',
      twoDayTithi: '२-दिवसीय तिथि · {n}% प्रकाशित',
      tillClockLit: '{t} तक · {n}% प्रकाशित',
      todayTrendLit: 'आज · {trend} · {n}% प्रकाशित',
      waxingMoon: 'शुक्ल पक्ष',
      waningMoon: 'कृष्ण पक्ष',
      growingFull: '{full} की ओर बढ़ता हुआ',
      waningNew: '{new} की ओर घटता हुआ',
      firstQuarter: 'प्रथम चतुर्थांश',
      lastQuarter: 'अंतिम चतुर्थांश',
      waxingCrescent: 'शुक्ल बालचंद्र',
      waxingGibbous: 'शुक्ल वर्धमान',
      waningGibbous: 'कृष्ण क्षीयमाण',
      waningCrescent: 'कृष्ण बालचंद्र',
      lunarRhythmTitle: 'चंद्र चक्र',
      /* Settings */
      theme: 'थीम',
      themeSub: 'डिवाइस के अनुसार या लाइट / डार्क चुनें',
      themeAuto: 'ऑटो',
      themeLight: 'लाइट',
      themeDark: 'डार्क',
      language: 'भाषा',
      languageSub: 'ऐप की भाषा और लिपि चुनें',
      langEn: 'English',
      langHi: 'हिन्दी',
      numerals: 'अंक',
      numeralsSub: 'तिथि और सप्ताह संख्या की शैली',
      numDev: 'देवनागरी (१२३)',
      numRom: 'रोमन (123)',
      namingStyle: 'नामकरण शैली',
      namingStyleSub: 'ऋतु और चंद्र नामों की शैली',
      namingIndian: 'भारतीय',
      namingStandard: 'मानक',
      seasonPalette: 'ऋतु पैलेट',
      seasonPaletteSub: 'प्राकृतिक ऋतु परिवर्तन के अनुसार सप्ताह के रंग',
      seaInTitle: 'भारत · ६ ऋतुएँ',
      seaInDesc: 'शिशिर, वसंत, ग्रीष्म, वर्षा, शरद और हेमंत।',
      seaInDescStd: 'शिशिर, वसंत, ग्रीष्म, वर्षा, शरद और हेमंत।',
      seaNTitle: 'उत्तरी गोलार्ध',
      seaNDesc: 'यूरोप, अमेरिका, कनाडा, जापान: ४ ऋतुएँ — वसंत, ग्रीष्म, शरद, शीत।',
      seaSTitle: 'दक्षिणी गोलार्ध',
      seaSDesc: 'ऑस्ट्रेलिया, न्यूज़ीलैंड, दक्षिण अफ़्रीका, ब्राज़ील: ग्रीष्म (दिस–फ़र) और शीत (जून–अग)।',
      lunarRhythm: 'चंद्र चक्र',
      lunarRhythmSub: 'पूर्णिमा, अमावस्या और चंद्र कला',
      monthHighlight: 'महीना हाइलाइट',
      monthHighlightSub: 'हल्का रंग शेड और महीना सीमा रेखा',
      monthTint: 'रंग शैली',
      monthTintSub: 'दो-रंग महीना जोड़ी या हर सप्ताह का ऋतु रंग',
      mhStone: 'रेत और स्लेट',
      mhSage: 'सेज और रेत',
      mhDusk: 'साँझ और मिट्टी',
      mhSeason: 'ऋतु',
      cycleRange: 'चक्र {a} – {b}',
      on: 'चालू',
      off: 'बंद',
      numbering: 'सप्ताह गणना',
      weekNumberingAria: 'सप्ताह गणना',
      modeIsoHint: 'ISO 8601 · हमेशा सोमवार से प्रारंभ',
      modeJan1Hint: 'सप्ताह १ में १ जनवरी शामिल',
      modeJan1: '१ जनवरी',
      modeIso: 'ISO 8601',
      weekStarts: 'सप्ताह प्रारंभ',
      weekStartsSub: 'सप्ताह का पहला दिन',
      sunShort: 'रवि',
      monShort: 'सोम',
      backupSync: 'बैकअप और सिंक',
      storedPrivately: 'इस डिवाइस पर निजी रूप से सुरक्षित',
      deviceSummary: 'इस डिवाइस पर {n} नोट्स · {r} रेटिंग',
      personalData: 'निजी डेटा',
      personalDataSub: 'केवल नोट्स और रेटिंग',
      exportBtn: 'एक्सपोर्ट',
      importBtn: 'इम्पोर्ट',
      exportNotesHead: 'नोट्स और रेटिंग एक्सपोर्ट करें',
      importNotesHead: 'नोट्स और रेटिंग इम्पोर्ट करें',
      downloadJson: '.json डाउनलोड करें',
      copyJson: 'JSON कॉपी करें',
      copiedTick: 'कॉपी हुआ ✓',
      chooseJson: '.json फ़ाइल चुनें',
      pasteDataPh: 'या अपना एक्सपोर्ट किया गया JSON यहाँ पेस्ट करें…',
      restoreData: 'डेटा रीस्टोर करें',
      replaceConfirm: '{n} नोट्स और {r} रेटिंग से बदलें?',
      settingsPreset: 'सेटिंग्स प्रीसेट',
      settingsPresetSub: 'शेयर करने योग्य · नोट्स शामिल नहीं',
      shareSetHead: 'थीम, ऋतुएँ और नियम शेयर करें',
      applySetHead: 'शेयर की गई सेटिंग्स लागू करें',
      pasteSetPh: 'या शेयर किया गया सेटिंग्स JSON यहाँ पेस्ट करें…',
      applySettings: 'सेटिंग्स लागू करें',
      appGuide: 'ऐप गाइड',
      appGuideSub: 'ऋतुएँ, रिबन स्क्रबर, झलक और नोट्स',
      showGuide: 'गाइड देखें',
      toastImported: '{n} नोट्स और {r} रेटिंग इम्पोर्ट की गईं।',
      toastSetApplied: 'सेटिंग्स लागू हुईं — आपके नोट्स सुरक्षित हैं।',
      toastDataDl: 'निजी डेटा JSON डाउनलोड हुआ।',
      toastDataCp: 'नोट्स और रेटिंग JSON कॉपी हुआ।',
      toastSetDl: 'सेटिंग्स प्रीसेट डाउनलोड हुआ।',
      toastSetCp: 'सेटिंग्स JSON कॉपी हुआ।',
      toastDlBlocked: 'डाउनलोड अवरुद्ध — JSON कॉपी करें।',
      toastCpBlocked: 'कॉपी अवरुद्ध — .json डाउनलोड करें।',
      toastFileTooBig: 'फ़ाइल बहुत बड़ी है (अधिकतम २ MB JSON)।',
      toastFileReadErr: 'फ़ाइल पढ़ी नहीं जा सकी।',
      toastTabSync: 'अन्य टैब में कैलेंडर सेटिंग्स अपडेट हुईं।',
      toastSaveErr: 'बदलाव सेव नहीं हो सके — डिवाइस स्टोरेज भरा हो सकता है।',
      /* Walkthrough */
      wtSkip: 'छोड़ें',
      wtSkipAria: 'गाइड छोड़ें और बंद करें',
      wtBack: 'पीछे',
      wtNext: 'आगे',
      wtStart: 'शुरू करें',
      wtStepOf: 'चरण {i} / {n}',
      wtProgAria: 'गाइड प्रगति',
      wt1Title: 'सभी सप्ताह एक नज़र में',
      wt1Desc: 'हर पंक्ति एक सप्ताह है, ऋतु के रंग में। खोलने के लिए टैप करें या झलक के लिए दबाए रखें।',
      wt2Title: 'वर्ष में सहजता से घूमें',
      wt2Desc: 'इस पट्टी को बाएँ-दाएँ खिसकाकर किसी भी सप्ताह पर आसानी से पहुँचें।',
      wt3Title: 'आपका वर्तमान सप्ताह',
      wt3Desc: 'नोट्स लिखें और १–३ सितारों से रेटिंग दें। सब कुछ इसी डिवाइस पर सुरक्षित रहता है।',
      wt3Hint: '~०.४ सेकंड दबाएँ',
      wt4Title: 'ऋतु और चंद्रमा चक्र',
      wt4Desc: 'वर्ष की ऋतुएँ देखने के लिए चक्र घुमाएँ, या ऊपर से चंद्रमा चुनें।',
      wtTapHint: 'चक्र घुमाकर देखें',
      inThisWeek: 'इस सप्ताह {event} · {date}',
      thisWeekDot: 'यह सप्ताह · {date}'
    }
  };

  function getPrefs() {
    var st = WC.state && WC.state.data;
    return {
      lang: (st && st.lang === 'hi') ? 'hi' : 'en',
      numerals: (st && st.numerals === 'roman') ? 'roman' : 'devanagari',
      terms: (st && st.terms === 'standard') ? 'standard' : 'indian'
    };
  }

  function isHindi() {
    return getPrefs().lang === 'hi';
  }

  function isStandardEn() {
    var p = getPrefs();
    return p.lang === 'en' && p.terms === 'standard';
  }

  function num(val) {
    var str = String(val == null ? '' : val);
    var p = getPrefs();
    if (p.lang !== 'hi' || p.numerals !== 'devanagari') return str;
    return str.replace(/[0-9]/g, function (d) { return DEV_DIGITS[+d]; });
  }

  function t(key, vars) {
    var p = getPrefs();
    var dict = STRINGS[p.lang] || STRINGS.en;
    var out = dict[key] !== undefined ? dict[key] : (STRINGS.en[key] !== undefined ? STRINGS.en[key] : key);
    if (vars) {
      var ks = Object.keys(vars);
      for (var i = 0; i < ks.length; i++) {
        var k = ks[i];
        var v = vars[k];
        if (typeof v === 'number') v = num(v);
        out = out.split('{' + k + '}').join(String(v));
      }
    }
    if (p.lang === 'hi' && p.numerals === 'roman') {
      out = out.replace(/[०-९]/g, function (ch) {
        var idx = DEV_DIGITS.indexOf(ch);
        return idx >= 0 ? String(idx) : ch;
      });
    }
    return out;
  }

  function seasonKey(name) {
    var s = String(name || '').toLowerCase().trim();
    if (s === 'shishira' || s === 'peak winter' || s === 'शिशिर') return 'shishira';
    if (s === 'vasanta' || s === 'वसंत') return 'vasanta';
    if (s === 'grishma' || s === 'ग्रीष्म') return 'grishma';
    if (s === 'varsha' || s === 'monsoon' || s === 'वर्षा') return 'varsha';
    if (s === 'sharad' || s === 'शरद') return 'sharad';
    if (s === 'hemanta' || s === 'pre-winter' || s === 'हेमंत') return 'hemanta';
    if (s === 'spring') return 'spring';
    if (s === 'summer') return 'summer';
    if (s === 'autumn') return 'autumn';
    if (s === 'winter' || s === 'शीत') return 'winter';
    return 'shishira';
  }

  function seasonName(keyOrName) {
    var k = seasonKey(keyOrName);
    var entry = SEASONS[k];
    if (!entry) return String(keyOrName || '');
    var p = getPrefs();
    if (p.lang === 'hi') return entry.hi;
    return p.terms === 'standard' ? entry.en_std : entry.en_in;
  }

  function nextEventName(rawNext) {
    var low = String(rawNext || '').toLowerCase().trim();
    if (NEXT_EVENTS[low]) {
      return isHindi() ? NEXT_EVENTS[low].hi : NEXT_EVENTS[low].en;
    }
    return seasonName(rawNext);
  }

  function monthShort(mIdx) {
    var arr = isHindi() ? MONTHS_SHORT_HI : MONTHS_SHORT_EN;
    return arr[((mIdx % 12) + 12) % 12];
  }

  function monthLong(mIdx) {
    var arr = isHindi() ? MONTHS_LONG_HI : MONTHS_LONG_EN;
    return arr[((mIdx % 12) + 12) % 12];
  }

  function weekdayShort(dow) {
    var arr = isHindi() ? WEEKDAYS_HI : WEEKDAYS_EN;
    return arr[((dow % 7) + 7) % 7];
  }

  function weekdayLong(dow) {
    var arr = isHindi() ? WEEKDAYS_HI_LONG : WEEKDAYS_EN_LONG;
    return arr[((dow % 7) + 7) % 7];
  }

  function fullMoonName() {
    if (isHindi()) return 'पूर्णिमा';
    return isStandardEn() ? 'Full Moon' : 'Purnima';
  }

  function newMoonName() {
    if (isHindi()) return 'अमावस्या';
    return isStandardEn() ? 'New Moon' : 'Amavasya';
  }

  function pakshaName(paksha) {
    var isShukla = paksha === 'Shukla';
    if (isHindi()) return isShukla ? 'शुक्ल' : 'कृष्ण';
    if (isStandardEn()) return isShukla ? 'Waxing' : 'Waning';
    return isShukla ? 'Shukla' : 'Krishna';
  }

  function trendName(paksha) {
    var isShukla = paksha === 'Shukla';
    if (isHindi()) return isShukla ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष';
    return isShukla ? 'Waxing' : 'Waning';
  }

  function tithiUnit() {
    if (isHindi()) return 'तिथि';
    return isStandardEn() ? 'Day' : 'Tithi';
  }

  function tithiLabel(tithiIdx0, isFull, isNew) {
    if (isFull) return fullMoonName();
    if (isNew) return newMoonName();
    var idx = Math.max(0, Math.min(29, tithiIdx0));
    var p = getPrefs();
    if (p.lang === 'hi') {
      if (idx === 14) return 'पूर्णिमा';
      if (idx === 29) return 'अमावस्या';
      var pkHi = idx < 15 ? 'शुक्ल' : 'कृष्ण';
      return pkHi + ' ' + TITHI_HI[idx];
    }
    if (p.terms === 'standard') {
      if (idx === 14) return 'Full Moon';
      if (idx === 29) return 'New Moon';
      if (idx < 6) return 'Waxing Crescent';
      if (idx <= 8) return 'First Quarter';
      if (idx < 14) return 'Waxing Gibbous';
      if (idx < 21) return 'Waning Gibbous';
      if (idx <= 23) return 'Last Quarter';
      return 'Waning Crescent';
    }
    if (idx === 14) return 'Purnima';
    if (idx === 29) return 'Amavasya';
    var pkEn = idx < 15 ? 'Shukla' : 'Krishna';
    return pkEn + ' ' + TITHI_EN[idx];
  }

  function formatClock(utcMs) {
    var d = new Date(utcMs);
    var h = d.getHours();
    var m = d.getMinutes();
    var isPm = h >= 12;
    var h12 = h % 12 || 12;
    var mm = (m < 10 ? '0' : '') + m;
    if (isHindi()) {
      var period = h < 5 ? 'रात' : (h < 12 ? 'सुबह' : (h < 17 ? 'दोपहर' : (h < 20 ? 'शाम' : 'रात')));
      return period + ' ' + num(h12) + ':' + num(mm);
    }
    return h12 + ':' + mm + ' ' + (isPm ? 'PM' : 'AM');
  }

  function compassLabels() {
    if (isHindi()) {
      return [
        { lbl: 'जन', deg: 0 },
        { lbl: 'अप्रै', deg: 90 },
        { lbl: 'जुला', deg: 180 },
        { lbl: 'अक्टू', deg: 270 }
      ];
    }
    return [
      { lbl: 'JAN', deg: 0 },
      { lbl: 'APR', deg: 90 },
      { lbl: 'JUL', deg: 180 },
      { lbl: 'OCT', deg: 270 }
    ];
  }

  function stripScaleLabels() {
    return isHindi()
      ? ['जन', 'अप्रै', 'जुला', 'अक्टू', 'दिस']
      : ['Jan', 'Apr', 'Jul', 'Oct', 'Dec'];
  }

  /* ── Shared Geometric Season Icons (24×24 viewBox — 100% synced with Season Wheel) ── */
  function polarPt(cx, cy, r, deg) {
    var rad = (deg - 90) * Math.PI / 180;
    return { x: (cx + r * Math.cos(rad)).toFixed(2), y: (cy + r * Math.sin(rad)).toFixed(2) };
  }

  function seasonIconInner(iconKey, color) {
    var k = seasonKey(iconKey);
    var c = color || 'currentColor';
    if (k === 'vasanta' || k === 'spring') {
      var petals = [0, 72, 144, 216, 288];
      var out = '';
      for (var i = 0; i < petals.length; i++) {
        var pt = polarPt(12, 12, 4.6, petals[i]);
        out += '<circle cx="' + pt.x + '" cy="' + pt.y + '" r="3.1" fill="' + c + '" fill-opacity="0.18" stroke="' + c + '" stroke-width="1.65"/>';
      }
      out += '<circle cx="12" cy="12" r="2.1" fill="' + c + '" stroke="none"/>';
      return out;
    }
    if (k === 'grishma' || k === 'summer') {
      var sun = '<circle cx="12" cy="12" r="4.4" fill="' + c + '" fill-opacity="0.2" stroke="' + c + '" stroke-width="1.85"/>';
      for (var r = 0; r < 8; r++) {
        var a = polarPt(12, 12, 7.2, r * 45);
        var b = polarPt(12, 12, 9.7, r * 45);
        sun += '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '"/>';
      }
      return sun;
    }
    if (k === 'varsha') {
      return (
        '<path d="M7.5 14.2h9.2a3.3 3.3 0 0 0 .4-6.56A4.8 4.8 0 0 0 7.7 6.8a3.6 3.6 0 0 0-.2 7.4Z" fill="' + c + '" fill-opacity="0.18"/>' +
        '<line x1="8.4" y1="17.2" x2="7.4" y2="19.8"/>' +
        '<line x1="12.4" y1="17.2" x2="11.4" y2="19.8"/>' +
        '<line x1="16.4" y1="17.2" x2="15.4" y2="19.8"/>'
      );
    }
    if (k === 'sharad' || k === 'autumn') {
      return (
        '<path d="M18.6 5.4c-5.8.2-10.4 3.1-11.9 8.7-.6 2.1.4 3.8 2.5 3.3 5.6-1.4 8.9-5.8 9.4-12Z" fill="' + c + '" fill-opacity="0.18"/>' +
        '<path d="M5.4 18.6c2.6-2.7 6.1-6.1 10.6-10.6"/>'
      );
    }
    if (k === 'hemanta') {
      return (
        '<path d="M12 3.8C12 3.8 6.4 10.4 6.4 14.3a5.6 5.6 0 0 0 11.2 0C17.6 10.4 12 3.8 12 3.8Z" fill="' + c + '" fill-opacity="0.18"/>' +
        '<path d="M9.8 14.6a2.3 2.3 0 0 0 2.3 2.2" stroke-width="1.6"/>'
      );
    }
    /* shishira / winter snowflake */
    var flk = '';
    for (var s = 0; s < 3; s++) {
      var p1 = polarPt(12, 12, 8.2, s * 60);
      var p2 = polarPt(12, 12, 8.2, s * 60 + 180);
      flk += '<line x1="' + p1.x + '" y1="' + p1.y + '" x2="' + p2.x + '" y2="' + p2.y + '"/>';
    }
    flk += '<circle cx="12" cy="12" r="2.3" fill="' + c + '" fill-opacity="0.26" stroke="' + c + '" stroke-width="1.6"/>';
    return flk;
  }

  function seasonSvg(iconKey, color, size, cls) {
    var sz = size || 14;
    var c = color || 'currentColor';
    return (
      '<svg class="sea-ico' + (cls ? ' ' + cls : '') + '" width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" ' +
      'fill="none" stroke="' + c + '" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      seasonIconInner(iconKey, c) +
      '</svg>'
    );
  }

  /* ── Custom-Designed Rounded 5-Point Star SVG (Intuitive 3-Star Rating System) ── */
  var STAR_PATH = 'M12 2.4c.42 0 .8.24.98.62l2.22 4.63 5.08.7c.42.06.77.35.9.76.13.4.02.85-.29 1.14l-3.7 3.55.9 5.05c.08.42-.1.84-.44 1.09-.35.25-.8.28-1.18.08L12 17.58l-4.47 2.44c-.38.2-.83.17-1.18-.08-.34-.25-.52-.67-.44-1.09l.9-5.05-3.7-3.55a1.08 1.08 0 0 1-.29-1.14c.13-.41.48-.7.9-.76l5.08-.7 2.22-4.63c.18-.38.56-.62.98-.62Z';

  function starSvg(size) {
    var sz = size || 22;
    return (
      '<svg class="star-svg" width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" aria-hidden="true">' +
        '<path d="' + STAR_PATH + '"/>' +
      '</svg>'
    );
  }

  function renderStarsHtml(opts) {
    var rate = opts.rate || 0;
    var id = opts.id || '';
    var dataAttr = opts.dataAttr || 'data-r';
    var ariaLabel = opts.ariaLabel || t('weekRatingAria');
    var extraCls = opts.extraCls || '';
    var size = opts.size || 22;
    var disabled = !!opts.disabled;
    var lvlCls = rate ? ' lvl-' + rate : '';
    var html = '<div class="star-bar' + lvlCls + (extraCls ? ' ' + extraCls : '') + (disabled ? ' off' : '') + '"' +
      (id ? ' id="' + id + '"' : '') +
      ' role="group" aria-label="' + ariaLabel + '">';
    for (var i = 1; i <= 3; i++) {
      var lit = i <= rate;
      var exact = i === rate;
      var lbl = t('starAria' + i);
      html +=
        '<button type="button" class="star-btn' + (lit ? ' lit' : '') + (exact ? ' exact' : '') + '" ' +
        dataAttr + '="' + i + '" ' +
        'aria-label="' + lbl + '" ' +
        'aria-pressed="' + exact + '"' +
        (disabled ? ' disabled aria-disabled="true"' : '') + '>' +
          starSvg(size) +
        '</button>';
    }
    html += '</div>';
    return html;
  }

  WC.i18n = {
    getPrefs: getPrefs,
    isHindi: isHindi,
    isStandardEn: isStandardEn,
    num: num,
    t: t,
    seasonKey: seasonKey,
    seasonName: seasonName,
    nextEventName: nextEventName,
    monthShort: monthShort,
    monthLong: monthLong,
    weekdayShort: weekdayShort,
    weekdayLong: weekdayLong,
    fullMoonName: fullMoonName,
    newMoonName: newMoonName,
    pakshaName: pakshaName,
    trendName: trendName,
    tithiUnit: tithiUnit,
    tithiLabel: tithiLabel,
    formatClock: formatClock,
    compassLabels: compassLabels,
    stripScaleLabels: stripScaleLabels
  };

  WC.icons = {
    seasonKey: seasonKey,
    seasonSvg: seasonSvg,
    seasonIconInner: seasonIconInner,
    starSvg: starSvg,
    renderStarsHtml: renderStarsHtml
  };
})(typeof window !== 'undefined' ? window : globalThis);
