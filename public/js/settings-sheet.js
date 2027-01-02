/*
 Settings bottom sheet:
 - Opens expanded by default via WC.sheet with primary × close icon and frosted scroll-blur header
 - Clean 4-Card hierarchy:
   1. Theme (top)
   2. Language (English | हिन्दी) + smooth sub-options (Numerals for Hindi, Naming style for English)
   3. Calendar & Rhythm (Season palette, Lunar rhythm, Numbering + smooth Week starts accordion)
   4. Backup & Sync (2 clean rows, 4 buttons at rest: Personal Data & Settings Preset) + App Guide
 - Full English & pure Devanagari Hindi localization via WC.i18n
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};

  var ICON_X = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>';
  var ICON_CLOSE_LG = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>';

  function copyToClipboard(text, onOk, onFail) {
    function legacyCopy() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      if (ok) onOk();
      else onFail();
    }

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(onOk, legacyCopy);
      } else {
        legacyCopy();
      }
    } catch (err) {
      legacyCopy();
    }
  }

  function isAndroidWebView() {
    return typeof navigator !== 'undefined' && /; wv\)/i.test(navigator.userAgent || '');
  }

  function downloadJson(filename, jsonStr, onOk, onFail) {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.shareText === 'function') {
        var shared = window.AndroidBridge.shareText(filename, jsonStr);
        if (shared) { onOk('Share sheet opened — save your JSON backup.'); return; }
      }
      if (isAndroidWebView()) {
        onFail('Direct download is unavailable in Android WebView — use Copy JSON.');
        return;
      }
      var blob = new Blob([jsonStr], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      onOk();
    } catch (err) {
      onFail();
    }
  }

  function open(ctx) {
    var colors = WC.colors;
    var store = WC.state;
    var sheet = WC.sheet;
    var i18n = WC.i18n;
    var t = i18n.t;
    var S = store.data;

    var activeDrawer = '';
    var pendingData = null;
    var confirmTimer = 0;
    var drScrollTimer = 0;
    var copyTimers = {};

    function segHtml(id, label, opts, current, extraCls) {
      return (
        '<div class="seg' + (extraCls ? ' ' + extraCls : '') + '" id="' + id + '" role="group" aria-label="' + label + '">' +
        opts.map(function (pair) {
          var on = pair[0] == current;
          return '<button data-v="' + pair[0] + '" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '">' + pair[1] + '</button>';
        }).join('') +
        '</div>'
      );
    }

    function headerMarkup() {
      return (
        '<div class="set-head">' +
          '<div><h3 id="set-title">' + t('settings') + '</h3><span class="set-sub">' + t('settingsSub') + '</span></div>' +
          '<button class="sh-x" id="set-done" aria-label="' + t('closeSettings') + '">' + ICON_CLOSE_LG + '</button>' +
        '</div>'
      );
    }

    var overlay = sheet.open({
      appEl: ctx.appEl,
      labelId: 'set-title',
      headerHtml: headerMarkup(),
      bodyHtml: '<div id="sb"></div>',
      onClose: function () {
        clearTimeout(confirmTimer);
        clearTimeout(drScrollTimer);
        Object.keys(copyTimers).forEach(function (k) { clearTimeout(copyTimers[k]); });
      },
      onAfterRemove: ctx.onSheetRemoved
    });
    var body = overlay.querySelector('#sb');

    function getSeasonOptions() {
      return [
        {
          val: 'in',
          title: t('seaInTitle'),
          desc: i18n.isStandardEn() ? t('seaInDescStd') : t('seaInDesc')
        },
        {
          val: 'n',
          title: t('seaNTitle'),
          desc: t('seaNDesc')
        },
        {
          val: 's',
          title: t('seaSTitle'),
          desc: t('seaSDesc')
        }
      ];
    }

    function mountBody() {
      var topEl = overlay.querySelector('.sh-top');
      if (topEl) topEl.innerHTML = headerMarkup();

      var seasonVal = S.hemi === 'auto' ? 'in' : S.hemi;
      var seasonCardsHtml = getSeasonOptions().map(function (opt) {
        var on = opt.val === seasonVal;
        return (
          '<button type="button" class="sea-opt' + (on ? ' on' : '') + '" data-h="' + opt.val + '" aria-pressed="' + on + '">' +
            '<span class="sea-opt-t">' + opt.title + '</span>' +
            '<span class="sea-opt-d">' + opt.desc + '</span>' +
          '</button>'
        );
      }).join('');

      var isHi = S.lang === 'hi';

      body.innerHTML =
        /* Card 1: Theme */
        '<div class="set-card">' +
          '<div class="set-row">' +
            '<div class="set-lbl">' + t('theme') + '<small>' + t('themeSub') + '</small></div>' +
            segHtml('t', t('theme'), [['auto', t('themeAuto')], ['light', t('themeLight')], ['dark', t('themeDark')]], S.theme, 'compact') +
          '</div>' +
        '</div>' +

        /* Card 2: Language & Script (Directly below Theme) */
        '<div class="set-card">' +
          '<div class="set-row">' +
            '<div class="set-lbl">' + t('language') + '<small>' + t('languageSub') + '</small></div>' +
            segHtml('lg', t('language'), [['en', t('langEn')], ['hi', t('langHi')]], S.lang, 'compact') +
          '</div>' +
          '<div class="set-collapse' + (isHi ? '' : ' closed') + '" id="set-num-wrap" aria-hidden="' + (!isHi) + '">' +
            '<div class="set-collapse-in">' +
              '<div class="set-row set-row-sub">' +
                '<div class="set-lbl">' + t('numerals') + '<small>' + t('numeralsSub') + '</small></div>' +
                segHtml('nm', t('numerals'), [['devanagari', 'देवनागरी (१२३)'], ['roman', 'रोमन (123)']], S.numerals, 'compact') +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="set-collapse' + (!isHi ? '' : ' closed') + '" id="set-terms-wrap" aria-hidden="' + isHi + '">' +
            '<div class="set-collapse-in">' +
              '<div class="set-row set-row-sub">' +
                '<div class="set-lbl">' + t('namingStyle') + '<small>' + t('namingStyleSub') + '</small></div>' +
                segHtml('tm', t('namingStyle'), [['indian', t('namingIndian')], ['standard', t('namingStandard')]], S.terms, 'compact') +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +

        /* Card 3: Calendar & Rhythm */
        '<div class="set-card">' +
          '<div class="set-row col">' +
            '<div class="set-top-line">' +
              '<div class="set-lbl">' + t('seasonPalette') + '<small>' + t('seasonPaletteSub') + '</small></div>' +
              '<div class="swatches" id="set-swatches" aria-hidden="true"></div>' +
            '</div>' +
            '<div class="sea-list" role="group" aria-label="' + t('seasonPalette') + '">' + seasonCardsHtml + '</div>' +
          '</div>' +
          '<div class="set-row">' +
            '<div class="set-lbl">' + t('lunarRhythm') + '<small>' + t('lunarRhythmSub') + '</small></div>' +
            segHtml('lu', t('lunarRhythm'), [[1, t('on')], [0, t('off')]], S.lunar, 'compact') +
          '</div>' +
          '<div class="set-row">' +
            '<div class="set-lbl">' + t('monthHighlight') + '<small>' + t('monthHighlightSub') + '</small></div>' +
            segHtml('mh', t('monthHighlight'), [[0, t('off')], [1, t('on')]], S.monthHighlight, 'compact') +
          '</div>' +
          '<div class="set-collapse' + (S.monthHighlight ? '' : ' closed') + '" id="set-mh-wrap" aria-hidden="' + (!S.monthHighlight) + '">' +
            '<div class="set-collapse-in">' +
              '<div class="set-row col set-row-sub">' +
                '<div class="set-lbl">' + t('monthTint') + '<small>' + t('monthTintSub') + '</small></div>' +
                '<div class="mh-pal-row" id="mp" role="group" aria-label="' + t('monthTint') + '">' +
                  '<button type="button" data-v="season" class="mh-pal-btn' + (S.monthPalette === 'season' ? ' on' : '') + '" aria-pressed="' + (S.monthPalette === 'season') + '"><i class="mh-sw mh-sw-season"></i>' + t('mhSeason') + '</button>' +
                  '<button type="button" data-v="stone" class="mh-pal-btn' + (S.monthPalette === 'stone' ? ' on' : '') + '" aria-pressed="' + (S.monthPalette === 'stone') + '"><i class="mh-sw mh-sw-stone"></i>' + t('mhStone') + '</button>' +
                  '<button type="button" data-v="sage" class="mh-pal-btn' + (S.monthPalette === 'sage' ? ' on' : '') + '" aria-pressed="' + (S.monthPalette === 'sage') + '"><i class="mh-sw mh-sw-sage"></i>' + t('mhSage') + '</button>' +
                  '<button type="button" data-v="dusk" class="mh-pal-btn' + (S.monthPalette === 'dusk' ? ' on' : '') + '" aria-pressed="' + (S.monthPalette === 'dusk') + '"><i class="mh-sw mh-sw-dusk"></i>' + t('mhDusk') + '</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="set-row">' +
            '<div class="set-lbl">' + t('numbering') + '<small id="set-mode-hint"></small></div>' +
            segHtml('m', t('weekNumberingAria'), [['jan1', t('modeJan1')], ['iso', t('modeIso')]], S.mode, 'compact') +
          '</div>' +
          '<div class="set-collapse' + (S.mode === 'jan1' ? '' : ' closed') + '" id="set-start-wrap" aria-hidden="' + (S.mode !== 'jan1') + '">' +
            '<div class="set-collapse-in">' +
              '<div class="set-row set-row-sub">' +
                '<div class="set-lbl">' + t('weekStarts') + '<small>' + t('weekStartsSub') + '</small></div>' +
                segHtml('s', t('weekStarts'), [[0, t('sunShort')], [1, t('monShort')]], S.start, 'compact') +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +

        /* Card 4: Backup & Sync */
        '<div class="set-card" id="set-backup-card">' +
          '<div class="set-card-head">' +
            '<div class="set-lbl">' + t('backupSync') + '<small id="set-data-sum"></small></div>' +
          '</div>' +

          '<div class="set-row">' +
            '<div class="set-lbl">' + t('personalData') + '<small>' + t('personalDataSub') + '</small></div>' +
            '<div class="act-row">' +
              '<button class="act-btn" data-dr="data-exp">' + t('exportBtn') + '</button>' +
              '<button class="act-btn" data-dr="data-imp">' + t('importBtn') + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="set-collapse closed" id="dr-data-exp" aria-hidden="true">' +
            '<div class="set-collapse-in">' +
              '<div class="bk-drawer">' +
                '<div class="paste-head"><span>' + t('exportNotesHead') + '</span><button type="button" class="mini-x" data-close-dr="1" aria-label="' + t('close') + '">' + ICON_X + '</button></div>' +
                '<div class="act-row">' +
                  '<button class="act-btn" id="data-dl">' + t('downloadJson') + '</button>' +
                  '<button class="act-btn" id="data-cp">' + t('copyJson') + '</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="set-collapse closed" id="dr-data-imp" aria-hidden="true">' +
            '<div class="set-collapse-in">' +
              '<div class="bk-drawer">' +
                '<div class="paste-head"><span>' + t('importNotesHead') + '</span><button type="button" class="mini-x" data-close-dr="1" aria-label="' + t('close') + '">' + ICON_X + '</button></div>' +
                '<div class="act-row">' +
                  '<button class="act-btn" id="data-file-btn">' + t('chooseJson') + '</button>' +
                  '<input type="file" id="data-file" class="sr-file" accept=".json,application/json">' +
                '</div>' +
                '<textarea id="data-im" aria-label="' + t('personalData') + '" placeholder="' + t('pasteDataPh') + '"></textarea>' +
                '<div class="paste-err" id="data-err" hidden></div>' +
                '<div class="act-row" id="data-actions"><button class="act-btn primary" id="data-apply">' + t('restoreData') + '</button></div>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="set-row">' +
            '<div class="set-lbl">' + t('settingsPreset') + '<small>' + t('settingsPresetSub') + '</small></div>' +
            '<div class="act-row">' +
              '<button class="act-btn" data-dr="set-exp">' + t('exportBtn') + '</button>' +
              '<button class="act-btn" data-dr="set-imp">' + t('importBtn') + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="set-collapse closed" id="dr-set-exp" aria-hidden="true">' +
            '<div class="set-collapse-in">' +
              '<div class="bk-drawer">' +
                '<div class="paste-head"><span>' + t('shareSetHead') + '</span><button type="button" class="mini-x" data-close-dr="1" aria-label="' + t('close') + '">' + ICON_X + '</button></div>' +
                '<div class="act-row">' +
                  '<button class="act-btn" id="set-dl">' + t('downloadJson') + '</button>' +
                  '<button class="act-btn" id="set-cp">' + t('copyJson') + '</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="set-collapse closed" id="dr-set-imp" aria-hidden="true">' +
            '<div class="set-collapse-in">' +
              '<div class="bk-drawer">' +
                '<div class="paste-head"><span>' + t('applySetHead') + '</span><button type="button" class="mini-x" data-close-dr="1" aria-label="' + t('close') + '">' + ICON_X + '</button></div>' +
                '<div class="act-row">' +
                  '<button class="act-btn" id="set-file-btn">' + t('chooseJson') + '</button>' +
                  '<input type="file" id="set-file" class="sr-file" accept=".json,application/json">' +
                '</div>' +
                '<textarea id="set-im" aria-label="' + t('settingsPreset') + '" placeholder="' + t('pasteSetPh') + '"></textarea>' +
                '<div class="paste-err" id="set-err" hidden></div>' +
                '<div class="act-row"><button class="act-btn primary" id="set-apply">' + t('applySettings') + '</button></div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +

        /* Card 5: App Guide */
        '<div class="set-card">' +
          '<div class="set-row">' +
            '<div class="set-lbl">' + t('appGuide') + '</div>' +
            '<button class="act-btn" id="set-guide">' + t('showGuide') + '</button>' +
          '</div>' +
        '</div>';
    }

    function syncSeg(id, current) {
      var group = body.querySelector('#' + id);
      if (!group) return;
      group.querySelectorAll('button').forEach(function (b) {
        var on = b.dataset.v == current;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      });
    }

    function setError(id, msg) {
      var el = body.querySelector('#' + id);
      if (!el) return;
      el.textContent = msg || '';
      el.hidden = !msg;
    }

    function syncUI(clearInputs) {
      var seasonVal = S.hemi === 'auto' ? 'in' : S.hemi;
      var swEl = body.querySelector('#set-swatches');
      if (swEl) {
        swEl.innerHTML = colors.previewSwatches(ctx.isDark(), seasonVal).map(function (hex) {
          return '<i style="background:' + hex + '"></i>';
        }).join('');
      }
      body.querySelectorAll('.sea-opt').forEach(function (btn) {
        var on = btn.dataset.h === seasonVal;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-pressed', String(on));
      });

      syncSeg('t', S.theme);
      syncSeg('lg', S.lang);
      syncSeg('nm', S.numerals);
      syncSeg('tm', S.terms);
      syncSeg('lu', S.lunar);
      syncSeg('mh', S.monthHighlight);
      syncSeg('mp', S.monthPalette);
      syncSeg('m', S.mode);
      syncSeg('s', S.start);

      var isHi = S.lang === 'hi';
      var numWrap = body.querySelector('#set-num-wrap');
      if (numWrap) {
        numWrap.classList.toggle('closed', !isHi);
        numWrap.setAttribute('aria-hidden', String(!isHi));
        numWrap.inert = !isHi;
      }
      var termsWrap = body.querySelector('#set-terms-wrap');
      if (termsWrap) {
        termsWrap.classList.toggle('closed', isHi);
        termsWrap.setAttribute('aria-hidden', String(isHi));
        termsWrap.inert = isHi;
      }

      var modeHintEl = body.querySelector('#set-mode-hint');
      if (modeHintEl) {
        modeHintEl.textContent = S.mode === 'iso' ? t('modeIsoHint') : t('modeJan1Hint');
      }

      var mhWrap = body.querySelector('#set-mh-wrap');
      if (mhWrap) {
        var hideMh = !S.monthHighlight;
        mhWrap.classList.toggle('closed', hideMh);
        mhWrap.setAttribute('aria-hidden', String(hideMh));
        mhWrap.inert = hideMh;
      }

      var startWrap = body.querySelector('#set-start-wrap');
      if (startWrap) {
        var hideStart = S.mode !== 'jan1';
        startWrap.classList.toggle('closed', hideStart);
        startWrap.setAttribute('aria-hidden', String(hideStart));
        startWrap.inert = hideStart;
      }

      var noteCount = Object.keys(S.notes).length;
      var rateCount = Object.keys(S.rate).length;
      var dataEl = body.querySelector('#set-data-sum');
      if (dataEl) {
        dataEl.textContent = (noteCount || rateCount)
          ? t('deviceSummary', {
              n: noteCount,
              ns: noteCount === 1 ? '' : 's',
              r: rateCount,
              rs: rateCount === 1 ? '' : 's'
            })
          : t('storedPrivately');
      }

      body.classList.toggle('has-dr', !!activeDrawer);
      ['data-exp', 'data-imp', 'set-exp', 'set-imp'].forEach(function (key) {
        var isOpen = activeDrawer === key;
        var wrap = body.querySelector('#dr-' + key);
        var btn = body.querySelector('button[data-dr="' + key + '"]');
        if (btn) {
          btn.classList.toggle('on', isOpen);
          btn.setAttribute('aria-expanded', String(isOpen));
        }
        if (wrap) {
          wrap.classList.toggle('closed', !isOpen);
          wrap.setAttribute('aria-hidden', String(!isOpen));
          wrap.inert = !isOpen;
        }
      });

      if (clearInputs) {
        var dIm = body.querySelector('#data-im');
        var sIm = body.querySelector('#set-im');
        if (dIm) dIm.value = '';
        if (sIm) sIm.value = '';
        setError('data-err', '');
        setError('set-err', '');
      }
    }

    function resetPendingData() {
      pendingData = null;
      clearTimeout(confirmTimer);
      var actions = body.querySelector('#data-actions');
      if (actions) actions.innerHTML = '<button class="act-btn primary" id="data-apply">' + t('restoreData') + '</button>';
    }

    function completeDataRestore(parsed) {
      resetPendingData();
      activeDrawer = '';
      store.applyDataBackup(parsed);
      ctx.applyStateTransition({ structure: false, appearance: false });
      syncUI(true);
      ctx.showToast(t('toastImported', {
        n: parsed.noteCount,
        ns: parsed.noteCount === 1 ? '' : 's',
        r: parsed.rateCount,
        rs: parsed.rateCount === 1 ? '' : 's'
      }));
    }

    function handleDataImportText(rawText) {
      setError('data-err', '');
      try {
        var parsed = store.parseDataBackup(rawText);
        if (store.hasExistingData()) {
          pendingData = parsed;
          activeDrawer = 'data-imp';
          syncUI(false);
          var actions = body.querySelector('#data-actions');
          if (actions) {
            actions.innerHTML =
              '<button class="act-btn danger" id="data-confirm">' + t('replaceConfirm', { n: parsed.noteCount, r: parsed.rateCount }) + '</button>' +
              '<button class="act-btn" id="data-cancel">' + t('cancel') + '</button>';
          }
          clearTimeout(confirmTimer);
          confirmTimer = setTimeout(resetPendingData, 9000);
        } else {
          completeDataRestore(parsed);
        }
      } catch (err) {
        activeDrawer = 'data-imp';
        syncUI(false);
        setError('data-err', err && err.message ? err.message : 'Invalid JSON backup.');
      }
    }

    function handleSettingsImportText(rawText) {
      setError('set-err', '');
      try {
        var parsed = store.parseSettingsBackup(rawText);
        var diff = store.applySettingsBackup(parsed);
        activeDrawer = '';
        ctx.applyStateTransition({ structure: diff.structureChanged, appearance: diff.appearanceChanged });
        mountBody();
        syncUI(true);
        ctx.showToast(t('toastSetApplied'));
      } catch (err) {
        activeDrawer = 'set-imp';
        syncUI(false);
        setError('set-err', err && err.message ? err.message : 'Invalid settings JSON.');
      }
    }

    function flashCopied(btnId, label, toastMsg) {
      if (!overlay.isConnected) return;
      var btn = body.querySelector('#' + btnId);
      if (btn) btn.textContent = t('copiedTick');
      clearTimeout(copyTimers[btnId]);
      copyTimers[btnId] = setTimeout(function () {
        var b = body.querySelector('#' + btnId);
        if (b) b.textContent = label;
      }, 2000);
      ctx.showToast(toastMsg);
    }

    overlay.addEventListener('input', function (e) {
      if (e.target.id === 'data-im') {
        resetPendingData();
        setError('data-err', '');
      } else if (e.target.id === 'set-im') {
        setError('set-err', '');
      }
    });

    overlay.addEventListener('change', function (e) {
      var input = e.target;
      if (input.id !== 'data-file' && input.id !== 'set-file') return;
      var file = input.files && input.files[0];
      input.value = '';
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) {
        ctx.showToast(t('toastFileTooBig'));
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () {
        if (overlay.isConnected) ctx.showToast(t('toastFileReadErr'));
      };
      reader.onload = function () {
        if (!overlay.isConnected) return;
        var text = String(reader.result || '');
        if (input.id === 'data-file') {
          var dIm = body.querySelector('#data-im');
          if (dIm) dIm.value = text;
          handleDataImportText(text);
        } else {
          var sIm = body.querySelector('#set-im');
          if (sIm) sIm.value = text;
          handleSettingsImportText(text);
        }
      };
      reader.readAsText(file);
    });

    overlay.addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;
      var groupId = btn.parentNode.id;

      if (btn.id === 'set-done') {
        overlay.shut(true, true);
        return;
      }

      if (btn.id === 'set-guide') {
        overlay.shut(false, true);
        if (WC.walkthrough && typeof WC.walkthrough.open === 'function') {
          setTimeout(function () { WC.walkthrough.open({ appEl: ctx.appEl }); }, 180);
        }
        return;
      }

      if (btn.dataset.closeDr) {
        activeDrawer = '';
        resetPendingData();
        setError('data-err', '');
        setError('set-err', '');
        syncUI(false);
        return;
      }

      if (btn.dataset.dr) {
        var nextDr = btn.dataset.dr;
        activeDrawer = activeDrawer === nextDr ? '' : nextDr;
        resetPendingData();
        setError('data-err', '');
        setError('set-err', '');
        syncUI(false);
        clearTimeout(drScrollTimer);
        if (activeDrawer) {
          drScrollTimer = setTimeout(function () {
            var shBody = overlay.querySelector('.sh-body');
            var card = body.querySelector('#set-backup-card');
            if (!shBody || !card || !activeDrawer) return;
            var bRect = shBody.getBoundingClientRect();
            var cRect = card.getBoundingClientRect();
            var desiredOffset = Math.max(96, Math.min(156, Math.round((shBody.clientHeight - 380) / 2)));
            var delta = (cRect.top - bRect.top) - desiredOffset;
            if (Math.abs(delta) > 10) {
              shBody.scrollTo({ top: Math.max(0, shBody.scrollTop + delta), behavior: 'smooth' });
            }
          }, 190);
        }
        return;
      }

      function deferStateTransition(opts) {
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(function () {
            requestAnimationFrame(function () {
              ctx.applyStateTransition(opts);
            });
          });
        } else {
          ctx.applyStateTransition(opts);
        }
      }

      if (btn.dataset.h) {
        var nextH = btn.dataset.h;
        if (S.hemi === nextH) return;
        S.hemi = nextH;
        store.saveNow();
        syncUI(false);
        deferStateTransition({ structure: false, appearance: true });
        return;
      }

      if (btn.dataset.v !== undefined) {
        var val = btn.dataset.v;
        var oldMode = S.mode;
        var oldStart = S.start;
        var changedStructure = false;
        var changedAppearance = false;
        var remountSettings = false;

        if (groupId === 'm') {
          if (S.mode === val) return;
          S.mode = val;
          changedStructure = true;
        } else if (groupId === 's') {
          if (S.start === +val) return;
          S.start = +val;
          changedStructure = true;
        } else if (groupId === 't') {
          if (S.theme === val) return;
          S.theme = val;
          changedAppearance = true;
        } else if (groupId === 'lu') {
          if (S.lunar === +val) return;
          S.lunar = +val;
          if (!S.lunar && WC.rhythmDetail && WC.rhythmDetail.closeActive) {
            WC.rhythmDetail.closeActive(true);
          }
          changedAppearance = false;
        } else if (groupId === 'mh') {
          if (S.monthHighlight === +val) return;
          S.monthHighlight = +val;
          changedAppearance = true;
        } else if (groupId === 'mp') {
          if (S.monthPalette === val) return;
          S.monthPalette = val;
          changedAppearance = true;
        } else if (groupId === 'lg') {
          if (S.lang === val) return;
          S.lang = val;
          changedAppearance = true;
          remountSettings = true;
        } else if (groupId === 'nm') {
          if (S.numerals === val) return;
          S.numerals = val;
          changedAppearance = true;
          remountSettings = true;
        } else if (groupId === 'tm') {
          if (S.terms === val) return;
          S.terms = val;
          changedAppearance = true;
          remountSettings = true;
        }

        if (changedStructure) store.remapEntries(oldMode, oldStart);
        store.saveNow();
        if (remountSettings) {
          var shBody = overlay.querySelector('.sh-body');
          var prevTop = shBody ? shBody.scrollTop : 0;
          mountBody();
          syncUI(false);
          if (shBody) shBody.scrollTop = prevTop;
          ctx.applyStateTransition({ structure: false, appearance: true, locale: true });
        } else {
          syncUI(false);
          if (groupId === 't') {
            ctx.applyStateTransition({ structure: false, appearance: true });
          } else {
            deferStateTransition({ structure: changedStructure, appearance: changedAppearance });
          }
        }
        return;
      }

      if (btn.id === 'data-dl') {
        var stamp = new Date().toISOString().slice(0, 10);
        downloadJson(
          'week-calendar-data-' + stamp + '.json',
          store.exportDataBackup(),
          function (msg) { ctx.showToast(msg || t('toastDataDl')); },
          function (msg) { ctx.showToast(msg || t('toastDlBlocked')); }
        );
        return;
      }
      if (btn.id === 'data-cp') {
        copyToClipboard(
          store.exportDataBackup(),
          function () { flashCopied('data-cp', t('copyJson'), t('toastDataCp')); },
          function () { ctx.showToast(t('toastCpBlocked')); }
        );
        return;
      }
      if (btn.id === 'data-file-btn') {
        var df = body.querySelector('#data-file');
        if (df) df.click();
        return;
      }
      if (btn.id === 'data-cancel') {
        resetPendingData();
        return;
      }
      if (btn.id === 'data-confirm' && pendingData) {
        completeDataRestore(pendingData);
        return;
      }
      if (btn.id === 'data-apply') {
        var dEl = body.querySelector('#data-im');
        handleDataImportText(dEl ? dEl.value : '');
        return;
      }

      if (btn.id === 'set-dl') {
        downloadJson(
          'week-calendar-settings.json',
          store.exportSettingsBackup(),
          function (msg) { ctx.showToast(msg || t('toastSetDl')); },
          function (msg) { ctx.showToast(msg || t('toastDlBlocked')); }
        );
        return;
      }
      if (btn.id === 'set-cp') {
        copyToClipboard(
          store.exportSettingsBackup(),
          function () { flashCopied('set-cp', t('copyJson'), t('toastSetCp')); },
          function () { ctx.showToast(t('toastCpBlocked')); }
        );
        return;
      }
      if (btn.id === 'set-file-btn') {
        var sf = body.querySelector('#set-file');
        if (sf) sf.click();
        return;
      }
      if (btn.id === 'set-apply') {
        var sEl = body.querySelector('#set-im');
        handleSettingsImportText(sEl ? sEl.value : '');
        return;
      }
    });

    mountBody();
    syncUI(false);
    return overlay;
  }

  WC.settingsSheet = { open: open };
})(typeof window !== 'undefined' ? window : globalThis);
