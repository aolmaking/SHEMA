'use strict';

const assert = require('assert');
const http = require('http');
const { toJid, createRequestHandler } = require('../src/core/openwa-server');

function req(port, method, pathName, headers = {}, body = null) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: pathName, headers }, (res) => {
      let b = '';
      res.on('data', (c) => { b += c; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: b }));
    });
    r.on('error', reject);
    if (body) r.write(body);
    r.end();
  });
}

(async () => {
  const apiKey = 'test_openwa_secret_token_1234567890';
  const sent = [];
  const server = http.createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  server.on('request', createRequestHandler({
    apiKey,
    port,
    getState: () => ({ status: 'CONNECTED', qr: null }),
    sendMessage: async (jid, text) => { sent.push({ jid, text }); },
    fetchGroups: async () => [{ id: '120363012345678901@g.us', name: 'Test Group', participantsCount: 3 }],
    resolveInvite: async (code) => ({ id: `${code}@g.us`, name: 'Invited', participantsCount: 2 }),
  }));

  try {
    // 1. Missing or wrong X-API-Key rejected with 401
    assert.strictEqual((await req(port, 'GET', '/api/sessions/default/status')).status, 401);
    assert.strictEqual((await req(port, 'GET', '/api/sessions/default/status', { 'X-API-Key': 'wrong' })).status, 401);
    assert.strictEqual((await req(port, 'GET', '/api/sessions/default/qr')).status, 401);
    assert.strictEqual((await req(port, 'GET', '/api/groups')).status, 401);

    // 2. Wildcard CORS removed & cross-origin browser requests rejected (403)
    const okStatus = await req(port, 'GET', '/api/sessions/default/status', { 'X-API-Key': apiKey });
    assert.strictEqual(okStatus.status, 200);
    assert.strictEqual(okStatus.headers['access-control-allow-origin'], undefined, 'Must not send CORS * header');
    assert.strictEqual(
      (await req(port, 'GET', '/api/sessions/default/status', { 'X-API-Key': apiKey, Origin: 'https://evil.example' })).status,
      403
    );

    // 3. DNS rebinding Host rejected (403)
    assert.strictEqual(
      (await req(port, 'GET', '/api/sessions/default/status', { 'X-API-Key': apiKey, Host: 'evil.example' })).status,
      403
    );

    // 4. Groups route works & @g.us group JIDs preserved
    assert.strictEqual(toJid('120363012345678901@g.us'), '120363012345678901@g.us');
    const groupsRes = await req(port, 'GET', '/api/groups', { 'X-API-Key': apiKey });
    assert.strictEqual(groupsRes.status, 200);
    assert.strictEqual(JSON.parse(groupsRes.body).groups[0].id, '120363012345678901@g.us');

    // 5. Authenticated send works & preserves @g.us
    const sendRes = await req(
      port,
      'POST',
      '/api/sessions/default/messages/send-text',
      { 'X-API-Key': apiKey, 'Content-Type': 'application/json' },
      JSON.stringify({ chatId: '120363012345678901@g.us', text: 'harmless-test' })
    );
    assert.strictEqual(sendRes.status, 200);
    assert.deepStrictEqual(sent, [{ jid: '120363012345678901@g.us', text: 'harmless-test' }]);

    // 6. Oversized body rejected (413)
    const bigRes = await req(
      port,
      'POST',
      '/api/sessions/default/messages/send-text',
      { 'X-API-Key': apiKey, 'Content-Type': 'application/json' },
      JSON.stringify({ chatId: '120363012345678901@g.us', text: 'x'.repeat(70000) })
    );
    assert.strictEqual(bigRes.status, 413);

    console.log('PASS test-p3-6-openwa-auth');
  } finally {
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
