'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const mainSrc = fs.readFileSync(path.join(root, 'main.js'), 'utf8');

// 1. Zero sandbox: false in main.js; all 7 BrowserWindows use sandbox: true
assert.ok(!/sandbox\s*:\s*false/.test(mainSrc), 'main.js must not contain sandbox: false');
const sandboxTrueCount = (mainSrc.match(/sandbox\s*:\s*true/g) || []).length;
assert.ok(sandboxTrueCount >= 7, `Expected >= 7 sandbox: true entries, got ${sandboxTrueCount}`);

// 2. Zero unrestricted file:// navigation bypasses
assert.ok(!mainSrc.includes("if (url.startsWith('file://')) return;"), 'will-navigate must restrict to windows/ directory');
assert.ok(mainSrc.includes('isAllowedInternalUrl(url)'), 'will-navigate must use isAllowedInternalUrl');

// 3. media permission must NOT be unconditionally granted
assert.ok(!/if\s*\(\s*permission\s*===\s*['"]media['"]\s*\)\s*\{\s*callback\(true\)/.test(mainSrc), 'media permission must not be granted unconditionally');

// 4. Every HTML file in windows/ has strict CSP (no unsafe-inline in script-src), no inline script body, no inline on*= handlers
const winDir = path.join(root, 'windows');
const htmlFiles = fs.readdirSync(winDir).filter((f) => f.endsWith('.html'));
assert.ok(htmlFiles.length >= 20, `Expected >= 20 HTML files, got ${htmlFiles.length}`);
for (const file of htmlFiles) {
  const html = fs.readFileSync(path.join(winDir, file), 'utf8');
  const cspMatch = html.match(/http-equiv=["']Content-Security-Policy["'][^>]*content="([^"]+)"/i)
    || html.match(/http-equiv=["']Content-Security-Policy["'][^>]*content='([^']+)'/i);
  assert.ok(cspMatch, `${file} is missing Content-Security-Policy meta tag`);
  const csp = cspMatch[1];
  const scriptSrc = csp.match(/script-src\s+([^;]+)/i);
  assert.ok(scriptSrc, `${file} CSP must specify script-src`);
  assert.ok(!/unsafe-inline|unsafe-eval/i.test(scriptSrc[1]), `${file} script-src must not allow unsafe-inline/unsafe-eval: ${scriptSrc[1]}`);
  assert.ok(!/<script(?:\s+[^>]*)?>\s*[^<\s]/.test(html), `${file} must not contain inline <script> body`);
  assert.ok(!/\son(?:click|submit|load|error|change|input|keydown|keyup)\s*=/i.test(html), `${file} must not contain inline on*= handler`);
}

console.log(`PASS test-p3-8-electron-hardening (htmlFiles=${htmlFiles.length}, sandboxTrue=${sandboxTrueCount})`);
