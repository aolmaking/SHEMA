'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const email = require('../src/core/email');

const root = path.join(__dirname, '..');

// 1. Source uses imapflow + nodemailer and NEVER sets rejectUnauthorized: false
const emailSrc = fs.readFileSync(path.join(root, 'src/core/email.js'), 'utf8');
assert.ok(emailSrc.includes("require('imapflow')"), 'email.js must use imapflow');
assert.ok(emailSrc.includes("require('nodemailer')"), 'email.js must use nodemailer');
assert.ok(!/rejectUnauthorized\s*:\s*false/i.test(emailSrc), 'email.js must never disable TLS verification');

// 2. Strict TLS & proper STARTTLS on port 587
const gmailImap = email.buildImapOptions({ provider: 'gmail', user: 'u@gmail.com', pass: 'p' });
assert.strictEqual(gmailImap.secure, true);
assert.strictEqual(gmailImap.tls.rejectUnauthorized, true);
assert.strictEqual(gmailImap.tls.servername, 'imap.gmail.com');

const outlookSmtp = email.buildSmtpOptions({ provider: 'outlook', user: 'u@outlook.com', pass: 'p' });
assert.strictEqual(outlookSmtp.port, 587);
assert.strictEqual(outlookSmtp.secure, false);
assert.strictEqual(outlookSmtp.requireTLS, true);
assert.strictEqual(outlookSmtp.tls.rejectUnauthorized, true);
assert.strictEqual(outlookSmtp.tls.servername, 'smtp.office365.com');

// 3. CRLF / header control characters stripped
assert.strictEqual(email.stripHeaderCtl('victim@example.com\r\nBcc: evil@example.com'), 'victim@example.com Bcc: evil@example.com');
const crlfImap = email.buildImapOptions({ host: 'imap.example.com\r\nINJECT', user: 'u\r\nLOGIN', pass: 'p' });
assert.ok(!crlfImap.host.includes('\r') && !crlfImap.host.includes('\n'));
assert.ok(!crlfImap.auth.user.includes('\r') && !crlfImap.auth.user.includes('\n'));

// 4. Both email HTML pages load DOMPurify + sandboxed iframe helper and block remote images in CSP
for (const page of ['windows/email.html', 'windows/email-view.html']) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  assert.ok(html.includes('vendor/purify.min.js'), `${page} must load DOMPurify`);
  assert.ok(html.includes('js/email-html-frame.js'), `${page} must load email-html-frame.js`);
  assert.ok(!/img-src[^;]*https:/i.test(html), `${page} CSP must block remote images by default`);
}
const frameSrc = fs.readFileSync(path.join(root, 'windows/js/email-html-frame.js'), 'utf8');
assert.ok(frameSrc.includes("iframe.setAttribute('sandbox', '')"), 'Email iframe must have strict empty sandbox');
assert.ok(frameSrc.includes('DOMPurify.sanitize'), 'Email renderer must sanitize via DOMPurify');
assert.ok(frameSrc.includes("default-src 'none'"), 'Email iframe srcdoc must embed strict CSP');
assert.ok(frameSrc.includes("img-src data:;"), 'Email iframe must block remote images by default');

// 5. EmailEngine preserves (storePath, getSettings) constructor used by main.js
const os = require('os');
const tmpEmailPath = path.join(os.tmpdir(), `shema-email-ctor-${process.pid}-${Date.now()}.json`);
try {
  const e2 = new email.EmailEngine(tmpEmailPath, () => ({ email: { enabled: false, user: 'a@b.c' } }));
  assert.strictEqual(e2.config.user, 'a@b.c', '2-arg constructor must wire getSettings');
  const e1 = new email.EmailEngine(() => ({ email: { enabled: false, user: 'x@y.z' } }));
  assert.strictEqual(e1.config.user, 'x@y.z', '1-arg constructor must wire getSettings');
} finally {
  fs.rmSync(tmpEmailPath, { force: true });
}

console.log('PASS test-p3-7-email-security');
