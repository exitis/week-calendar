/*
 Main application coordinator for Week Calendar.
 Mounts the shell once, tracks visible Month + Season in O(log N) without truncation,
 drives a smoothstep wave-magnified scrubber HUD + Monday-aligned highlight badge,
 elastic overscroll on Current Week, custom 3-star ratings, unified Season SVG icons,
 and full English/Hindi localization.
*/
(function (root) {
  'use strict';

  var WC = root.WC;
  var dates = WC.dates;
  var lunar = WC.lunar;
  var colors = WC.colors;
  var store = WC.state;
  var gestures = WC.gestures;
  var i18n = WC.i18n;
  var icons = WC.icons;
  var S = store.data;

  var appEl = document.getElementById('app');
  var toastEl = document.getElementById('toast');
  var darkQuery = matchMedia('(prefers-color-scheme: dark)');

  var EASE = 'cubic-bezier(.2,0,0,1)';
  var DUR_MED = 300;
  var DUR_LONG = 360;

  var todayMs = dates.todayUtcMs();
  var viewYear = null;
  var currentKey = '';
  var isDark = false;

  /* Pager, scroll cache & interaction state */
  var pagerX = 0;
  var pagerWidth = 1;
  var activeTab = 0;
  var renderedTab = -1;
  var pagerFrame = 0;
  var pagerBaseX = 0;
  var scrubIndex = -1;
  var scrubTargetTop = null;
  var scrubCamFrame = 0;
  var highlightedIndex = -1;
  var stripRect = null;
  var highlightTimer = 0;
  var toastTimer = 0;
  var resizeFrame = 0;
  var curRowCenter = null;
  var todayBtnAt = null;
  var pendingSync = null;
  var rowMeta = [];
  var rowEls = [];
  var lastMetaKey = '';
  var lastYrKey = '';
  var loadedStartYear = null;
  var loadedEndYear = null;
  var stripYear = null;
  var yearStartIdx = {};
  var highlightedBarIndex = -1;
  var extendFrame = 0;

  var ui = {};

  function t(key, vars) {
    return i18n ? i18n.t(key, vars) : key;
  }

  function num(val) {
    return i18n ? i18n.num(val) : String(val);
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"]/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch];
    });
  }

  /* Lightweight, XSS-safe rich note sanitizer & toolbar binder (Bold, Italic, Strike, Bullet & Numbered list) */
  var MAX_NOTE_CHARS = 10000;
  var ALLOWED_TAGS = { B: 1, STRONG: 1, I: 1, EM: 1, S: 1, STRIKE: 1, DEL: 1, UL: 1, OL: 1, LI: 1, BR: 1, P: 1, DIV: 1 };

  function sanitizeNode(node, out) {
    if (node.nodeType === 3) {
      var txt = (node.nodeValue || '').replace(/\u00A0/g, ' ');
      if (txt) out.appendChild(document.createTextNode(txt));
      return;
    }
    if (node.nodeType !== 1) return;
    var tag = node.tagName.toUpperCase();
    if (ALLOWED_TAGS[tag]) {
      var mapped = tag === 'STRONG' ? 'b' : (tag === 'EM' ? 'i' : ((tag === 'STRIKE' || tag === 'DEL') ? 's' : tag.toLowerCase()));
      var clean = document.createElement(mapped);
      for (var i = 0; i < node.childNodes.length; i++) sanitizeNode(node.childNodes[i], clean);
      out.appendChild(clean);
    } else {
      for (var j = 0; j < node.childNodes.length; j++) sanitizeNode(node.childNodes[j], out);
    }
  }

  function sanitizeNoteHtml(raw) {
    if (!raw) return '';
    var src = String(raw);
    src = src.replace(/&amp;(?:amp;)*(nbsp|amp|lt|gt|quot);/gi, '&$1;');
    if (src.indexOf('<') === -1 && src.indexOf('\n') !== -1) {
      src = src.replace(/\r?\n/g, '<br>');
    }
    var tmp = document.createElement('div');
    tmp.innerHTML = src;
    var clean = document.createElement('div');
    for (var i = 0; i < tmp.childNodes.length; i++) sanitizeNode(tmp.childNodes[i], clean);
    return clean.innerHTML;
  }

  function textFromCleanHtml(cleanHtml) {
    if (!cleanHtml) return '';
    var tmp = document.createElement('div');
    tmp.innerHTML = cleanHtml
      .replace(/<br\s*\/?>/gi, ' · ')
      .replace(/<\/(li|p|div)>/gi, ' · ')
      .replace(/<li[^>]*>/gi, ' · ');
    return (tmp.textContent || tmp.innerText || '')
      .replace(/\u00A0/g, ' ')
      .replace(/\s*·\s*(?:·\s*)+/g, ' · ')
      .replace(/^\s*·\s*|\s*·\s*$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function noteToPlainText(raw) {
    if (!raw) return '';
    return textFromCleanHtml(sanitizeNoteHtml(raw));
  }

  function truncateElementToPlainLength(rootEl, maxChars) {
    var remaining = maxChars;
    function walk(node) {
      if (node.nodeType === 3) {
        var val = node.nodeValue || '';
        if (remaining <= 0) {
          node.nodeValue = '';
          return false;
        }
        if (val.length > remaining) {
          node.nodeValue = val.slice(0, remaining);
          remaining = 0;
          return true;
        }
        remaining -= val.length;
        return val.length > 0;
      }
      if (node.nodeType !== 1) return false;
      var kept = false;
      for (var i = 0; i < node.childNodes.length; ) {
        var child = node.childNodes[i];
        if (remaining <= 0 && child.nodeType === 1) {
          node.removeChild(child);
          continue;
        }
        var childKept = walk(child);
        if (!childKept && child.nodeType === 1 && child.tagName !== 'BR') {
          node.removeChild(child);
          continue;
        }
        if (childKept) kept = true;
        i++;
      }
      return kept;
    }
    walk(rootEl);
  }

  var ICON_LIST = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor" stroke="none"/></svg>';
  var ICON_OL = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="10" y1="6" x2="20" y2="6"/><line x1="10" y1="12" x2="20" y2="12"/><line x1="10" y1="18" x2="20" y2="18"/><path d="M4 6h1v4" stroke-width="1.7"/><path d="M4 10h2" stroke-width="1.7"/><path d="M4 14h2l-2 3h2" stroke-width="1.7"/></svg>';

  function formatNoteStatus(plain, isSaving) {
    var len = plain.length;
    var stateTxt = len ? (isSaving ? t('saving') : t('saved')) : t('autoSaves');
    if (len >= 1000) return num(len.toLocaleString()) + ' / ' + num(MAX_NOTE_CHARS.toLocaleString()) + ' · ' + stateTxt;
    return stateTxt;
  }

  function updateNoteStatus(statusEl, plain, isSaving) {
    if (!statusEl) return;
    var txt = plain || '';
    statusEl.textContent = formatNoteStatus(txt, !!isSaving);
    statusEl.classList.toggle('warn', txt.length >= 9000);
  }

  function renderRichNoteHtml(id, placeholder, rawVal) {
    var htmlVal = sanitizeNoteHtml(rawVal);
    var plain = textFromCleanHtml(htmlVal);
    return (
      '<div class="note-card">' +
        '<div class="note-tb" role="toolbar" aria-label="' + escapeHtml(t('noteFmt')) + '">' +
          '<button type="button" class="fmt-btn" data-cmd="bold" aria-label="' + escapeHtml(t('bold')) + '" title="' + escapeHtml(t('bold')) + '"><b>B</b></button>' +
          '<button type="button" class="fmt-btn" data-cmd="italic" aria-label="' + escapeHtml(t('italic')) + '" title="' + escapeHtml(t('italic')) + '"><i>I</i></button>' +
          '<button type="button" class="fmt-btn" data-cmd="strikeThrough" aria-label="' + escapeHtml(t('strike')) + '" title="' + escapeHtml(t('strike')) + '"><s>S</s></button>' +
          '<button type="button" class="fmt-btn" data-cmd="insertUnorderedList" aria-label="' + escapeHtml(t('bulletList')) + '" title="' + escapeHtml(t('bulletList')) + '">' + ICON_LIST + '</button>' +
          '<button type="button" class="fmt-btn" data-cmd="insertOrderedList" aria-label="' + escapeHtml(t('numList')) + '" title="' + escapeHtml(t('numList')) + '">' + ICON_OL + '</button>' +
          '<span class="note-stat' + (plain.length >= 9000 ? ' warn' : '') + '" id="' + id + '-st" aria-live="polite">' + escapeHtml(formatNoteStatus(plain, false)) + '</span>' +
        '</div>' +
        '<div class="note-ed" id="' + id + '" contenteditable="true" role="textbox" aria-multiline="true" data-ph="' + escapeHtml(placeholder) + '">' + htmlVal + '</div>' +
      '</div>'
    );
  }

  function placeCaretInside(el) {
    var sel = window.getSelection();
    if (!sel) return;
    var range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function bindRichNote(editorEl, statusEl, onChange, onBlur, isFocusMode, getTitle, getRawHtml) {
    if (!editorEl) return;
    var saveFeedbackTimer = 0;
    var card = editorEl.closest('.note-card');

    if (!isFocusMode && card) {
      editorEl.setAttribute('contenteditable', 'false');
      editorEl.setAttribute('tabindex', '0');
      var launchFocus = function (initialCmd) {
        var title = typeof getTitle === 'function' ? getTitle() : t('weekNotesFallback');
        openFocusNote({
          editorEl: editorEl,
          statusEl: statusEl,
          title: title,
          getRawHtml: getRawHtml,
          onChange: onChange,
          onBlur: onBlur,
          initialCmd: initialCmd || ''
        });
      };
      editorEl.addEventListener('click', function () { launchFocus(''); });
      editorEl.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); launchFocus(''); }
      });
      card.addEventListener('click', function (e) {
        var btn = e.target.closest('.fmt-btn');
        if (!btn) return;
        e.preventDefault();
        launchFocus(btn.dataset.cmd);
      });
      return;
    }

    function syncCmdState() {
      if (!card) return;
      var sel = window.getSelection();
      var inEditor = sel && sel.rangeCount > 0 && editorEl.contains(sel.anchorNode);
      card.querySelectorAll('.fmt-btn').forEach(function (b) {
        var active = false;
        if (inEditor) {
          try { active = document.queryCommandState(b.dataset.cmd); } catch (e) {}
          if ((b.dataset.cmd === 'insertUnorderedList' || b.dataset.cmd === 'insertOrderedList') && !active) {
            var n = sel.anchorNode;
            var el = n && n.nodeType === 1 ? n : (n && n.parentElement);
            var listTag = b.dataset.cmd === 'insertUnorderedList' ? 'ul' : 'ol';
            if (el && el.closest(listTag)) active = true;
          }
        }
        b.classList.toggle('on', active);
        b.setAttribute('aria-pressed', String(active));
      });
    }

    if (card) {
      card.addEventListener('mousedown', function (e) {
        if (e.target.closest('.fmt-btn')) e.preventDefault();
      });
      card.addEventListener('click', function (e) {
        var btn = e.target.closest('.fmt-btn');
        if (!btn) return;
        e.preventDefault();
        var cmd = btn.dataset.cmd;
        editorEl.focus();
        var sel = window.getSelection();
        if (!sel || !sel.rangeCount || !editorEl.contains(sel.anchorNode)) {
          placeCaretInside(editorEl);
        }

        if (cmd === 'insertUnorderedList' || cmd === 'insertOrderedList') {
          var tag = cmd === 'insertUnorderedList' ? 'ul' : 'ol';
          var plainNow = noteToPlainText(editorEl.innerHTML);
          var existingList = editorEl.querySelector(tag);
          if (!plainNow && !existingList) {
            editorEl.innerHTML = '<' + tag + '><li><br></li></' + tag + '>';
            var firstLi = editorEl.querySelector('li');
            if (firstLi) placeCaretInside(firstLi);
          } else if (!plainNow && existingList) {
            editorEl.innerHTML = '';
            placeCaretInside(editorEl);
            updateNoteStatus(statusEl, '', false);
            onChange('', '');
          } else {
            try { document.execCommand(cmd, false, null); } catch (err) {}
            if (!editorEl.querySelector(tag) && !plainNow) {
              editorEl.innerHTML = '<' + tag + '><li><br></li></' + tag + '>';
              var li2 = editorEl.querySelector('li');
              if (li2) placeCaretInside(li2);
            } else {
              editorEl.dispatchEvent(new Event('input', { bubbles: true }));
            }
          }
          syncCmdState();
          return;
        }

        try { document.execCommand(cmd, false, null); } catch (err) {}
        syncCmdState();
        if (noteToPlainText(editorEl.innerHTML)) {
          editorEl.dispatchEvent(new Event('input', { bubbles: true }));
        }
      });
    }

    editorEl.addEventListener('paste', function (e) {
      var clip = e.clipboardData || window.clipboardData;
      if (!clip) return;
      e.preventDefault();
      var raw = clip.getData('text/plain') || '';
      var curLen = noteToPlainText(editorEl.innerHTML).length;
      var room = Math.max(0, MAX_NOTE_CHARS - curLen);
      if (raw.length > room) {
        raw = raw.slice(0, room);
        showToast(t('noteLimitToast', { n: num(MAX_NOTE_CHARS.toLocaleString()) }));
      }
      if (raw) {
        try { document.execCommand('insertText', false, raw); }
        catch (err) { editorEl.textContent += raw; }
      }
    });

    editorEl.addEventListener('input', function () {
      var hasList = !!editorEl.querySelector('ul, ol');
      var clean = sanitizeNoteHtml(editorEl.innerHTML);
      var plain = textFromCleanHtml(clean);
      if (plain.length > MAX_NOTE_CHARS) {
        truncateElementToPlainLength(editorEl, MAX_NOTE_CHARS);
        placeCaretInside(editorEl);
        clean = sanitizeNoteHtml(editorEl.innerHTML);
        plain = textFromCleanHtml(clean);
        showToast(t('noteLimitToast', { n: num(MAX_NOTE_CHARS.toLocaleString()) }));
      }
      if (!plain) {
        clean = '';
        if (!hasList && editorEl.innerHTML) editorEl.innerHTML = '';
      }
      updateNoteStatus(statusEl, plain, true);
      onChange(clean, plain);
      clearTimeout(saveFeedbackTimer);
      saveFeedbackTimer = setTimeout(function () {
        updateNoteStatus(statusEl, plain, false);
      }, 420);
      syncCmdState();
    });

    editorEl.addEventListener('keyup', syncCmdState);
    editorEl.addEventListener('mouseup', syncCmdState);
    editorEl.addEventListener('focus', syncCmdState);
    editorEl.addEventListener('blur', function () {
      clearTimeout(saveFeedbackTimer);
      var plain = noteToPlainText(editorEl.innerHTML);
      if (!plain) editorEl.innerHTML = '';
      updateNoteStatus(statusEl, plain, false);
      if (card) {
        card.querySelectorAll('.fmt-btn').forEach(function (b) {
          b.classList.remove('on');
          b.setAttribute('aria-pressed', 'false');
        });
      }
      if (onBlur) onBlur();
    });
  }

  var activeFocusNote = null;
  var activeFocusNoteClose = null;
  var activeFocusNoteFlush = null;
  var FOCUS_TRAP_SEL = 'button:not([disabled]), textarea:not([disabled]), [contenteditable="true"], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function openFocusNote(opts) {
    if (activeFocusNote) return;
    var srcEditor = opts.editorEl;
    var srcStatus = opts.statusEl;
    var prevFocus = document.activeElement;
    var titleText = opts.title || t('weekNotesFallback');
    var placeholder = srcEditor.getAttribute('data-ph') || t('notePhGeneric');
    var initialHtml = sanitizeNoteHtml(typeof opts.getRawHtml === 'function' ? opts.getRawHtml() : srcEditor.innerHTML);

    var ov = document.createElement('div');
    ov.className = 'nf-ov';
    ov.innerHTML =
      '<div class="nf-card" role="dialog" aria-modal="true" aria-label="' + escapeHtml(titleText) + '">' +
        '<div class="nf-head">' +
          '<span class="nf-title">' + escapeHtml(titleText) + '</span>' +
          '<button type="button" class="nf-done" id="nf-done">' + escapeHtml(t('done')) + '</button>' +
        '</div>' +
        renderRichNoteHtml('nf-ed', placeholder, initialHtml) +
      '</div>';

    document.body.appendChild(ov);
    activeFocusNote = ov;
    var cardEl = ov.querySelector('.nf-card');
    var nfEd = ov.querySelector('#nf-ed');
    var nfSt = ov.querySelector('#nf-ed-st');

    var syncTimer = 0;
    var pendingSyncVal = null;

    function flushSyncBack(val, plainOpt) {
      clearTimeout(syncTimer);
      syncTimer = 0;
      pendingSyncVal = null;
      var clean = val ? sanitizeNoteHtml(val) : '';
      var plain = plainOpt !== undefined ? plainOpt : textFromCleanHtml(clean);
      srcEditor.innerHTML = clean;
      updateNoteStatus(srcStatus, plain, false);
      if (opts.onChange) opts.onChange(clean, plain);
    }

    function scheduleSyncBack(clean, plain) {
      pendingSyncVal = { clean: clean, plain: plain };
      clearTimeout(syncTimer);
      syncTimer = setTimeout(function () {
        if (!pendingSyncVal) return;
        var p = pendingSyncVal;
        pendingSyncVal = null;
        syncTimer = 0;
        srcEditor.innerHTML = p.clean;
        updateNoteStatus(srcStatus, p.plain, false);
        if (opts.onChange) opts.onChange(p.clean, p.plain);
      }, 160);
    }

    bindRichNote(nfEd, nfSt, function (clean, plain) {
      scheduleSyncBack(clean, plain);
    }, null, true);

    var closing = false;
    var focusTimer = 0;
    function closeFocus() {
      if (closing) return;
      closing = true;
      clearTimeout(focusTimer);
      activeFocusNote = null;
      activeFocusNoteClose = null;
      activeFocusNoteFlush = null;
      document.removeEventListener('keydown', onFocusKey, true);
      if (pendingSyncVal) {
        var pv = pendingSyncVal;
        flushSyncBack(pv.clean, pv.plain);
      } else {
        flushSyncBack(nfEd.innerHTML);
      }
      store.saveNow();
      if (opts.onBlur) opts.onBlur();
      if (prevFocus && prevFocus.focus && document.contains(prevFocus)) {
        prevFocus.focus({ preventScroll: true });
      }
      if (gestures.prefersReducedMotion()) {
        ov.remove();
        return;
      }
      ov.classList.add('closing');
      ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: EASE, fill: 'forwards' }).onfinish = function () {
        ov.remove();
      };
      cardEl.animate(
        [{ opacity: 1, transform: 'translateY(0) scale(1)' }, { opacity: 0, transform: 'translateY(14px) scale(.97)' }],
        { duration: 200, easing: EASE, fill: 'forwards' }
      );
    }

    function trapFocusTab(e) {
      var list = cardEl.querySelectorAll(FOCUS_TRAP_SEL);
      if (!list.length) return;
      var first = list[0];
      var last = list[list.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === cardEl)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    function onFocusKey(e) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        closeFocus();
      } else if (e.key === 'Tab') {
        trapFocusTab(e);
      }
    }

    activeFocusNoteClose = closeFocus;
    activeFocusNoteFlush = function () {
      if (pendingSyncVal) {
        flushSyncBack(pendingSyncVal.clean, pendingSyncVal.plain);
      } else if (nfEd) {
        flushSyncBack(nfEd.innerHTML);
      }
    };

    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.closest('#nf-done')) closeFocus();
    });
    document.addEventListener('keydown', onFocusKey, true);

    if (!gestures.prefersReducedMotion()) {
      ov.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: EASE });
      cardEl.animate(
        [{ opacity: 0, transform: 'translateY(16px) scale(.97)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }],
        { duration: 260, easing: EASE }
      );
    }

    focusTimer = setTimeout(function () {
      if (closing || !ov.isConnected) return;
      nfEd.focus();
      placeCaretInside(nfEd);
      if (opts.initialCmd) {
        var cmdBtn = ov.querySelector('.fmt-btn[data-cmd="' + opts.initialCmd + '"]');
        if (cmdBtn) cmdBtn.click();
      }
    }, 60);
  }

  WC.richNote = {
    sanitize: sanitizeNoteHtml,
    toPlainText: noteToPlainText,
    textFromCleanHtml: textFromCleanHtml,
    updateStatus: updateNoteStatus,
    renderHtml: renderRichNoteHtml,
    bind: bindRichNote,
    openFocus: openFocusNote
  };

  function showToast(message, durationMs) {
    if (!toastEl) return;
    clearTimeout(toastTimer);
    toastEl.textContent = message;
    toastEl.hidden = false;
    toastTimer = setTimeout(function () {
      toastEl.hidden = true;
    }, durationMs || 3200);
  }

  function currentWeekTuple() {
    return dates.weekOf(todayMs, S.mode, S.start);
  }

  function currentWeekYear() {
    return dates.weekYearOf(todayMs, S.mode, S.start);
  }

  function weekStartMs(year, weekNum) {
    return dates.weekOneStart(year, S.mode, S.start) + (weekNum - 1) * dates.WEEK_MS;
  }

  function weekColorFor(ms) {
    return colors.weekColor(ms, isDark, S.hemi);
  }

  function lunarDotHtml(ms) {
    if (!S.lunar || !lunar) return '';
    var info = lunar.dayInfo(ms);
    if (!info.event) return '';
    var title = info.isFull ? i18n.fullMoonName() : i18n.newMoonName();
    return '<i class="lun-dot ' + info.event + '" title="' + escapeHtml(title) + '" aria-hidden="true"></i>';
  }

  function formatWeekAria(w, start, seasonName, rating, hasNote) {
    var rateStr = rating ? (rating === 1 ? t('ratedStar1') : t('ratedStars', { n: num(rating) })) : '';
    return (
      t('weekWord') + ' ' + num(w) + ', ' +
      dates.formatShortDate(start) + ' – ' + dates.formatShortDate(start + 6 * dates.DAY_MS) + ', ' +
      seasonName +
      (rateStr ? ', ' + rateStr : '') +
      (hasNote ? ', ' + t('hasNotes') : '')
    );
  }

  function moonSvg(kind) {
    if (kind === 'full') {
      return '<svg class="moon-ico full" width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/></svg>';
    }
    if (kind === 'new') {
      return '<svg class="moon-ico new" width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/></svg>';
    }
    var flip = kind === 'waning' ? ' transform="scale(-1,1) translate(-24,0)"' : '';
    return '<svg class="moon-ico crescent" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path' + flip + ' d="M20.5 13.5A8.5 8.5 0 1 1 10.5 3.5a6.8 6.8 0 0 0 10 10z"/></svg>';
  }

  function renderRhythmTiles(opts) {
    var col = opts.color;
    var seasonName = opts.seasonName;
    var seasonIconHtml = icons.seasonSvg(opts.seasonKey || seasonName, col, 14);
    var seaBadge = opts.seasonBadge || '';
    var seaTile =
      '<button type="button" class="rt-tile" data-rt="season" aria-label="' + escapeHtml(t('openSeasonWheel', { name: seasonName })) + '">' +
        '<div class="rt-head">' +
          '<div class="rt-lbl">' + seasonIconHtml + '<span>' + escapeHtml(t('season')) + '</span></div>' +
          (seaBadge ? '<span class="rt-badge">' + escapeHtml(seaBadge) + '</span>' : '') +
        '</div>' +
        '<div class="rt-val">' + escapeHtml(seasonName) + '</div>' +
        '<div class="rt-sub">' + escapeHtml(opts.seasonSub) + '</div>' +
      '</button>';

    var moonTile = '';
    if (S.lunar && lunar && opts.moonMain) {
      var mBadge = opts.moonBadge || '';
      moonTile =
        '<button type="button" class="rt-tile" data-rt="moon" aria-label="' + escapeHtml(t('openMoonWheel', { name: opts.moonMain })) + '">' +
          '<div class="rt-head">' +
            '<div class="rt-lbl">' + moonSvg(opts.moonKind) + '<span>' + escapeHtml(t('moon')) + '</span></div>' +
            (mBadge ? '<span class="rt-badge rt-tithi">' + escapeHtml(mBadge) + '</span>' : '') +
          '</div>' +
          '<div class="rt-val">' + escapeHtml(opts.moonMain) + '</div>' +
          '<div class="rt-sub">' + escapeHtml(opts.moonSub) + '</div>' +
        '</button>';
    }
    return '<div class="wk-rhythm-grid' + (moonTile ? '' : ' single') + '">' + seaTile + moonTile + '</div>';
  }

  function renderDayCards(year, weekNum) {
    var start = weekStartMs(year, weekNum);
    var html = '';
    for (var i = 0; i < 7; i++) {
      var ms = start + i * dates.DAY_MS;
      var cls = ms < todayMs ? 'p' : (ms === todayMs ? 't' : '');
      html +=
        '<div class="d ' + cls + '">' +
        lunarDotHtml(ms) +
        dates.weekdayShort(ms) + '<i>' + num(dates.dayOfMonth(ms)) + '</i></div>';
    }
    return html;
  }

  /* ---------- Theme, Locale & Unified State Transitions ---------- */
  function applyTheme() {
    isDark = S.theme === 'auto' ? darkQuery.matches : S.theme === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      var bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
      if (bg) meta.content = bg;
    }
    if (window.AndroidBridge && typeof window.AndroidBridge.setTheme === 'function') {
      try { window.AndroidBridge.setTheme(isDark); } catch (e) {}
    }
  }

  function applyLocale() {
    document.documentElement.lang = S.lang === 'hi' ? 'hi' : 'en';
    document.title = t('brand');
    var brandEl = appEl.querySelector('.brand');
    if (brandEl) brandEl.textContent = t('brand');
    var setBtn = appEl.querySelector('[data-a="set"]');
    if (setBtn) setBtn.setAttribute('aria-label', t('settings'));
    if (ui.t0) ui.t0.textContent = t('tabAll');
    if (ui.t1) ui.t1.textContent = t('tabCur');
    if (ui.pyBtn) ui.pyBtn.setAttribute('aria-label', t('prevYear'));
    if (ui.nyBtn) ui.nyBtn.setAttribute('aria-label', t('nextYear'));
    if (ui.todayBtn) ui.todayBtn.textContent = t('thisWeek');
    if (ui.peekCard) ui.peekCard.setAttribute('aria-label', t('weekQuickPeek'));
    if (ui.calLeg) {
      ui.calLeg.innerHTML =
        '<span><i class="full"></i>' + escapeHtml(i18n.fullMoonName()) + '</span>' +
        '<span><i class="new"></i>' + escapeHtml(i18n.newMoonName()) + '</span>';
    }
    var scaleEl = appEl.querySelector('.strip-scale');
    if (scaleEl) {
      var lbls = i18n.stripScaleLabels();
      scaleEl.innerHTML = lbls.map(function (l) { return '<span>' + escapeHtml(l) + '</span>'; }).join('');
    }
  }

  function rhythmDetailOpts(anchorMs, seasonName, seasonSub, moonMain, moonSub, moonIllum, moonEl, weekNum, totalWeeks, year, seasonKey) {
    return {
      anchorMs: anchorMs,
      weekStartMs: weekStartMs(year, weekNum),
      seasonName: seasonName,
      seasonKey: seasonKey || icons.seasonKey(seasonName),
      seasonCaption: seasonName + ' — ' + seasonSub,
      moonCaption: (moonMain || t('lunarRhythmTitle')) + (moonSub ? ' — ' + moonSub : ''),
      moonIllum: moonIllum,
      moonEl: moonEl,
      weekNum: weekNum,
      totalWeeks: totalWeeks,
      year: year,
      mode: S.mode,
      start: S.start,
      moonPrimary: moonMain,
      hemi: S.hemi,
      isDark: isDark,
      lunarOn: !!(S.lunar && lunar),
      escapeHtml: escapeHtml
    };
  }

  WC.handleBack = function () {
    if (WC.walkthrough && WC.walkthrough.closeActive()) {
      return true;
    }
    if (WC.rhythmDetail && WC.rhythmDetail.closeActive()) {
      return true;
    }
    if (activeFocusNoteClose) {
      activeFocusNoteClose();
      return true;
    }
    var activeSheet = WC.sheet && WC.sheet.getActiveOverlay();
    if (activeSheet) {
      activeSheet.shut(true, true);
      return true;
    }
    if (peekState) {
      closePeek();
      return true;
    }
    if (activeTab === 1) {
      switchTab(0);
      return true;
    }
    return false;
  };

  function applyMonthHighlight() {
    if (!ui.cal) return;
    ui.cal.setAttribute('data-mh', S.monthHighlight ? '1' : '0');
    ui.cal.setAttribute('data-mhp', S.monthPalette || 'stone');
  }

  function applyStateTransition(opts) {
    var structure = !!(opts && opts.structure);
    var appearance = !!(opts && opts.appearance);
    if (appearance) {
      colors.clearCache();
      applyTheme();
      applyLocale();
      applyMonthHighlight();
    }
    if (structure) viewYear = null;
    renderAll(structure);
  }

  function onColorSchemeChange() {
    if (S.theme === 'auto') {
      applyStateTransition({ appearance: true, structure: false });
    }
  }

  if (darkQuery.addEventListener) darkQuery.addEventListener('change', onColorSchemeChange);
  else if (darkQuery.addListener) darkQuery.addListener(onColorSchemeChange);

  /* ---------- Surgical Sync After Note/Rating Edits ---------- */
  function syncHomeRating() {
    var bar = document.getElementById('hr');
    if (!bar) return;
    var val = S.rate[currentKey] || 0;
    bar.classList.remove('lvl-1', 'lvl-2', 'lvl-3');
    if (val) bar.classList.add('lvl-' + val);
    bar.querySelectorAll('button').forEach(function (btn) {
      var r = +btn.dataset.r;
      var lit = r <= val;
      var exact = r === val;
      btn.classList.toggle('lit', lit);
      btn.classList.toggle('exact', exact);
      btn.setAttribute('aria-pressed', String(exact));
    });
  }

  function syncWeek(key) {
    var parts = key.split('-');
    var y = +parts[0];
    var w = +parts[1];
    var rating = S.rate[key];
    var row = ui.list && ui.list.querySelector('.row[data-k="' + key + '"]');
    if (row) {
      row.classList.remove('r1', 'r2', 'r3');
      if (rating) row.classList.add('r' + rating);
      row.querySelector('.wn').classList.toggle('n', !!S.notes[key]);
      var start = weekStartMs(y, w);
      var seasonName = dates.seasonInfo(start + 3 * dates.DAY_MS, S.hemi).name;
      row.setAttribute('aria-label', formatWeekAria(w, start, seasonName, rating, !!S.notes[key]));
    }
    var bar = y === stripYear && ui.strip && ui.strip.children[w - 1];
    if (bar) {
      bar.classList.remove('r1', 'r2', 'r3');
      if (rating && !bar.classList.contains('c')) bar.classList.add('r' + rating);
    }
    if (key === currentKey) {
      syncHomeRating();
      var homeNote = document.getElementById('hn');
      if (homeNote && document.activeElement !== homeNote) {
        var cleanHome = sanitizeNoteHtml(S.notes[key] || '');
        homeNote.innerHTML = cleanHome;
        updateNoteStatus(document.getElementById('hn-st'), textFromCleanHtml(cleanHome), false);
      }
    }
  }

  function setNote(key, value, plainOpt, isSanitized) {
    var clean = value ? (isSanitized ? value : sanitizeNoteHtml(value)) : '';
    var plain = plainOpt !== undefined ? plainOpt : textFromCleanHtml(clean);
    if (plain) S.notes[key] = clean;
    else delete S.notes[key];
    store.save();
    syncWeek(key);
  }

  function toggleRating(key, val) {
    if (S.rate[key] === val) delete S.rate[key];
    else S.rate[key] = val;
    store.saveNow();
    gestures.haptic();
    syncWeek(key);
  }

  /* ---------- Zero-Jitter GPU Pager & Tabs ---------- */
  function setPagerX(x, settled) {
    pagerX = x;
    if (ui.track) {
      ui.track.style.transform = (settled && x === 0) ? '' : 'translate3d(' + x.toFixed(2) + 'px,0,0)';
    }
    if (ui.tabs) {
      var progress = Math.min(1, Math.max(0, -x / pagerWidth));
      ui.tabs.style.setProperty('--p', progress.toFixed(4));
    }
  }

  function syncTabButtons() {
    if (activeTab === renderedTab) return;
    renderedTab = activeTab;
    for (var i = 0; i < 2; i++) {
      var btn = ui['t' + i];
      if (btn) {
        btn.setAttribute('aria-selected', String(i === activeTab));
        btn.tabIndex = i === activeTab ? 0 : -1;
      }
    }
  }

  function syncPaneInert() {
    for (var i = 0; i < 2; i++) {
      var pane = ui['p' + i];
      if (pane) pane.inert = i !== activeTab;
    }
  }

  function switchTab(targetIndex) {
    closePeek();
    if (targetIndex === 0 && WC.rhythmDetail && WC.rhythmDetail.isOpen && WC.rhythmDetail.isOpen()) {
      WC.rhythmDetail.closeActive();
    }
    cancelAnimationFrame(pagerFrame);
    if (targetIndex !== activeTab) gestures.haptic();
    activeTab = targetIndex;
    syncTabButtons();
    syncPaneInert();
    if (ui.track) ui.track.classList.add('is-panning');
    var from = pagerX;
    var to = -targetIndex * pagerWidth;
    if (Math.abs(to - from) < 0.5) {
      setPagerX(to, true);
      if (ui.track) ui.track.classList.remove('is-panning');
      return;
    }
    var startTime = performance.now();
    var dur = gestures.prefersReducedMotion() ? 1 : 300;
    (function step(now) {
      var k = Math.min(1, Math.max(0, now - startTime) / dur);
      var done = k >= 1;
      /* Smooth quintic ease-out */
      var eased = 1 - Math.pow(1 - k, 5);
      setPagerX(done ? to : from + (to - from) * eased, done);
      if (!done) {
        pagerFrame = requestAnimationFrame(step);
      } else {
        pagerFrame = 0;
        if (ui.track) ui.track.classList.remove('is-panning');
        syncPaneInert();
      }
    })(startTime);
  }

  /* ---------- Shell & Live Scroll Tracking ---------- */
  function mountShell() {
    appEl.innerHTML =
      '<div class="app">' +
        '<div class="top">' +
          '<span class="top-sp" aria-hidden="true"></span>' +
          '<span class="brand" id="brandTitle" role="button" tabindex="0">' + escapeHtml(t('brand')) + '</span>' +
          '<button class="ico" data-a="set" aria-label="' + escapeHtml(t('settings')) + '">' +
            '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
              '<circle cx="12" cy="12" r="3"/>' +
              '<path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>' +
            '</svg>' +
          '</button>' +
        '</div>' +
        '<div class="tabs" id="tabs" role="tablist">' +
          '<i class="ind"></i>' +
          '<button role="tab" id="t0" data-t="0" aria-controls="p0">' + escapeHtml(t('tabAll')) + '</button>' +
          '<button role="tab" id="t1" data-t="1" aria-controls="p1">' + escapeHtml(t('tabCur')) + '</button>' +
        '</div>' +
        '<div class="pager" id="pg">' +
          '<div class="trk" id="trk">' +
            '<section class="pane pl" id="p0" role="tabpanel" aria-labelledby="t0">' +
              '<div class="lh">' +
                '<div class="yr">' +
                  '<button id="pyBtn" data-a="py" aria-label="' + escapeHtml(t('prevYear')) + '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>' +
                  '<span id="yrLabel"></span>' +
                  '<button id="nyBtn" data-a="ny" aria-label="' + escapeHtml(t('nextYear')) + '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg></button>' +
                '</div>' +
                '<button class="today" id="ty" data-a="ty">' + escapeHtml(t('thisWeek')) + '</button>' +
              '</div>' +
              '<div class="cal">' +
                '<div class="cal-meta">' +
                  '<div class="cal-mo"><i id="moDot"></i><b id="moName"></b><span id="moSea"></span></div>' +
                  '<div class="cal-leg" id="calLeg"></div>' +
                '</div>' +
                '<div class="wh" id="wh"></div>' +
                '<div id="list"></div>' +
                '<div class="peek-card" id="peekCard" role="region" aria-label="' + escapeHtml(t('weekQuickPeek')) + '" aria-hidden="true"></div>' +
              '</div>' +
              '<div class="strip-wrap">' +
                '<div class="scrub-tip" id="scrubTip" aria-hidden="true"><i id="stDot"></i><b id="stWk"></b><span id="stMeta"></span></div>' +
                '<div class="strip-track" id="stTrack">' +
                  '<div class="strip-row">' +
                    '<span class="strip-cue" aria-hidden="true"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></span>' +
                    '<div class="strip" id="st" aria-hidden="true"></div>' +
                    '<span class="strip-cue" aria-hidden="true"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg></span>' +
                  '</div>' +
                  '<div class="strip-scale" aria-hidden="true"></div>' +
                '</div>' +
              '</div>' +
            '</section>' +
            '<section class="pane" id="p1" role="tabpanel" aria-labelledby="t1"></section>' +
          '</div>' +
        '</div>' +
      '</div>';

    ui.tabs = document.getElementById('tabs');
    ui.t0 = document.getElementById('t0');
    ui.t1 = document.getElementById('t1');
    ui.p0 = document.getElementById('p0');
    ui.p1 = document.getElementById('p1');
    ui.pager = document.getElementById('pg');
    ui.track = document.getElementById('trk');
    ui.pyBtn = document.getElementById('pyBtn');
    ui.nyBtn = document.getElementById('nyBtn');
    ui.yrLabel = document.getElementById('yrLabel');
    ui.moDot = document.getElementById('moDot');
    ui.moName = document.getElementById('moName');
    ui.moSea = document.getElementById('moSea');
    ui.calLeg = document.getElementById('calLeg');
    ui.todayBtn = document.getElementById('ty');
    ui.weekHeader = document.getElementById('wh');
    ui.cal = ui.p0.querySelector('.cal');
    ui.list = document.getElementById('list');
    ui.peekCard = document.getElementById('peekCard');
    ui.strip = document.getElementById('st');
    ui.stripTrack = document.getElementById('stTrack');
    ui.scrubTip = document.getElementById('scrubTip');
    ui.stDot = document.getElementById('stDot');
    ui.stWk = document.getElementById('stWk');
    ui.stMeta = document.getElementById('stMeta');

    applyLocale();
    applyMonthHighlight();
    bindBrandEasterEgg();
    ui.list.addEventListener('scroll', onListScroll, { passive: true });
    bindP1ElasticOverscroll();
    pagerWidth = ui.pager.clientWidth || 1;
    setPagerX(-activeTab * pagerWidth, true);
    renderedTab = -1;
    syncTabButtons();
    syncPaneInert();
  }

  /* Playful Press-and-Hold Firecracker + Year Pop-Up Easter Egg on Main Title */
  function bindBrandEasterEgg() {
    var el = document.getElementById('brandTitle');
    if (!el || el._eeBound) return;
    el._eeBound = true;
    var holdTimer = 0;
    var resetTimer = 0;
    var active = false;

    function launchFireworks() {
      if (active) return;
      active = true;
      gestures.haptic();
      var yrStr = num(new Date(todayMs).getUTCFullYear());
      var origText = t('brand');

      el.classList.remove('ee-pop');
      void el.offsetWidth;
      el.textContent = yrStr;
      el.classList.add('ee-pop');

      if (!gestures.prefersReducedMotion()) {
        var rect = el.getBoundingClientRect();
        var host = document.createElement('div');
        host.className = 'ee-fx-host';
        host.setAttribute('aria-hidden', 'true');
        host.style.left = (rect.left + rect.width / 2).toFixed(1) + 'px';
        host.style.top = (rect.top + rect.height / 2).toFixed(1) + 'px';

        var palette = ['#e67e22', '#1f6e7a', '#d9485f', '#e8b030', '#2e8b57', '#6c5ce7'];
        var origins = [
          { ox: -rect.width * 0.52, oy: 4, baseAng: -145, spread: 70, count: 7, distMin: 30, distMax: 58 },
          { ox:  rect.width * 0.52, oy: 4, baseAng: -35,  spread: 70, count: 7, distMin: 30, distMax: 58 },
          { ox:  0,                 oy: 0, baseAng: -90,  spread: 360, count: 10, distMin: 22, distMax: 46 }
        ];

        for (var g = 0; g < origins.length; g++) {
          var o = origins[g];
          /* Left & right mini rocket streaks */
          if (g < 2) {
            var trail = document.createElement('span');
            trail.className = 'ee-rocket ' + (g === 0 ? 'ee-rocket-l' : 'ee-rocket-r');
            trail.style.setProperty('--ox', o.ox.toFixed(1) + 'px');
            trail.style.setProperty('--oy', o.oy.toFixed(1) + 'px');
            host.appendChild(trail);
          }
          for (var j = 0; j < o.count; j++) {
            var sp = document.createElement('span');
            sp.className = 'ee-spark' + (j % 3 === 0 ? ' ee-star' : '');
            var angDeg = o.baseAng + ((j / Math.max(1, o.count - 1)) - 0.5) * o.spread + (Math.random() * 14 - 7);
            var rad = angDeg * Math.PI / 180;
            var dist = o.distMin + Math.random() * (o.distMax - o.distMin);
            var tx = Math.cos(rad) * dist;
            var ty = Math.sin(rad) * dist;
            sp.style.setProperty('--ox', o.ox.toFixed(1) + 'px');
            sp.style.setProperty('--oy', o.oy.toFixed(1) + 'px');
            sp.style.setProperty('--tx', tx.toFixed(1) + 'px');
            sp.style.setProperty('--ty', ty.toFixed(1) + 'px');
            sp.style.setProperty('--c', palette[(g * 3 + j) % palette.length]);
            sp.style.setProperty('--d', ((g === 2 ? 40 : 90) + Math.random() * 70).toFixed(0) + 'ms');
            host.appendChild(sp);
          }
        }
        document.body.appendChild(host);
        setTimeout(function () { if (host.parentNode) host.parentNode.removeChild(host); }, 1150);
      }

      clearTimeout(resetTimer);
      resetTimer = setTimeout(function () {
        el.classList.remove('ee-pop');
        el.classList.add('ee-back');
        el.textContent = origText;
        setTimeout(function () {
          el.classList.remove('ee-back');
          active = false;
        }, 280);
      }, 1650);
    }

    function cancelHold() {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = 0;
      }
      el.classList.remove('ee-holding');
    }

    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      cancelHold();
      el.classList.add('ee-holding');
      holdTimer = setTimeout(function () {
        holdTimer = 0;
        el.classList.remove('ee-holding');
        launchFireworks();
      }, 420);
    });
    el.addEventListener('pointerup', cancelHold);
    el.addEventListener('pointercancel', cancelHold);
    el.addEventListener('pointerleave', cancelHold);
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        launchFireworks();
      }
    });
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  /* Smooth rubber-band elastic overscroll on Current Week (#p1) */
  function bindP1ElasticOverscroll() {
    if (!ui.p1) return;
    var startY = 0;
    var startX = 0;
    var pullY = 0;
    var tracking = false;
    var activePull = false;

    function getInner() {
      return document.getElementById('p1Inner');
    }

    function resetPull() {
      var inner = getInner();
      if (!inner) return;
      if (pullY !== 0) {
        inner.style.transition = gestures.prefersReducedMotion()
          ? 'none'
          : 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)';
        inner.style.transform = '';
      }
      pullY = 0;
      tracking = false;
      activePull = false;
    }

    ui.p1.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      if (e.target.closest('[contenteditable="true"], textarea')) return;
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
      pullY = 0;
      tracking = true;
      activePull = false;
      var inner = getInner();
      if (inner) inner.style.transition = 'none';
    }, { passive: true });

    ui.p1.addEventListener('touchmove', function (e) {
      if (!tracking || e.touches.length !== 1) return;
      var dy = e.touches[0].clientY - startY;
      var dx = e.touches[0].clientX - startX;
      if (!activePull && Math.abs(dx) > Math.abs(dy) * 0.9) {
        tracking = false;
        return;
      }
      var atTop = ui.p1.scrollTop <= 0;
      var atBottom = ui.p1.scrollTop + ui.p1.clientHeight >= ui.p1.scrollHeight - 1;
      if ((atTop && dy > 0) || (atBottom && dy < 0)) {
        activePull = true;
        var sign = dy > 0 ? 1 : -1;
        var absDy = Math.abs(dy);
        /* Logarithmic rubber-band resistance (max 48px) */
        pullY = sign * Math.min(48, 48 * (1 - Math.exp(-absDy / 145)));
        var inner = getInner();
        if (inner) {
          inner.style.transition = 'none';
          inner.style.transform = 'translate3d(0,' + pullY.toFixed(1) + 'px,0)';
        }
      } else if (activePull) {
        resetPull();
      }
    }, { passive: true });

    ui.p1.addEventListener('touchend', resetPull, { passive: true });
    ui.p1.addEventListener('touchcancel', resetPull, { passive: true });
  }

  function getRowEl(idx) {
    return rowEls[idx] || null;
  }

  function rebuildYearOffsets() {
    yearStartIdx = {};
    for (var i = 0; i < rowMeta.length; i++) {
      var y = rowMeta[i].year;
      if (yearStartIdx[y] === undefined) yearStartIdx[y] = i;
    }
  }

  function cacheRowGeometry() {
    rowEls = ui.list ? Array.prototype.slice.call(ui.list.querySelectorAll('.row')) : [];
    ui.curRow = ui.list.querySelector('.cur');
    curRowCenter = ui.curRow ? gestures.centerTop(ui.curRow, ui.list) : null;
    for (var i = 0; i < rowMeta.length; i++) {
      var el = rowEls[i];
      if (el) {
        rowMeta[i].top = el.offsetTop + el.offsetHeight * 0.5;
        rowMeta[i].rowTop = el.offsetTop;
        rowMeta[i].rowHeight = el.offsetHeight;
      }
    }
  }

  /* Purely continuous year chunk — ZERO year divider rows */
  function buildYearChunk(yr, curYear, curWeek) {
    var totalWeeks = dates.weeksInYear(yr, S.mode, S.start);
    var isCurrentYear = yr === curYear;
    var baseStart = dates.weekOneStart(yr, S.mode, S.start);
    var html = '';
    var meta = [];
    var seasonColors = [];

    for (var w = 1; w <= totalWeeks; w++) {
      var start = baseStart + (w - 1) * dates.WEEK_MS;
      var mid = start + 3 * dates.DAY_MS;
      var key = yr + '-' + w;
      var stateClass = isCurrentYear
        ? (w < curWeek ? 'past' : (w === curWeek ? 'cur' : ''))
        : (yr < curYear ? 'past' : '');
      var col = weekColorFor(mid);
      var rating = S.rate[key];
      var hasNote = !!S.notes[key];
      var sInfo = dates.seasonInfo(mid, S.hemi);
      var seasonName = sInfo.name;
      seasonColors.push(col.solid);
      var end = start + 6 * dates.DAY_MS;
      var midMoShort = dates.formatMonthShort(mid);
      var midMoLong = dates.formatMonthLong(mid);
      meta.push({
        year: yr,
        week: w,
        top: 0,
        rowTop: 0,
        rowHeight: 48,
        startCalYear: new Date(start).getUTCFullYear(),
        startMonthShort: dates.formatMonthShort(start),
        startMonthLong: dates.formatMonthLong(start),
        midCalYear: new Date(mid).getUTCFullYear(),
        midMonthShort: midMoShort,
        midMonthLong: midMoLong,
        endCalYear: new Date(end).getUTCFullYear(),
        endMonthShort: dates.formatMonthShort(end),
        endMonthLong: dates.formatMonthLong(end),
        monthShort: midMoShort,
        monthLong: midMoLong,
        season: seasonName,
        seasonKey: sInfo.key,
        color: col.solid
      });

      var cellsHtml = '';
      for (var q = 0; q < 7; q++) {
        var ms = start + q * dates.DAY_MS;
        var dom = dates.dayOfMonth(ms);
        var moIdx = new Date(ms).getUTCMonth();
        var isFirst = dom === 1;
        var mCls = (moIdx % 2 === 1 ? ' mo-odd' : ' mo-even') +
          (isFirst && q > 0 ? ' mb-l' : '') +
          (dom <= 7 ? ' mb-t' : '');
        cellsHtml +=
          '<span class="c' + (ms < todayMs ? ' p' : (ms === todayMs ? ' t' : '')) + (isFirst ? ' m' : '') + mCls + '">' +
          lunarDotHtml(ms) +
          (isFirst ? '<small>' + dates.formatMonthShort(ms) + '</small>' : '') +
          num(dom) +
          '</span>';
      }

      var label = formatWeekAria(w, start, seasonName, rating, hasNote);

      html +=
        '<button class="row ' + stateClass + (rating ? ' r' + rating : '') + '" ' +
        'style="--s:' + col.solid + ';--st:' + col.text + '" ' +
        'aria-label="' + escapeHtml(label) + '" data-k="' + key + '" data-y="' + yr + '" data-w="' + w + '">' +
        '<span class="wn' + (hasNote ? ' n' : '') + '">' + num(w) + '</span>' +
        '<span class="wk-strip">' + cellsHtml + '</span>' +
        '</button>';
    }

    return { html: html, meta: meta, seasonColors: isCurrentYear ? seasonColors : null };
  }

  function renderStripForYear(yr) {
    if (!ui.strip || yr === stripYear) return;
    stripYear = yr;
    var curTuple = currentWeekTuple();
    var curYear = curTuple[0];
    var curWeek = curTuple[1];
    var totalWeeks = dates.weeksInYear(yr, S.mode, S.start);
    var isCurrentYear = yr === curYear;
    var baseStart = dates.weekOneStart(yr, S.mode, S.start);
    var barsHtml = '';
    for (var w = 1; w <= totalWeeks; w++) {
      var start = baseStart + (w - 1) * dates.WEEK_MS;
      var mid = start + 3 * dates.DAY_MS;
      var key = yr + '-' + w;
      var stateClass = isCurrentYear
        ? (w < curWeek ? 'past' : (w === curWeek ? 'cur' : ''))
        : (yr < curYear ? 'past' : '');
      var col = weekColorFor(mid);
      var rating = S.rate[key];
      var barState = stateClass === 'past' ? 'p' : (stateClass === 'cur' ? 'c' : '');
      barsHtml +=
        '<i data-n="' + w + '" style="--s:' + col.solid + '" class="' + barState + (rating && barState !== 'c' ? ' r' + rating : '') + '"></i>';
    }
    ui.strip.innerHTML = barsHtml;
    highlightedBarIndex = -1;
  }

  function extendContinuousYears() {
    extendFrame = 0;
    if (!ui.list || scrubIndex >= 0 || loadedStartYear === null || loadedEndYear === null) return;
    var curTuple = currentWeekTuple();
    var curYear = curTuple[0];
    var curWeek = curTuple[1];
    var changed = false;

    if (ui.list.scrollTop + ui.list.clientHeight > ui.list.scrollHeight - 520 && loadedEndYear < dates.MAX_YEAR) {
      var nextY = loadedEndYear + 1;
      var chunkNext = buildYearChunk(nextY, curYear, curWeek);
      ui.list.insertAdjacentHTML('beforeend', chunkNext.html);
      for (var i = 0; i < chunkNext.meta.length; i++) rowMeta.push(chunkNext.meta[i]);
      loadedEndYear = nextY;
      changed = true;
    }

    if (ui.list.scrollTop < 520 && loadedStartYear > dates.MIN_YEAR) {
      var prevY = loadedStartYear - 1;
      var chunkPrev = buildYearChunk(prevY, curYear, curWeek);
      var prevH = ui.list.scrollHeight;
      var prevScroll = ui.list.scrollTop;
      if (ui.hlTag) {
        ui.hlTag.insertAdjacentHTML('afterend', chunkPrev.html);
      } else {
        ui.list.insertAdjacentHTML('afterbegin', chunkPrev.html);
      }
      var deltaH = ui.list.scrollHeight - prevH;
      ui.list.scrollTop = prevScroll + deltaH;
      rowMeta = chunkPrev.meta.concat(rowMeta);
      loadedStartYear = prevY;
      changed = true;
    }

    if (changed) {
      rebuildYearOffsets();
      cacheRowGeometry();
      updateScrollMonth();
    }
  }

  function paintMonthBar(idx) {
    var m = rowMeta[idx];
    var key = 'w:' + idx;
    if (!m || key === lastMetaKey) return;
    lastMetaKey = key;
    if (ui.moDot) {
      ui.moDot.hidden = false;
      ui.moDot.innerHTML = icons.seasonSvg(m.seasonKey, m.color, 13);
    }
    if (ui.moName) ui.moName.textContent = m.monthLong;
    if (ui.moSea) ui.moSea.textContent = '· ' + m.season;
  }

  function updateScrollMonth() {
    if (!rowMeta.length || !ui.list) return;
    var n = rowMeta.length;
    var viewTop = ui.list.scrollTop;
    var viewBot = viewTop + ui.list.clientHeight;

    var lo = 0;
    var hi = n - 1;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (rowMeta[mid].top < viewTop) lo = mid + 1;
      else hi = mid;
    }
    var firstIdx = lo;

    lo = firstIdx;
    hi = n - 1;
    while (lo < hi) {
      var mid2 = (lo + hi + 1) >> 1;
      if (rowMeta[mid2].top <= viewBot) lo = mid2;
      else hi = mid2 - 1;
    }
    var lastIdx = lo;

    var mFirst = rowMeta[firstIdx];
    var mLast = rowMeta[lastIdx];
    if (!mFirst || !mLast) return;

    var yrCounts = {};
    var domYear = mFirst.year;
    var bestCount = 0;
    for (var i = firstIdx; i <= lastIdx; i++) {
      var ry = rowMeta[i].year;
      yrCounts[ry] = (yrCounts[ry] || 0) + 1;
      if (yrCounts[ry] > bestCount) {
        bestCount = yrCounts[ry];
        domYear = ry;
      }
    }

    var range = dates.computeVisibleRange(mFirst, mLast);
    if (range.yrText !== lastYrKey) {
      lastYrKey = range.yrText;
      if (ui.yrLabel) {
        ui.yrLabel.textContent = range.yrText;
        ui.yrLabel.classList.toggle('span-yrs', range.spansYears);
      }
    }

    if (domYear !== viewYear) {
      viewYear = domYear;
      if (ui.pyBtn) ui.pyBtn.disabled = viewYear <= dates.MIN_YEAR;
      if (ui.nyBtn) ui.nyBtn.disabled = viewYear >= dates.MAX_YEAR;
      renderStripForYear(domYear);
    }

    var label = range.monthText;
    var key = 'r:' + label;
    if (key === lastMetaKey) return;
    lastMetaKey = key;

    if (ui.moDot) {
      ui.moDot.hidden = true;
      ui.moDot.innerHTML = '';
    }
    if (ui.moName) ui.moName.textContent = label;
    if (ui.moSea) ui.moSea.textContent = '';
  }

  function updateTodayButton() {
    if (!ui.todayBtn) return;
    var isAt = curRowCenter !== null && Math.abs(curRowCenter - ui.list.scrollTop) < 30;
    if (isAt !== todayBtnAt) {
      todayBtnAt = isAt;
      ui.todayBtn.classList.toggle('at', isAt);
    }
  }

  var scrollRaf = 0;
  function onListScroll() {
    if (peekState) closePeek();
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(function () {
      scrollRaf = 0;
      updateTodayButton();
      if (scrubIndex < 0) {
        updateScrollMonth();
        if (!extendFrame && ui.list && (ui.list.scrollTop < 560 || ui.list.scrollTop + ui.list.clientHeight > ui.list.scrollHeight - 560)) {
          extendFrame = requestAnimationFrame(extendContinuousYears);
        }
      }
    });
  }

  function positionScrubHud(globalIdx, rect, barIdx, barCount) {
    var m = rowMeta[globalIdx];
    if (!m || !ui.scrubTip) return;

    ui.stDot.innerHTML = icons.seasonSvg(m.seasonKey, m.color, 13);
    ui.stWk.textContent = t('weekShortPrefix') + num(m.week);
    ui.stMeta.textContent = m.monthShort + ' · ' + m.season;
    ui.scrubTip.classList.add('on');

    var count = barCount || 1;
    var tipW = ui.scrubTip.offsetWidth || 120;
    var rawCenter = ((barIdx + 0.5) / count) * rect.width;
    var clampedX = Math.max(0, Math.min(rect.width - tipW, rawCenter - tipW / 2));
    ui.scrubTip.style.transform = 'translate3d(' + clampedX.toFixed(1) + 'px, 0, 0)';

    if (ui.hlTag) {
      ui.hlTag.innerHTML = icons.seasonSvg(m.seasonKey, m.color, 13) + '<span>' + escapeHtml(m.monthLong + ' · ' + m.season) + '</span>';
      var tagY = m.rowTop >= 40 ? (m.rowTop - 36) : (m.rowTop + m.rowHeight + 10);
      ui.hlTag.style.transform = 'translate3d(0, ' + tagY + 'px, 0)';
      ui.hlTag.classList.add('on');
    }
  }

  function renderYearGrid(centerCurrent) {
    var curTuple = currentWeekTuple();
    var curYear = curTuple[0];
    var curWeek = curTuple[1];
    if (viewYear === null) viewYear = curYear;
    viewYear = dates.clampYear(viewYear);

    var prevScroll = ui.list.scrollTop;
    var baseStart = dates.weekOneStart(viewYear, S.mode, S.start);
    var todayDow = new Date(todayMs).getUTCDay();

    loadedStartYear = dates.clampYear(viewYear - 1);
    loadedEndYear = dates.clampYear(viewYear + 1);

    lastYrKey = '';
    ui.yrLabel.textContent = num(viewYear);
    ui.yrLabel.classList.remove('span-yrs');
    ui.pyBtn.disabled = viewYear <= dates.MIN_YEAR;
    ui.nyBtn.disabled = viewYear >= dates.MAX_YEAR;
    if (ui.calLeg) ui.calLeg.hidden = !S.lunar;

    var headerDays = '';
    for (var z = 0; z < 7; z++) {
      var dayMs = baseStart + z * dates.DAY_MS;
      var isTodayCol = new Date(dayMs).getUTCDay() === todayDow;
      headerDays += '<span' + (isTodayCol ? ' class="t"' : '') + '>' + dates.weekdayShort(dayMs) + '</span>';
    }
    ui.weekHeader.innerHTML = '<span class="wh-wk">' + escapeHtml(t('wkCol')) + '</span><div class="wh-days">' + headerDays + '</div>';

    var rowsHtml = '<div class="hl-tag" id="hlTag" aria-hidden="true"></div>';
    rowMeta = [];
    var currentYearColors = null;

    for (var yr = loadedStartYear; yr <= loadedEndYear; yr++) {
      var chunk = buildYearChunk(yr, curYear, curWeek);
      rowsHtml += chunk.html;
      for (var m = 0; m < chunk.meta.length; m++) rowMeta.push(chunk.meta[m]);
      if (chunk.seasonColors) currentYearColors = chunk.seasonColors;
    }

    highlightedIndex = -1;
    highlightedBarIndex = -1;
    lastMetaKey = '';
    stripYear = null;
    ui.list.innerHTML = rowsHtml;
    ui.hlTag = document.getElementById('hlTag');
    rebuildYearOffsets();
    renderStripForYear(viewYear);
    cacheRowGeometry();

    if (centerCurrent) {
      if (viewYear === curYear && curRowCenter !== null) {
        gestures.glide(ui.list, curRowCenter, 0);
      } else {
        var targetIdx = yearStartIdx[viewYear] || 0;
        var targetEl = getRowEl(targetIdx);
        ui.list.scrollTop = targetEl ? Math.max(0, targetEl.offsetTop - 8) : 0;
      }
    } else {
      ui.list.scrollTop = prevScroll;
    }
    todayBtnAt = null;
    updateTodayButton();
    updateScrollMonth();

    return { seasonColors: currentYearColors };
  }

  function renderCurrentWeek(precomputedColors) {
    if (WC.rhythmDetail && WC.rhythmDetail.closeActive) WC.rhythmDetail.closeActive(true);
    var prevScroll = ui.p1.scrollTop;
    var curTuple = currentWeekTuple();
    var curYear = curTuple[0];
    var curWeek = curTuple[1];
    var curStart = dates.weekOneStart(curYear, S.mode, S.start);
    var totalWeeks = dates.weeksInYear(curYear, S.mode, S.start);
    var calYear = new Date(todayMs).getUTCFullYear();
    var dayOfCalYear = dates.dayOfYear(todayMs) + 1;
    var daysInCalYr = dates.daysInYear(calYear);
    var pct = Math.min(100, Math.max(1, Math.round(dayOfCalYear / daysInCalYr * 100)));
    var season = dates.seasonInfo(todayMs, S.hemi);
    var weeksLeft = totalWeeks - curWeek;
    currentKey = curYear + '-' + curWeek;

    var ribbonColors = precomputedColors;
    if (!ribbonColors) {
      ribbonColors = [];
      for (var w = 1; w <= totalWeeks; w++) {
        ribbonColors.push(weekColorFor(curStart + (w - 1) * dates.WEEK_MS + 3 * dates.DAY_MS).solid);
      }
    }

    var colNow = weekColorFor(todayMs);
    var moonMain = '', moonSub = '', moonKind = 'waxing', moonBadge = '';
    var moonIllum = null;
    var moonEl = null;
    if (S.lunar && lunar) {
      var lun = lunar.liveInfo(todayMs);
      moonKind = lun.kind;
      moonBadge = i18n.tithiUnit() + ' ' + num(lun.pakshaDay) + '/' + num(15);
      moonMain = lun.label;
      moonSub = lun.subText;
      moonIllum = lun.illum;
      moonEl = lunar.elongationAt(Date.now());
    }
    var seasonSubStr = t('daysLeftArrow', { d: num(season.daysUntil), next: season.nextEvent });
    var rhythmHtml = renderRhythmTiles({
      color: colNow.solid,
      seasonKey: season.key,
      seasonName: season.name,
      seasonSub: seasonSubStr,
      moonKind: moonKind,
      moonBadge: moonBadge,
      moonMain: moonMain,
      moonSub: moonSub
    });

    var curRate = S.rate[currentKey] || 0;
    var weeksLeftStr = weeksLeft === 1
      ? t('weeksLeft1', { n: num(weeksLeft) })
      : t('weeksLeftN', { n: num(weeksLeft) });
    var pctStr = t('pctOfYear', {
      pct: num(pct),
      yr: num(calYear),
      d: num(dayOfCalYear),
      tot: num(daysInCalYr)
    });

    ui.p1.innerHTML =
      '<div class="p1-inner" id="p1Inner">' +
        '<div class="wk-hero" style="--s:' + colNow.solid + '">' +
          '<div class="wk-hero-top">' +
            '<div class="wk-hero-meta">' +
              '<span class="wk-rel now">' + escapeHtml(t('today')) + '</span>' +
              '<b class="wk-dates">' + escapeHtml(dates.formatFullDate(todayMs)) + '</b>' +
            '</div>' +
            '<div class="wk-badge" style="--s:' + colNow.solid + '">' +
              '<span>' + escapeHtml(t('weekWord')) + '</span><strong>' + num(curWeek) + '</strong>' +
            '</div>' +
          '</div>' +
          '<div class="days">' + renderDayCards(curYear, curWeek) + '</div>' +
          rhythmHtml +
        '</div>' +
        '<div class="wk-notes-block">' +
          '<div class="q wk-q-first">' + escapeHtml(t('notes')) + '</div>' +
          renderRichNoteHtml('hn', t('notePh', { w: num(curWeek) }), S.notes[currentKey] || '') +
        '</div>' +
        '<div class="wk-rate-block wk-rate-inline">' +
          '<span class="q wk-q-inline">' + escapeHtml(t('rateWeek')) + '</span>' +
          icons.renderStarsHtml({
            id: 'hr',
            rate: curRate,
            ariaLabel: t('curWeekRatingAria'),
            size: 22
          }) +
        '</div>' +
        '<div class="wk-prog-card">' +
          '<div class="prog" role="progressbar" aria-label="' + escapeHtml(t('yearProgress')) + '" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100">' +
            '<i style="width:' + pct + '%;background-image:linear-gradient(90deg,' + ribbonColors.join(',') + ');background-size:' + (1e4 / pct).toFixed(2) + '% 100%"></i>' +
          '</div>' +
          '<div class="cap">' +
            '<span>' + escapeHtml(pctStr) + '</span>' +
            '<span><b>' + escapeHtml(weeksLeftStr) + '</b></span>' +
          '</div>' +
        '</div>' +
      '</div>';

    ui.p1.scrollTop = prevScroll;
    var rhythmGrid = ui.p1.querySelector('.wk-rhythm-grid');
    if (rhythmGrid && WC.rhythmDetail) {
      WC.rhythmDetail.bindTiles(rhythmGrid, rhythmDetailOpts(
        weekStartMs(curYear, curWeek) + 3 * dates.DAY_MS,
        season.name,
        seasonSubStr,
        moonMain,
        moonSub,
        moonIllum,
        moonEl,
        curWeek,
        totalWeeks,
        curYear,
        season.key
      ));
    }
    bindRichNote(
      document.getElementById('hn'),
      document.getElementById('hn-st'),
      function (val, plain) { setNote(currentKey, val, plain, true); },
      dayCheck,
      false,
      function () { return t('weekNotesTitle', { w: num(curWeek) }); },
      function () { return S.notes[currentKey] || ''; }
    );
  }

  function renderAll(centerCurrent) {
    var gridInfo = renderYearGrid(centerCurrent);
    renderCurrentWeek(gridInfo.seasonColors);
  }

  function jumpToYear(targetYear, dir) {
    targetYear = dates.clampYear(targetYear);
    if (loadedStartYear !== null && targetYear >= loadedStartYear && targetYear <= loadedEndYear) {
      var idx = yearStartIdx[targetYear];
      var row = idx !== undefined ? getRowEl(idx) : null;
      if (row && ui.list) {
        gestures.glide(ui.list, Math.max(0, row.offsetTop - 8), DUR_LONG);
        return;
      }
    }
    viewYear = targetYear;
    renderYearGrid(true);
    animateYearShift(dir || 0);
  }

  function jumpToToday() {
    var curYear = currentWeekYear();
    if (curRowCenter !== null && loadedStartYear !== null && curYear >= loadedStartYear && curYear <= loadedEndYear) {
      gestures.glide(ui.list, curRowCenter, DUR_LONG);
    } else {
      viewYear = curYear;
      renderYearGrid(true);
      animateYearShift(0);
    }
  }

  function revealWeek(year, weekNum) {
    var loaded = loadedStartYear !== null && year >= loadedStartYear && year <= loadedEndYear;
    if (!loaded) {
      viewYear = year;
      renderYearGrid(false);
    }
    var offset = yearStartIdx[year];
    var row = offset !== undefined ? getRowEl(offset + weekNum - 1) : (ui.list && ui.list.querySelector('.row[data-k="' + year + '-' + weekNum + '"]'));
    if (!row || !ui.list) return;
    var top = row.offsetTop;
    var scrollTop = ui.list.scrollTop;
    var height = ui.list.clientHeight;
    if (!loaded || top < scrollTop + 14 || top + row.offsetHeight > scrollTop + height - 14) {
      gestures.glide(ui.list, gestures.centerTop(row, ui.list), !loaded ? 0 : DUR_LONG);
    }
  }

  function animateYearShift(direction) {
    if (gestures.prefersReducedMotion()) return;
    [ui.list, ui.strip].forEach(function (el) {
      if (el) {
        el.animate(
          [{ opacity: 0, transform: 'translateX(' + (direction * 28) + 'px)' }, { opacity: 1, transform: 'none' }],
          { duration: DUR_MED, easing: EASE }
        );
      }
    });
  }

  function onSheetRemoved() {
    if (pendingSync) {
      var diff = pendingSync;
      pendingSync = null;
      applyStateTransition({ structure: diff.structureChanged, appearance: diff.appearanceChanged });
    }
    dayCheck();
  }

  function buildSheetContext() {
    return {
      appEl: appEl,
      escapeHtml: escapeHtml,
      showToast: showToast,
      isDark: function () { return isDark; },
      currentWeekTuple: currentWeekTuple,
      weekStartMs: weekStartMs,
      weekColorFor: weekColorFor,
      renderDayCards: renderDayCards,
      renderRhythmTiles: renderRhythmTiles,
      rhythmDetailOpts: rhythmDetailOpts,
      setNote: setNote,
      toggleRating: toggleRating,
      syncWeek: syncWeek,
      revealWeek: revealWeek,
      applyStateTransition: applyStateTransition,
      onSheetRemoved: onSheetRemoved
    };
  }

  /* ---------- Scrubber & Global Events ---------- */
  function clearScrubHighlight() {
    clearTimeout(highlightTimer);
    if (ui.list) ui.list.classList.remove('scrub');
    if (ui.stripTrack) ui.stripTrack.classList.remove('scrubbing');
    if (ui.scrubTip) ui.scrubTip.classList.remove('on');
    if (ui.hlTag) ui.hlTag.classList.remove('on');
    if (highlightedBarIndex >= 0) {
      if (ui.strip && ui.strip.children[highlightedBarIndex]) ui.strip.children[highlightedBarIndex].classList.remove('h');
      highlightedBarIndex = -1;
    }
    if (highlightedIndex >= 0) {
      var prevRow = getRowEl(highlightedIndex);
      if (prevRow) prevRow.classList.remove('hl');
      highlightedIndex = -1;
    }
    if (scrubIndex < 0) updateScrollMonth();
  }

  /* ---------- Long-Press Contextual Week Peek ---------- */
  var peekState = null;
  var holdTimer = 0;
  var holdOrigin = null;
  var suppressRowClickUntil = 0;

  function closePeek() {
    if (!peekState) return;
    if (peekState.row) peekState.row.classList.remove('peek');
    if (ui.list) ui.list.classList.remove('peeking');
    if (ui.peekCard) {
      ui.peekCard.classList.remove('on');
      ui.peekCard.setAttribute('aria-hidden', 'true');
    }
    peekState = null;
  }

  function renderPeekContents(year, weekNum) {
    var key = year + '-' + weekNum;
    var start = weekStartMs(year, weekNum);
    var end = start + 6 * dates.DAY_MS;
    var mid = start + 3 * dates.DAY_MS;
    var col = weekColorFor(mid);
    var season = dates.seasonInfo(mid, S.hemi);
    var cur = currentWeekTuple();
    var diff = Math.round((start - weekStartMs(cur[0], cur[1])) / dates.WEEK_MS);
    var isFuture = diff > 0;
    var relTxt = dates.relativeWeekLabel(diff);
    var rate = S.rate[key] || 0;
    var note = noteToPlainText(S.notes[key] || '');
    var rangeStr = dates.formatShortDate(start) + ' – ' + dates.formatShortDate(end) + ', ' + num(year);

    var moonPill = '';
    if (S.lunar && lunar) {
      var ws = lunar.weekSummary(start);
      if (ws.event === 'full') {
        moonPill = '<span class="peek-chip"><i class="lun-dot full inline" aria-hidden="true"></i>' + escapeHtml(i18n.fullMoonName() + ' · ' + ws.dayLabel) + '</span>';
      } else if (ws.event === 'new') {
        moonPill = '<span class="peek-chip"><i class="lun-dot new inline" aria-hidden="true"></i>' + escapeHtml(i18n.newMoonName() + ' · ' + ws.dayLabel) + '</span>';
      }
    }

    var noteHtml = note
      ? '<button type="button" data-po="1" class="peek-note-line">' + escapeHtml(note) + '</button>'
      : '';

    var rateHtml = isFuture
      ? ''
      : icons.renderStarsHtml({
          rate: rate,
          dataAttr: 'data-pr',
          ariaLabel: t('quickRatingAria'),
          extraCls: 'peek-stars',
          size: 20
        });

    ui.peekCard.innerHTML =
      '<div class="peek-top">' +
        '<div class="peek-head-meta">' +
          '<span class="peek-rel' + (diff === 0 ? ' now' : '') + '">' + escapeHtml(relTxt) + '</span>' +
          '<b class="peek-dates">' + escapeHtml(rangeStr) + '</b>' +
        '</div>' +
        '<div class="wk-badge sm" style="--s:' + col.solid + '"><span>' + escapeHtml(t('weekWord')) + '</span><strong>' + num(weekNum) + '</strong></div>' +
      '</div>' +
      '<div class="peek-chips">' +
        '<span class="peek-chip">' + icons.seasonSvg(season.key, col.solid, 13) + escapeHtml(season.name) + '</span>' +
        moonPill +
      '</div>' +
      noteHtml +
      rateHtml +
      '<button type="button" data-po="1" class="peek-open-bar">' + escapeHtml(t('openWeek')) + '</button>';
  }

  function openPeek(row) {
    if (!row || !ui.peekCard || !ui.cal) return;
    clearScrubHighlight();
    closePeek();
    var year = +row.dataset.y;
    var weekNum = +row.dataset.w;
    renderPeekContents(year, weekNum);

    row.classList.add('peek');
    ui.list.classList.add('peeking');
    ui.peekCard.setAttribute('aria-hidden', 'false');

    var calRect = ui.cal.getBoundingClientRect();
    var rowRect = row.getBoundingClientRect();
    var cardH = ui.peekCard.offsetHeight || 156;
    var rowTopInCal = rowRect.top - calRect.top;
    var rowBotInCal = rowRect.bottom - calRect.top;
    var minY = 44;
    var maxY = Math.max(minY, calRect.height - cardH - 10);
    var gap = 10;

    var spaceAbove = rowTopInCal - minY;
    var spaceBelow = (calRect.height - 10) - rowBotInCal;
    var topY;
    var placedAbove = false;
    if (spaceAbove >= cardH + gap && (spaceAbove >= spaceBelow || rowTopInCal > calRect.height * 0.45)) {
      topY = rowTopInCal - cardH - gap;
      placedAbove = true;
    } else if (spaceBelow >= cardH + gap) {
      topY = rowBotInCal + gap;
    } else {
      placedAbove = spaceAbove >= spaceBelow;
      topY = placedAbove ? minY : maxY;
    }
    topY = Math.max(minY, Math.min(maxY, topY));

    ui.peekCard.classList.toggle('above', placedAbove);
    ui.peekCard.style.top = Math.round(topY) + 'px';
    ui.peekCard.classList.add('on');
    peekState = { row: row, year: year, weekNum: weekNum, key: year + '-' + weekNum };
    gestures.haptic();
  }

  function cancelHold() {
    if (holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = 0;
    }
    holdOrigin = null;
  }

  function bindGlobalEvents() {
    var sheetCtx = buildSheetContext();

    appEl.addEventListener('click', function (e) {
      if (peekState) {
        if (ui.peekCard && ui.peekCard.contains(e.target)) {
          var pBtn = e.target.closest('button');
          if (!pBtn) return;
          if (pBtn.dataset.pr && !pBtn.disabled) {
            toggleRating(peekState.key, +pBtn.dataset.pr);
            renderPeekContents(peekState.year, peekState.weekNum);
            return;
          }
          if (pBtn.dataset.po) {
            var py = peekState.year, pw = peekState.weekNum;
            closePeek();
            return WC.weekSheet.open(py, pw, sheetCtx);
          }
          return;
        }
        if (Date.now() < suppressRowClickUntil) return;
        closePeek();
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      var btn = e.target.closest('button');
      if (!btn || btn.disabled) return;
      var action = btn.dataset.a;
      if (btn.dataset.t !== undefined) return switchTab(+btn.dataset.t);
      if (btn.dataset.r && btn.closest('#hr')) return toggleRating(currentKey, +btn.dataset.r);
      if (action === 'set') return WC.settingsSheet.open(sheetCtx);
      if (action === 'py') {
        if (viewYear <= dates.MIN_YEAR) return;
        return jumpToYear(viewYear - 1, -1);
      }
      if (action === 'ny') {
        if (viewYear >= dates.MAX_YEAR) return;
        return jumpToYear(viewYear + 1, 1);
      }
      if (action === 'ty') return jumpToToday();
      if (btn.dataset.w) {
        if (Date.now() < suppressRowClickUntil) return;
        WC.weekSheet.open(+btn.dataset.y, +btn.dataset.w, sheetCtx);
      }
    });

    ui.list.addEventListener('pointerdown', function (e) {
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button)) return;
      var row = e.target.closest('.row');
      if (!row) return;
      cancelHold();
      holdOrigin = { x: e.clientX, y: e.clientY, row: row };
      holdTimer = setTimeout(function () {
        holdTimer = 0;
        if (!holdOrigin) return;
        suppressRowClickUntil = Date.now() + 450;
        openPeek(holdOrigin.row);
        holdOrigin = null;
      }, 380);
    });
    ui.list.addEventListener('pointermove', function (e) {
      if (!holdOrigin) return;
      if (Math.abs(e.clientX - holdOrigin.x) > 8 || Math.abs(e.clientY - holdOrigin.y) > 8) {
        cancelHold();
      }
    });
    ui.list.addEventListener('pointerup', cancelHold);
    ui.list.addEventListener('pointercancel', cancelHold);
    ui.list.addEventListener('contextmenu', function (e) {
      if (e.target.closest('.row')) e.preventDefault();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && peekState) closePeek();
    });

    WC.switchTab = switchTab;

    /* Silky-smooth continuous fractional scrubber pan (60fps damped spring, zero row-jump jhatka) */
    var scrubSpanMin = 0;
    var scrubSpanMax = 0;
    var scrubActive = false;

    function runScrubCamera() {
      scrubCamFrame = 0;
      if (scrubTargetTop === null || !ui.list) return;
      var cur = ui.list.scrollTop;
      var diff = scrubTargetTop - cur;
      if (Math.abs(diff) < 0.6) {
        ui.list.scrollTop = scrubTargetTop;
        if (!scrubActive) scrubTargetTop = null;
        return;
      }
      ui.list.scrollTop = cur + diff * 0.38;
      scrubCamFrame = requestAnimationFrame(runScrubCamera);
    }

    gestures.pan(ui.strip, {
      now: true,
      go: function () {
        scrubActive = true;
        stripRect = ui.strip.getBoundingClientRect();
        var count = ui.strip ? ui.strip.children.length : 0;
        var baseIdx = yearStartIdx[stripYear] !== undefined ? yearStartIdx[stripYear] : 0;
        var firstRow = getRowEl(baseIdx);
        var lastRow = getRowEl(baseIdx + Math.max(0, count - 1));
        var maxTop = ui.list ? Math.max(0, ui.list.scrollHeight - ui.list.clientHeight) : 0;
        scrubSpanMin = firstRow ? Math.max(0, Math.min(maxTop, gestures.centerTop(firstRow, ui.list))) : 0;
        scrubSpanMax = lastRow ? Math.max(0, Math.min(maxTop, gestures.centerTop(lastRow, ui.list))) : maxTop;
      },
      mv: function (d, e) {
        if (!ui.strip || !ui.list) return;
        var count = ui.strip.children.length;
        var rect = stripRect || ui.strip.getBoundingClientRect();
        if (!count || rect.width <= 0) return;

        var frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
        var i = Math.min(count - 1, Math.max(0, Math.floor(frac * count)));
        var baseIdx = yearStartIdx[stripYear] !== undefined ? yearStartIdx[stripYear] : 0;
        var gIdx = baseIdx + i;

        /* Continuous fractional scroll target — zero discrete row-step jerks */
        scrubTargetTop = scrubSpanMin + (scrubSpanMax - scrubSpanMin) * frac;
        if (!scrubCamFrame) scrubCamFrame = requestAnimationFrame(runScrubCamera);

        if (i === scrubIndex) return;
        scrubIndex = i;
        clearTimeout(highlightTimer);

        if (highlightedBarIndex >= 0 && highlightedBarIndex !== i) {
          if (ui.strip.children[highlightedBarIndex]) ui.strip.children[highlightedBarIndex].classList.remove('h');
        }
        if (highlightedIndex >= 0 && highlightedIndex !== gIdx) {
          var oldRow = getRowEl(highlightedIndex);
          if (oldRow) oldRow.classList.remove('hl');
        }

        ui.list.classList.add('scrub');
        if (ui.stripTrack) ui.stripTrack.classList.add('scrubbing');
        ui.strip.children[i].classList.add('h');
        highlightedBarIndex = i;
        paintMonthBar(gIdx);
        positionScrubHud(gIdx, rect, i, count);

        var row = getRowEl(gIdx);
        highlightedIndex = gIdx;
        if (row) row.classList.add('hl');
      },
      up: function () {
        scrubActive = false;
        scrubIndex = -1;
        stripRect = null;
        if (highlightedIndex >= 0 && ui.list) {
          var finalRow = getRowEl(highlightedIndex);
          if (finalRow) {
            var maxTop = Math.max(0, ui.list.scrollHeight - ui.list.clientHeight);
            scrubTargetTop = Math.max(0, Math.min(maxTop, gestures.centerTop(finalRow, ui.list)));
            if (!scrubCamFrame) scrubCamFrame = requestAnimationFrame(runScrubCamera);
          }
        }
        if (ui.list) ui.list.classList.remove('scrub');
        if (ui.stripTrack) ui.stripTrack.classList.remove('scrubbing');
        if (ui.scrubTip) ui.scrubTip.classList.remove('on');
        if (highlightedBarIndex >= 0 && ui.strip && ui.strip.children[highlightedBarIndex]) {
          ui.strip.children[highlightedBarIndex].classList.remove('h');
        }
        highlightTimer = setTimeout(clearScrubHighlight, 750);
      }
    });

    /* Zero-jitter GPU pager pan (fixed ui.track reference) */
    gestures.pan(ui.pager, {
      ok: function (e) {
        var vw = window.innerWidth || document.documentElement.clientWidth || 0;
        if (e.pointerType === 'touch' && vw > 0 && (e.clientX < 24 || e.clientX > vw - 24)) return false;
        return !e.target.closest('#st, .rh-wheel--interactive') && !(e.pointerType === 'mouse' && e.target.closest('textarea, [contenteditable="true"], .note-card'));
      },
      dir: function (dx, dy) { return Math.abs(dy) * 1.18 > Math.abs(dx) ? '' : 'x'; },
      go: function () {
        cancelAnimationFrame(pagerFrame);
        if (ui.track) ui.track.classList.add('is-panning');
        pagerBaseX = pagerX;
      },
      mv: function (d) { setPagerX(gestures.rubberband(pagerBaseX + d.dx, pagerWidth), false); },
      up: function (d, cancelled) {
        if (cancelled) return switchTab(activeTab);
        var next = Math.abs(d.vx) > 0.3 ? (d.vx < 0 ? 1 : 0) : (pagerX < -pagerWidth / 2 ? 1 : 0);
        switchTab(next);
      }
    });

    appEl.addEventListener('keydown', function (e) {
      var target = e.target;
      if (target.getAttribute && target.getAttribute('role') === 'tab' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        var nextTab = e.key === 'ArrowRight' ? 1 : 0;
        switchTab(nextTab);
        ui['t' + nextTab].focus();
      }
    });

    window.addEventListener('pagehide', function () {
      if (activeFocusNoteFlush) activeFocusNoteFlush();
      store.saveNow();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (activeFocusNoteFlush) activeFocusNoteFlush();
        store.saveNow();
      } else {
        dayCheck();
      }
    });

    window.addEventListener('storage', function (e) {
      if (e.key !== store.STORAGE_KEY || !e.newValue) return;
      try {
        var diff = store.applyExternalSync(e.newValue);
        if (!diff) return;
        var activeSheet = WC.sheet.getActiveOverlay();
        if (activeSheet) {
          if (diff.structureChanged) {
            pendingSync = diff;
            activeSheet.shut(false, false);
            showToast(t('toastTabSync'));
          } else {
            if (diff.appearanceChanged) {
              colors.clearCache();
              applyTheme();
              applyLocale();
              applyMonthHighlight();
            }
            if (activeSheet.syncFromState) activeSheet.syncFromState();
            pendingSync = diff;
          }
          return;
        }
        applyStateTransition({ structure: diff.structureChanged, appearance: diff.appearanceChanged });
      } catch (err) {}
    });

    window.addEventListener('resize', function () {
      if (resizeFrame) return;
      resizeFrame = requestAnimationFrame(function () {
        resizeFrame = 0;
        cancelAnimationFrame(pagerFrame);
        if (ui.pager) {
          pagerWidth = ui.pager.clientWidth || 1;
          setPagerX(-activeTab * pagerWidth, true);
          cacheRowGeometry();
          todayBtnAt = null;
          updateTodayButton();
          updateScrollMonth();
        }
      });
    });
  }

  function dayCheck() {
    var nextToday = dates.todayUtcMs();
    if (nextToday === todayMs) return;
    var focused = document.activeElement;
    if (document.querySelector('.ov') || (focused && (focused.tagName === 'TEXTAREA' || focused.isContentEditable))) return;
    todayMs = nextToday;
    applyStateTransition({ structure: true, appearance: false });
  }

  function registerOfflineWorker() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    }
  }

  /* ---------- Boot ---------- */
  store.setSaveErrorHandler(function () {
    showToast(t('toastSaveErr'), 4500);
  });
  store.load();
  applyTheme();
  mountShell();
  renderAll(true);
  bindGlobalEvents();
  registerOfflineWorker();
  if (WC.walkthrough) WC.walkthrough.maybeAutoShow({ appEl: appEl });
  setInterval(dayCheck, 6e4);
})(window);
