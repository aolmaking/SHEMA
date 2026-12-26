'use strict';

/**
 * Canonical OpenWA Lightweight Local Server (Baileys Engine)
 * Bound strictly to 127.0.0.1:2785 with mandatory constant-time X-API-Key auth,
 * no wildcard CORS, Host header validation (DNS rebinding guard), 64 KB body cap,
 * exact route matching, /api/groups & @g.us support, and configurable auth dir.
 */

const crypto = require('crypto');
const http = require('http');
const path = require('path');
const fs = require('fs');

const MAX_BODY_BYTES = 64 * 1024; // 64 KB

function toJid(chatId) {
  if (!chatId) return '';
  const str = String(chatId).trim();
  if (str.endsWith('@g.us') || str.endsWith('@s.whatsapp.net')) {
    return str;
  }
  if (str.endsWith('@c.us')) {
    return str.replace(/@c\.us$/, '@s.whatsapp.net');
  }
  let cleaned = str.replace(/[^\d+]/g, '');
  if (cleaned.startsWith('+')) cleaned = cleaned.slice(1);
  if (cleaned.startsWith('00')) cleaned = cleaned.slice(2);
  if (/^01[0125]\d{8}$/.test(cleaned)) cleaned = '2' + cleaned;
  return cleaned ? `${cleaned}@s.whatsapp.net` : '';
}

function constantTimeMatch(expected, actual) {
  if (typeof expected !== 'string' || !expected || typeof actual !== 'string' || !actual) return false;
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(actual, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function isAllowedHost(hostHeader, port) {
  if (typeof hostHeader !== 'string' || !hostHeader) return false;
  const h = hostHeader.trim().toLowerCase();
  const allowed = new Set([
    `127.0.0.1:${port}`,
    `localhost:${port}`,
    '127.0.0.1',
    'localhost',
  ]);
  return allowed.has(h);
}

function readJsonBody(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    let total = 0;
    let settled = false;
    const chunks = [];
    req.on('data', (chunk) => {
      if (settled) return;
      total += chunk.length;
      if (total > maxBytes) {
        settled = true;
        chunks.length = 0;
        const err = new Error('Payload too large');
        err.statusCode = 413;
        reject(err);
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        const err = new Error('Invalid JSON');
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on('error', (err) => {
      if (!settled) { settled = true; reject(err); }
    });
  });
}

function sendJson(res, code, obj) {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(obj));
}

function createRequestHandler({ apiKey, port, getState, sendMessage, fetchGroups, resolveInvite }) {
  return async (req, res) => {
    // Never emit Access-Control-Allow-Origin: * — local API is not for browser origins.
    if (!isAllowedHost(req.headers.host, port)) {
      return sendJson(res, 403, { ok: false, error: 'Forbidden host' });
    }
    if (req.headers.origin) {
      return sendJson(res, 403, { ok: false, error: 'Cross-origin requests are disabled' });
    }

    const url = new URL(req.url || '/', `http://127.0.0.1:${port}`);
    const pathname = url.pathname;

    // Require X-API-Key header on every route (optional ?token= only on /scan HTML page).
    const providedHeader = req.headers['x-api-key'];
    const isScanPage = (pathname === '/scan' || pathname === '/qr-code') && req.method === 'GET';
    const providedKey = typeof providedHeader === 'string'
      ? providedHeader
      : (isScanPage ? url.searchParams.get('token') : '');

    if (!constantTimeMatch(apiKey, providedKey)) {
      return sendJson(res, 401, { ok: false, error: 'Unauthorized: invalid or missing X-API-Key' });
    }

    const { status, qr } = getState();
    const connected = status === 'CONNECTED';

    if (req.method === 'GET' && (pathname === '/health' || pathname === '/api/health/ready' || pathname === '/')) {
      return sendJson(res, 200, { ok: true, status, connected });
    }

    if (req.method === 'GET' && /^\/api\/sessions\/[a-zA-Z0-9_-]+\/status$/.test(pathname)) {
      return sendJson(res, 200, { status, connected, needsQr: status === 'SCAN_QR_CODE' });
    }

    if (req.method === 'GET' && /^\/api\/sessions\/[a-zA-Z0-9_-]+\/qr$/.test(pathname)) {
      return sendJson(res, 200, { status, qr, connected });
    }

    if (isScanPage) {
      const safeQr = (typeof qr === 'string' && qr.startsWith('data:image/png;base64,')) ? qr : '';
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy': "default-src 'none'; img-src data:; style-src 'unsafe-inline';",
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      return res.end(`<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>OpenWA QR</title>
<style>body{font-family:system-ui,sans-serif;background:#0f172a;color:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}.card{background:#1e293b;border-radius:16px;padding:24px;text-align:center}img{width:220px;height:220px;background:#fff;padding:10px;border-radius:12px}</style>
</head><body><div class="card"><h2>ربط واتساب</h2>${
  connected
    ? '<p>تم الربط بنجاح.</p>'
    : (safeQr ? `<img src="${safeQr}" alt="QR">` : '<p>جاري توليد رمز QR...</p>')
}</div></body></html>`);
    }

    if (req.method === 'GET' && (pathname === '/api/groups' || /^\/api\/sessions\/[a-zA-Z0-9_-]+\/groups$/.test(pathname))) {
      if (!connected) {
        return sendJson(res, 400, { ok: false, error: 'WhatsApp not connected', connected: false, groups: [] });
      }
      try {
        const list = await fetchGroups();
        return sendJson(res, 200, { ok: true, groups: list, count: list.length });
      } catch (err) {
        return sendJson(res, 500, { ok: false, error: err.message, groups: [] });
      }
    }

    if (req.method === 'POST' && pathname === '/api/group-by-invite') {
      if (!connected) return sendJson(res, 400, { ok: false, error: 'WhatsApp not connected' });
      try {
        const data = await readJsonBody(req);
        let code = String(data.code || data.url || '').trim();
        const match = code.match(/chat\.whatsapp\.com\/([0-9A-Za-z_-]+)/);
        if (match) code = match[1];
        if (!code || !/^[0-9A-Za-z_-]+$/.test(code)) {
          return sendJson(res, 400, { ok: false, error: 'Invalid invite code' });
        }
        const group = await resolveInvite(code);
        return sendJson(res, 200, { ok: true, group });
      } catch (err) {
        return sendJson(res, err.statusCode || 500, { ok: false, error: err.message });
      }
    }

    if (req.method === 'POST' && /^\/api\/sessions\/[a-zA-Z0-9_-]+\/messages\/send-text$/.test(pathname)) {
      try {
        if (!connected) {
          return sendJson(res, 400, { ok: false, error: 'WhatsApp not connected', status });
        }
        const data = await readJsonBody(req);
        const rawChatId = data.chatId || data.phone;
        const text = typeof data.text === 'string' ? data.text : '';
        if (!rawChatId || !text) {
          return sendJson(res, 400, { ok: false, error: 'chatId and text are required' });
        }
        const jid = toJid(rawChatId);
        if (!jid) return sendJson(res, 400, { ok: false, error: 'Invalid chatId' });
        await sendMessage(jid, text);
        return sendJson(res, 200, { ok: true, data: { status: 'SENT', chatId: jid, timestamp: Date.now() } });
      } catch (err) {
        return sendJson(res, err.statusCode || 500, { ok: false, error: err.message });
      }
    }

    return sendJson(res, 404, { ok: false, error: 'Not Found' });
  };
}

function startDaemon() {
  const qrcode = require('qrcode');
  const pino = require('pino');
  const {
    default: makeWASocket,
    DisconnectReason,
    useMultiFileAuthState,
    fetchLatestBaileysVersion,
  } = require('@whiskeysockets/baileys');

  const PORT = parseInt(process.env.PORT || '2785', 10);
  const API_KEY = process.env.OPENWA_API_KEY || '';
  if (!API_KEY || API_KEY.length < 16) {
    console.error('[OpenWA] Refusing to start without OPENWA_API_KEY (>= 16 chars).');
    process.exit(1);
  }
  const AUTH_DIR = process.env.OPENWA_AUTH_DIR
    ? path.resolve(process.env.OPENWA_AUTH_DIR)
    : path.join(__dirname, 'auth_info');

  if (!fs.existsSync(AUTH_DIR)) fs.mkdirSync(AUTH_DIR, { recursive: true });

  let sock = null;
  let currentStatus = 'INITIALIZING';
  let currentQr = null;
  let reconnectAttempts = 0;

  async function startWhatsApp() {
    try {
      currentStatus = 'INITIALIZING';
      const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
      const { version } = await fetchLatestBaileysVersion();
      sock = makeWASocket({
        version,
        auth: state,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false,
        browser: ['SHEMA', 'Desktop', '1.0.0'],
        syncFullHistory: false,
      });
      sock.ev.on('creds.update', saveCreds);
      sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;
        if (qr) {
          try {
            currentQr = await qrcode.toDataURL(qr);
            currentStatus = 'SCAN_QR_CODE';
          } catch (err) {
            console.error('[OpenWA] Failed generating QR:', err.message);
          }
        }
        if (connection === 'close') {
          const statusCode = lastDisconnect?.error?.output?.statusCode;
          const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
          currentStatus = 'DISCONNECTED';
          currentQr = null;
          if (shouldReconnect) {
            reconnectAttempts++;
            const t = setTimeout(startWhatsApp, Math.min(reconnectAttempts * 3000, 15000));
            if (t.unref) t.unref();
          } else {
            try { fs.rmSync(AUTH_DIR, { recursive: true, force: true }); } catch {}
            const t = setTimeout(startWhatsApp, 3000);
            if (t.unref) t.unref();
          }
        } else if (connection === 'open') {
          currentStatus = 'CONNECTED';
          currentQr = null;
          reconnectAttempts = 0;
        }
      });
    } catch (err) {
      console.error('[OpenWA] Init error:', err.message);
      currentStatus = 'DISCONNECTED';
      const t = setTimeout(startWhatsApp, 5000);
      if (t.unref) t.unref();
    }
  }

  const handler = createRequestHandler({
    apiKey: API_KEY,
    port: PORT,
    getState: () => ({ status: currentStatus, qr: currentQr }),
    sendMessage: (jid, text) => sock.sendMessage(jid, { text }),
    fetchGroups: async () => {
      const groupsObj = await sock.groupFetchAllParticipating();
      const list = Object.values(groupsObj).map((g) => ({
        id: g.id,
        name: g.subject || '(بدون اسم)',
        participantsCount: (g.participants || []).length,
        creation: g.creation,
        desc: g.desc ? g.desc.toString() : '',
      }));
      list.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
      return list;
    },
    resolveInvite: async (code) => {
      const info = await sock.groupGetInviteInfo(code);
      return { id: `${info.id}@g.us`, name: info.subject, participantsCount: info.size };
    },
  });

  const server = http.createServer(handler);
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`[OpenWA] Authenticated server listening on http://127.0.0.1:${PORT}`);
    startWhatsApp();
  });

  process.on('SIGTERM', () => {
    try { server.close(); } catch {}
    process.exit(0);
  });
}

if (require.main === module) {
  startDaemon();
}

module.exports = {
  MAX_BODY_BYTES,
  toJid,
  constantTimeMatch,
  isAllowedHost,
  createRequestHandler,
};
