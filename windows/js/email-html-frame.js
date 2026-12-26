'use strict';

/**
 * Renders untrusted email HTML inside a strictly sandboxed, script-less iframe
 * sanitized with DOMPurify. Remote images are blocked by default.
 */
(function () {
  function sanitizeEmailHtml(rawHtml) {
    const input = String(rawHtml || '');
    if (window.DOMPurify && typeof window.DOMPurify.sanitize === 'function') {
      return window.DOMPurify.sanitize(input, {
        USE_PROFILES: { html: true },
        FORBID_TAGS: ['script', 'style', 'iframe', 'frame', 'frameset', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'base', 'link', 'meta', 'svg', 'math'],
        FORBID_ATTR: ['srcdoc', 'formaction', 'xlink:href'],
      });
    }
    // Fail closed if DOMPurify failed to load: escape as plain text.
    const tmp = document.createElement('div');
    tmp.textContent = input;
    return tmp.innerHTML;
  }

  function renderSandboxedEmailHtml(container, rawHtml, { allowRemoteImages = false } = {}) {
    if (!container) return;
    const clean = sanitizeEmailHtml(rawHtml);
    const imgPolicy = allowRemoteImages ? 'img-src data: https:;' : 'img-src data:;';
    const doc = `<!doctype html>
<html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; ${imgPolicy}">
<style>body{margin:0;padding:8px;font-family:system-ui,-apple-system,sans-serif;font-size:13px;line-height:1.55;color:#111;background:#fff;word-break:break-word;}img{max-width:100%;height:auto;}a{color:#2563eb;}</style>
</head><body>${clean}</body></html>`;

    const iframe = document.createElement('iframe');
    iframe.setAttribute('sandbox', '');
    iframe.setAttribute('referrerpolicy', 'no-referrer');
    iframe.style.width = '100%';
    iframe.style.minHeight = '220px';
    iframe.style.border = '0';
    iframe.style.borderRadius = '8px';
    iframe.style.background = '#fff';
    iframe.srcdoc = doc;

    container.replaceChildren(iframe);
  }

  window.EmailSafeRender = {
    sanitizeEmailHtml,
    renderSandboxedEmailHtml,
  };
})();
