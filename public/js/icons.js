/*
 3-star week rating control (Rough / Okay / Strong as 1–3 star buttons).
*/
(function (root) {
  'use strict';

  var WC = root.WC = root.WC || {};

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }

  function renderStarsHtml(opts) {
    opts = opts || {};
    var idAttr = opts.id ? ' id="' + esc(opts.id) + '"' : '';
    var cls = 'seg wk-rate-seg wk-star-seg';
    if (opts.extraCls) cls += ' ' + opts.extraCls;
    var aria = opts.ariaLabel ? ' aria-label="' + esc(opts.ariaLabel) + '"' : '';
    var sz = opts.size || 22;
    var rate = +opts.rate || 0;
    var r;
    var html = '<div class="' + cls + '" role="group"' + idAttr + aria + ' style="--star-sz:' + sz + 'px">';
    for (r = 1; r <= 3; r++) {
      var btnCls = 'wk-star-btn';
      if (r <= rate) btnCls += ' lit';
      if (r === rate) btnCls += ' exact';
      html +=
        '<button type="button" class="' + btnCls + '" data-r="' + r + '" aria-label="' + r + ' star">' +
          '<svg class="wk-star-ico" width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" aria-hidden="true">' +
            '<path d="M12 2.5l2.9 6.1 6.7.6-5 4.3 1.6 6.6L12 17.2l-6.2 3.9 1.6-6.6-5-4.3 6.7-.6L12 2.5z"/>' +
          '</svg>' +
        '</button>';
    }
    return html + '</div>';
  }

  WC.icons = {
    renderStarsHtml: renderStarsHtml
  };
})(typeof window !== 'undefined' ? window : globalThis);