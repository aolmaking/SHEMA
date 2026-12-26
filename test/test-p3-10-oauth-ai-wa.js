'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { ClassroomEngine } = require('../src/core/classroom');
const { validateGatewayUrl } = require('../src/core/whatsapp');

const root = path.join(__dirname, '..');

// 1. Classroom OAuth includes CSRF state + PKCE S256 & escapes callback error
const cr = new ClassroomEngine({ get: () => ({}), set: () => {} }, () => ({ classroom: { clientId: 'test-client' } }));
const authUrl = new URL(cr.getAuthUrl('test-client'));
assert.ok(authUrl.searchParams.get('state').length >= 32, 'OAuth URL must include random state');
assert.ok(authUrl.searchParams.get('code_challenge').length >= 32, 'OAuth URL must include PKCE code_challenge');
assert.strictEqual(authUrl.searchParams.get('code_challenge_method'), 'S256');
const crSrc = fs.readFileSync(path.join(root, 'src/core/classroom.js'), 'utf8');
assert.ok(crSrc.includes('timingSafeEqual'), 'OAuth callback must verify state in constant time');
assert.ok(crSrc.includes('escapeHtml(error'), 'OAuth callback must HTML-escape reflected error');

// 2. Gemini API key moved to x-goog-api-key header, question delimited & capped
const aiSrc = fs.readFileSync(path.join(root, 'src/core/atlas/atlas-ai.js'), 'utf8');
assert.ok(!aiSrc.includes('?key=${cleanKey}'), 'Gemini key must not be sent in URL query string');
assert.ok(aiSrc.includes("'x-goog-api-key': cleanKey"), 'Gemini key must be sent in x-goog-api-key header');
assert.ok(aiSrc.includes('<user_question>${safeQuestion}</user_question>'), 'userQuestion must be delimited');
assert.ok(aiSrc.includes('.slice(0, 600)'), 'userQuestion must be length-capped');

// 3. WhatsApp gatewayUrl SSRF validation
assert.doesNotThrow(() => validateGatewayUrl('http://127.0.0.1:2785'));
assert.doesNotThrow(() => validateGatewayUrl('http://localhost:2785'));
assert.doesNotThrow(() => validateGatewayUrl('https://wa.example.com'));
assert.throws(() => validateGatewayUrl('http://evil.example.com:2785'), /HTTPS/);
assert.throws(() => validateGatewayUrl('http://169.254.169.254/latest/meta-data'), /محظور/);
assert.throws(() => validateGatewayUrl('file:///etc/passwd'), /غير مسموح/);

console.log('PASS test-p3-10-oauth-ai-wa');
