/*
 Settings bottom sheet:
 - Opens expanded by default via WC.sheet with primary × close icon and frosted scroll-blur header
 - Clean 3-Card hierarchy:
   1. Theme (top)
   2. Calendar & Rhythm (Season palette, Lunar rhythm, Numbering + smooth Week starts accordion)
   3. Backup & Sync (2 clean rows, 4 buttons at rest: Personal Data & Settings Preset)
 - Single active inline drawer at a time with dedicated × dismiss icon (zero 8-button clutter)
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};

  var ICON_X = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>';
  var ICON_CLOSE_LG = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>';

  var SEASON_OPTIONS = [
    {
      val: 'in',
      title: 'India · 6 Seasons',
      desc: 'Shishira (winter), Vasanta (spring), Grishma (summer), Varsha (monsoon), Sharad (autumn), Hemanta (pre-winter).'
    },
    {
      val: 'n',
      title: 'Northern Hemisphere',
      desc: 'Europe, USA, Canada, Japan: 4 seasons — Spring (Mar–May), Summer (Jun–Aug), Autumn (Sep–Nov), Winter (Dec–Feb).'
    },
    {
      val: 's',
      title: 'Southern Hemisphere',
      desc: 'Australia, New Zealand, South Africa, Brazil: Summer (Dec–Feb) and Winter (Jun–Aug).'
    }
  ];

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
    var S = store.data;

    /* Single active drawer: '' | 'data-exp' | 'data-imp' | 'set-exp' | 'set-imp' */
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

    var overlay = sheet.open({
      appEl: ctx.appEl,
      labelId: 'set-title',
      headerHtml:
        '<div class="set-head">' +
          '<div><h3 id="set-title">Settings</h3><span class="set-sub">Changes save automatically</span></div>' +
          '<button class="sh-x" id="set-done" aria-label="Close settings">' + ICON_CLOSE_LG + '</button>' +
        '</div>',
      bodyHtml: '<div id="sb"></div>',
      onClose: function () {
        clearTimeout(confirmTimer);
        clearTimeout(drScrollTimer);
        Object.keys(copyTimers).forEach(function (k) { clearTimeout(copyTimers[k]); });
      },
      onAfterRemove: ctx.onSheetRemoved
    });
    var body = overlay.querySelector('#sb');

    function mountBody() {
      var seasonVal = S.hemi === 'auto' ? 'in' : S.hemi;
      var seasonCardsHtml = SEASON_OPTIONS.map(function (opt) {
        var on = opt.val === seasonVal;
        return (
          '<button type="button" class="sea-opt' + (on ? ' on' : '') + '" data-h="' + opt.val + '" aria-pressed="' + on + '">' +
            '<span class="sea-opt-t">' + opt.title + '</span>' +
            '<span class="sea-opt-d">' + opt.desc + '</span>' +
          '</button>'
        );
      }).join('');

      body.innerHTML =
        /* Card 1: Theme */
        '<div class="set-card">' +
          '<div class="set-row">' +
            '<div class="set-lbl">Theme<small>Match device or lock Light / Dark</small></div>' +
            segHtml('t', 'Theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']], S.theme, 'compact') +
          '</div>' +
        '</div>' +

        /* Card 2: Calendar & Rhythm */
        '<div class="set-card">' +
          '<div class="set-row col">' +
            '<div class="set-top-line">' +
              '<div class="set-lbl">Season palette<small>Colours each week by natural seasonal shift</small></div>' +
              '<div class="swatches" id="set-swatches" aria-hidden="true"></div>' +
            '</div>' +
            '<div class="sea-list" role="group" aria-label="Season palette">' + seasonCardsHtml + '</div>' +
          '</div>' +
          '<div class="set-row">' +
            '<div class="set-lbl">Lunar rhythm<small>Full Moon, New Moon &amp; Moon phase</small></div>' +
            segHtml('lu', 'Lunar rhythm', [[1, 'On'], [0, 'Off']], S.lunar, 'compact') +
          '</div>' +
          '<div class="set-row">' +
            '<div class="set-lbl">Numbering<small id="set-mode-hint"></small></div>' +
            segHtml('m', 'Week numbering', [['jan1', 'Jan 1'], ['iso', 'ISO 8601']], S.mode, 'compact') +
          '</div>' +
          '<div class="set-collapse' + (S.mode === 'jan1' ? '' : ' closed') + '" id="set-start-wrap" aria-hidden="' + (S.mode !== 'jan1') + '">' +
            '<div class="set-collapse-in">' +
              '<div class="set-row set-row-sub">' +
                '<div class="set-lbl">Week starts<small>First column of each week</small></div>' +
                segHtml('s', 'Week starts', [[0, 'Sun'], [1, 'Mon']], S.start, 'compact') +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +

        /* Card 3: Unified, Minimal Backup & Sync (Just 2 rows, 4 buttons at rest) */
        '<div class="set-card" id="set-backup-card">' +
          '<div class="set-card-head">' +
            '<div class="set-lbl">Backup &amp; Sync<small id="set-data-sum"></small></div>' +
          '</div>' +

          /* Row 1: Personal Data (Notes & ratings only) */
          '<div class="set-row">' +
            '<div class="set-lbl">Personal Data<small>Notes &amp; ratings only</small></div>' +
            '<div class="act-row">' +
              '<button class="act-btn" data-dr="data-exp">Export</button>' +
              '<button class="act-btn" data-dr="data-imp">Import</button>' +
            '</div>' +
          '</div>' +
          '<div class="set-collapse closed" id="dr-data-exp" aria-hidden="true">' +
            '<div class="set-collapse-in">' +
              '<div class="bk-drawer">' +
                '<div class="paste-head"><span>Export notes &amp; ratings</span><button type="button" class="mini-x" data-close-dr="1" aria-label="Close">' + ICON_X + '</button></div>' +
                '<div class="act-row">' +
                  '<button class="act-btn" id="data-dl">Download .json</button>' +
                  '<button class="act-btn" id="data-cp">Copy JSON</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="set-collapse closed" id="dr-data-imp" aria-hidden="true">' +
            '<div class="set-collapse-in">' +
              '<div class="bk-drawer">' +
                '<div class="paste-head"><span>Import notes &amp; ratings</span><button type="button" class="mini-x" data-close-dr="1" aria-label="Close">' + ICON_X + '</button></div>' +
                '<div class="act-row">' +
                  '<button class="act-btn" id="data-file-btn">Choose .json file</button>' +
                  '<input type="file" id="data-file" class="sr-file" accept=".json,application/json">' +
                '</div>' +
                '<textarea id="data-im" aria-label="Personal data JSON" placeholder="Or paste your exported notes JSON here…"></textarea>' +
                '<div class="paste-err" id="data-err" hidden></div>' +
                '<div class="act-row" id="data-actions"><button class="act-btn primary" id="data-apply">Restore data</button></div>' +
              '</div>' +
            '</div>' +
          '</div>' +

          /* Row 2: Settings Preset (Shareable — no notes included) */
          '<div class="set-row">' +
            '<div class="set-lbl">Settings Preset<small>Shareable · no notes included</small></div>' +
            '<div class="act-row">' +
              '<button class="act-btn" data-dr="set-exp">Export</button>' +
              '<button class="act-btn" data-dr="set-imp">Import</button>' +
            '</div>' +
          '</div>' +
          '<div class="set-collapse closed" id="dr-set-exp" aria-hidden="true">' +
            '<div class="set-collapse-in">' +
              '<div class="bk-drawer">' +
                '<div class="paste-head"><span>Share theme, seasons &amp; rules</span><button type="button" class="mini-x" data-close-dr="1" aria-label="Close">' + ICON_X + '</button></div>' +
                '<div class="act-row">' +
                  '<button class="act-btn" id="set-dl">Download .json</button>' +
                  '<button class="act-btn" id="set-cp">Copy JSON</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="set-collapse closed" id="dr-set-imp" aria-hidden="true">' +
            '<div class="set-collapse-in">' +
              '<div class="bk-drawer">' +
                '<div class="paste-head"><span>Apply shared settings</span><button type="button" class="mini-x" data-close-dr="1" aria-label="Close">' + ICON_X + '</button></div>' +
                '<div class="act-row">' +
                  '<button class="act-btn" id="set-file-btn">Choose .json file</button>' +
                  '<input type="file" id="set-file" class="sr-file" accept=".json,application/json">' +
                '</div>' +
                '<textarea id="set-im" aria-label="Settings preset JSON" placeholder="Or paste a shared settings JSON here…"></textarea>' +
                '<div class="paste-err" id="set-err" hidden></div>' +
                '<div class="act-row"><button class="act-btn primary" id="set-apply">Apply settings</button></div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +

        /* Card 4: App Guide */
        '<div class="set-card">' +
          '<div class="set-row">' +
            '<div class="set-lbl">App Guide<small>Seasons, ribbon scrubber, peek &amp; notes</small></div>' +
            '<button class="act-btn" id="set-guide">Show guide</button>' +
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

      syncSeg('lu', S.lunar);
      syncSeg('m', S.mode);
      syncSeg('s', S.start);
      syncSeg('t', S.theme);

      var modeHintEl = body.querySelector('#set-mode-hint');
      if (modeHintEl) {
        modeHintEl.textContent = S.mode === 'iso'
          ? 'ISO 8601 · Always starts Monday'
          : 'Week 1 contains Jan 1';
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
          ? noteCount + ' note' + (noteCount === 1 ? '' : 's') + ' · ' + rateCount + ' rating' + (rateCount === 1 ? '' : 's') + ' on this device'
          : 'Stored privately on this device';
      }

      body.classList.toggle('has-dr', !!activeDrawer);
      /* Sync single-active Backup & Sync inline drawer */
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
      if (actions) actions.innerHTML = '<button class="act-btn primary" id="data-apply">Restore data</button>';
    }

    function completeDataRestore(parsed) {
      resetPendingData();
      activeDrawer = '';
      store.applyDataBackup(parsed);
      ctx.applyStateTransition({ structure: false, appearance: false });
      syncUI(true);
      ctx.showToast('Imported ' + parsed.noteCount + ' note' + (parsed.noteCount === 1 ? '' : 's') + ' & ' + parsed.rateCount + ' rating' + (parsed.rateCount === 1 ? '' : 's') + '.');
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
              '<button class="act-btn danger" id="data-confirm">Replace with ' + parsed.noteCount + ' notes &amp; ' + parsed.rateCount + ' ratings?</button>' +
              '<button class="act-btn" id="data-cancel">Cancel</button>';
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
        syncUI(true);
        ctx.showToast('Settings applied — your notes & ratings are untouched.');
      } catch (err) {
        activeDrawer = 'set-imp';
        syncUI(false);
        setError('set-err', err && err.message ? err.message : 'Invalid settings JSON.');
      }
    }

    function flashCopied(btnId, label, toastMsg) {
      if (!overlay.isConnected) return;
      var btn = body.querySelector('#' + btnId);
      if (btn) btn.textContent = 'Copied ✓';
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
        ctx.showToast('File too large (max 2 MB JSON).');
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () {
        if (overlay.isConnected) ctx.showToast('Could not read file.');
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
          /* Fixed centered anchor (~148px below header): runs once after drawer layout opens,
             and stays 0px locked when switching between Import and Export */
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
          changedAppearance = false;
        }

        if (changedStructure) store.remapEntries(oldMode, oldStart);
        store.saveNow();
        syncUI(false);
        if (groupId === 't') {
          ctx.applyStateTransition({ structure: false, appearance: true });
        } else {
          deferStateTransition({ structure: changedStructure, appearance: changedAppearance });
        }
        return;
      }

      /* Personal Data actions */
      if (btn.id === 'data-dl') {
        var stamp = new Date().toISOString().slice(0, 10);
        downloadJson(
          'week-calendar-data-' + stamp + '.json',
          store.exportDataBackup(),
          function (msg) { ctx.showToast(msg || 'Personal data JSON downloaded.'); },
          function (msg) { ctx.showToast(msg || 'Download blocked — try Copy JSON.'); }
        );
        return;
      }
      if (btn.id === 'data-cp') {
        copyToClipboard(
          store.exportDataBackup(),
          function () { flashCopied('data-cp', 'Copy JSON', 'Notes & ratings JSON copied.'); },
          function () { ctx.showToast('Copy blocked here — use Download .json.'); }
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

      /* Settings Preset actions */
      if (btn.id === 'set-dl') {
        downloadJson(
          'week-calendar-settings.json',
          store.exportSettingsBackup(),
          function (msg) { ctx.showToast(msg || 'Settings preset downloaded.'); },
          function (msg) { ctx.showToast(msg || 'Download blocked — try Copy JSON.'); }
        );
        return;
      }
      if (btn.id === 'set-cp') {
        copyToClipboard(
          store.exportSettingsBackup(),
          function () { flashCopied('set-cp', 'Copy JSON', 'Shareable settings JSON copied.'); },
          function () { ctx.showToast('Copy blocked here — use Download .json.'); }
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
