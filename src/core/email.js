'use strict';
/**
 * Email Engine powered by maintained libraries (imapflow + nodemailer).
 * - Strict TLS certificate verification (rejectUnauthorized: true + SNI servername)
 * - Proper STARTTLS on port 587 (requireTLS: true) and implicit TLS on port 465
 * - Native RFC 5321 dot-stuffing, CRLF injection protection, and MIME encoding
 * - Bounded detail cache (max 50 messages) and sanitized attachment names
 * - Unreferenced background polling timers (.unref())
 */

const EventEmitter = require('events');
const { ImapFlow } = require('imapflow');
const nodemailer = require('nodemailer');
const { Store } = require('./store');
const { sanitizeAttachmentName } = require('./attachment-guard');
const paths = require('./paths');

const MAX_DETAIL_CACHE = 50;

/** Pre-configured settings for common email providers */
const PROVIDERS = {
  gmail: {
    name: 'Gmail',
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
    smtpHost: 'smtp.gmail.com',
    smtpPort: 465,
    smtpSecure: true,
  },
  outlook: {
    name: 'Outlook / Hotmail',
    host: 'outlook.office365.com',
    port: 993,
    secure: true,
    smtpHost: 'smtp.office365.com',
    smtpPort: 587,
    smtpSecure: false,
  },
  yahoo: {
    name: 'Yahoo Mail',
    host: 'imap.mail.yahoo.com',
    port: 993,
    secure: true,
    smtpHost: 'smtp.mail.yahoo.com',
    smtpPort: 465,
    smtpSecure: true,
  },
  icloud: {
    name: 'iCloud',
    host: 'imap.mail.me.com',
    port: 993,
    secure: true,
    smtpHost: 'smtp.mail.me.com',
    smtpPort: 587,
    smtpSecure: false,
  },
  custom: {
    name: 'Custom IMAP',
    host: '',
    port: 993,
    secure: true,
    smtpHost: '',
    smtpPort: 465,
    smtpSecure: true,
  },
};

function stripHeaderCtl(str) {
  return String(str || '').replace(/[\r\n\0]+/g, ' ').trim();
}

function humanizeError(err) {
  const msg = String(err?.message || err || '');
  if (/AUTHENTICATIONFAILED|Invalid credentials|Username and Password not accepted|EAUTH/i.test(msg)) {
    return 'فشل تسجيل الدخول: يرجى التأكد من البريد الإلكتروني واستخدام كلمة مرور التطبيق (App Password).';
  }
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EHOSTUNREACH/i.test(msg)) {
    return 'تعذر الوصول إلى خادم البريد. تحقق من اتصال الإنترنت وإعدادات الخادم.';
  }
  if (/CERT_|UNABLE_TO_VERIFY|SELF_SIGNED|TLS/i.test(msg)) {
    return 'تم رفض شهادة TLS غير الموثوقة للخادم لحماية بياناتك.';
  }
  return msg || 'حدث خطأ غير متوقع أثناء الاتصال بالبريد.';
}

function resolveTransportConfig(config = {}) {
  const prov = PROVIDERS[config.provider] || PROVIDERS.custom;
  const host = stripHeaderCtl(config.host || prov.host || 'imap.gmail.com');
  const port = Number(config.port || prov.port || 993);
  const secure = config.secure !== undefined ? Boolean(config.secure) : prov.secure;
  const smtpHost = stripHeaderCtl(config.smtpHost || prov.smtpHost || host.replace(/^imap\./i, 'smtp.'));
  const smtpPort = Number(config.smtpPort || prov.smtpPort || (port === 993 ? 465 : 587));
  const smtpSecure = config.smtpSecure !== undefined ? Boolean(config.smtpSecure) : (smtpPort === 465);
  return {
    host,
    port,
    secure,
    smtpHost,
    smtpPort,
    smtpSecure,
    user: stripHeaderCtl(config.user || ''),
    pass: String(config.pass || ''),
  };
}

function buildImapOptions(config = {}) {
  const resolved = resolveTransportConfig(config);
  return {
    host: resolved.host,
    port: resolved.port,
    secure: resolved.secure,
    auth: {
      user: resolved.user,
      pass: resolved.pass,
    },
    logger: false,
    tls: {
      rejectUnauthorized: true,
      servername: resolved.host,
    },
  };
}

function buildSmtpOptions(config = {}) {
  const resolved = resolveTransportConfig(config);
  return {
    host: resolved.smtpHost,
    port: resolved.smtpPort,
    secure: resolved.smtpSecure,
    requireTLS: !resolved.smtpSecure,
    auth: {
      user: resolved.user,
      pass: resolved.pass,
    },
    tls: {
      rejectUnauthorized: true,
      servername: resolved.smtpHost,
    },
  };
}

function decodeRfc2047(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = raw.replace(/\r?\n\s*/g, ' ').trim();
  if (!cleaned.includes('=?')) return cleaned;
  return cleaned.replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, (match, charset, encoding, text) => {
    try {
      const enc = encoding.toUpperCase();
      let buf;
      if (enc === 'B') {
        buf = Buffer.from(text, 'base64');
      } else {
        const bytes = [];
        for (let i = 0; i < text.length; i++) {
          if (text[i] === '_') bytes.push(0x20);
          else if (text[i] === '=' && i + 2 < text.length) {
            bytes.push(parseInt(text.slice(i + 1, i + 3), 16));
            i += 2;
          } else bytes.push(text.charCodeAt(i));
        }
        buf = Buffer.from(bytes);
      }
      const label = charset.toLowerCase();
      if (label === 'windows-1256' || label === 'cp1256') {
        return new TextDecoder('windows-1256').decode(buf);
      }
      return buf.toString('utf8');
    } catch {
      return match;
    }
  });
}

function parseAddress(raw) {
  if (!raw) return { name: '', email: '' };
  if (typeof raw === 'object') {
    return { name: String(raw.name || '').trim(), email: String(raw.address || raw.email || '').trim() };
  }
  const s = decodeRfc2047(String(raw));
  const m = s.match(/^(.*?)\s*<([^>]+)>/);
  if (m) return { name: m[1].replace(/^["']|["']$/g, '').trim(), email: m[2].trim() };
  return { name: '', email: s.trim() };
}

function parseMime(raw) {
  // Minimal safe fallback parser for offline/unit callers expecting { html, text, attachments }.
  const str = Buffer.isBuffer(raw) ? raw.toString('utf8') : String(raw || '');
  const idx = str.search(/\r?\n\r?\n/);
  const body = idx >= 0 ? str.slice(idx).replace(/^\r?\n\r?\n/, '') : str;
  const isHtml = /<html|<body|<div|<p[\s>]/i.test(body);
  return { html: isHtml ? body : '', text: isHtml ? '' : body, attachments: [] };
}

class EmailEngine extends EventEmitter {
  constructor(filePathOrGetSettings, maybeGetSettings) {
    super();
    if (typeof filePathOrGetSettings === 'function') {
      this.store = new Store(paths.emails, { items: [], unreadCount: 0 });
      this.getSettings = filePathOrGetSettings;
    } else {
      const storePath = typeof filePathOrGetSettings === 'string' && filePathOrGetSettings
        ? filePathOrGetSettings
        : paths.emails;
      this.store = new Store(storePath, { items: [], unreadCount: 0 });
      this.getSettings = typeof maybeGetSettings === 'function' ? maybeGetSettings : (() => ({}));
    }
    this.pollTimer = null;
    this.idleClient = null;
    this.idleReconnectTimer = null;
    this.running = false;
    this.detailCache = new Map();
    this._checking = false;
    this.lastErrorType = null;
  }

  get config() {
    const s = this.getSettings() || {};
    return s.email || {};
  }

  _cacheDetail(uid, detail) {
    const key = String(uid);
    if (this.detailCache.has(key)) this.detailCache.delete(key);
    this.detailCache.set(key, detail);
    if (this.detailCache.size > MAX_DETAIL_CACHE) {
      const oldest = this.detailCache.keys().next().value;
      this.detailCache.delete(oldest);
    }
  }

  start() {
    this.stop();
    const cfg = this.config;
    if (!cfg.enabled || !cfg.user || !cfg.pass) return;
    this.running = true;
    const intervalMin = Math.max(2, Number(cfg.interval) || 5);
    this.check().catch((err) => this.emit('error', err?.message || String(err)));
    this.pollTimer = setInterval(() => {
      this.check().catch((err) => this.emit('error', err?.message || String(err)));
    }, intervalMin * 60 * 1000);
    if (this.pollTimer.unref) this.pollTimer.unref();
  }

  stop() {
    this.running = false;
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.idleClient) {
      try { this.idleClient.close(); } catch {}
      this.idleClient = null;
    }
  }

  async _withClient(cfg, fn) {
    const client = new ImapFlow(buildImapOptions(cfg));
    try {
      await client.connect();
      return await fn(client);
    } finally {
      try { await client.logout(); } catch {
        try { client.close(); } catch {}
      }
    }
  }

  async testConnection(cfg) {
    try {
      const target = cfg && cfg.user && cfg.pass ? cfg : this.config;
      if (!target.user || !target.pass) {
        return { ok: false, error: 'البريد الإلكتروني وكلمة المرور مطلوبان' };
      }
      await this._withClient(target, async (client) => {
        const lock = await client.getMailboxLock('INBOX');
        lock.release();
      });
      this.lastErrorType = null;
      return { ok: true };
    } catch (err) {
      this.lastErrorType = err?.code || 'ERROR';
      return { ok: false, error: humanizeError(err) };
    }
  }

  async check() {
    if (this._checking) return;
    const cfg = this.config;
    if (!cfg.enabled || !cfg.user || !cfg.pass) return;
    this._checking = true;
    try {
      const maxItems = Math.max(5, Math.min(50, Number(cfg.maxItems) || 20));
      const existing = new Set((this.store.get('items', []) || []).map((m) => String(m.uid)));
      const fetched = await this._withClient(cfg, async (client) => {
        const lock = await client.getMailboxLock('INBOX');
        try {
          const total = client.mailbox?.exists || 0;
          if (total === 0) return [];
          const start = Math.max(1, total - maxItems + 1);
          const list = [];
          for await (const msg of client.fetch(`${start}:${total}`, {
            uid: true,
            flags: true,
            envelope: true,
            bodyStructure: true,
          })) {
            const fromAddr = msg.envelope?.from?.[0] || {};
            const hasAtt = this._bodyStructureHasAttachment(msg.bodyStructure);
            list.push({
              uid: String(msg.uid),
              subject: msg.envelope?.subject || '(بدون موضوع)',
              from: fromAddr.name || fromAddr.address || '',
              fromEmail: fromAddr.address || '',
              date: msg.envelope?.date ? new Date(msg.envelope.date).toISOString() : new Date().toISOString(),
              unread: !(msg.flags && msg.flags.has('\\Seen')),
              hasAttachments: hasAtt,
              snippet: '',
            });
          }
          list.reverse();
          return list;
        } finally {
          lock.release();
        }
      });

      const unreadCount = fetched.filter((m) => m.unread).length;
      this.store.set('items', fetched);
      this.store.set('unreadCount', unreadCount);
      this.store.save();
      this.emit('update', { items: fetched, unreadCount });

      for (const m of fetched) {
        if (m.unread && !existing.has(String(m.uid))) {
          this.emit('new-email', m);
        }
      }
    } catch (err) {
      this.lastErrorType = err?.code || 'ERROR';
      this.emit('error', humanizeError(err));
    } finally {
      this._checking = false;
    }
  }

  _bodyStructureHasAttachment(bs) {
    if (!bs || typeof bs !== 'object') return false;
    if (bs.disposition === 'attachment') return true;
    if (Array.isArray(bs.childNodes)) {
      return bs.childNodes.some((n) => this._bodyStructureHasAttachment(n));
    }
    return false;
  }

  _collectParts(bs, acc = { text: null, html: null, attachments: [] }) {
    if (!bs || typeof bs !== 'object') return acc;
    if (Array.isArray(bs.childNodes) && bs.childNodes.length > 0) {
      for (const child of bs.childNodes) this._collectParts(child, acc);
      return acc;
    }
    const type = String(bs.type || '').toLowerCase();
    const disp = String(bs.disposition || '').toLowerCase();
    const filename = bs.dispositionParameters?.filename || bs.parameters?.name || '';
    if (disp === 'attachment' || filename) {
      acc.attachments.push({
        part: bs.part,
        filename: sanitizeAttachmentName(filename || 'attachment.dat'),
        contentType: type || 'application/octet-stream',
        size: Number(bs.size) || 0,
      });
    } else if (type === 'text/html' && !acc.html) {
      acc.html = bs.part;
    } else if (type === 'text/plain' && !acc.text) {
      acc.text = bs.part;
    }
    return acc;
  }

  async _downloadPartBuffer(client, uid, part) {
    const { content } = await client.download(String(uid), part, { uid: true });
    const chunks = [];
    for await (const chunk of content) chunks.push(chunk);
    return Buffer.concat(chunks);
  }

  async getFullMessage(uid) {
    const key = String(uid);
    if (!/^\d+$/.test(key)) throw new Error('Invalid message UID');
    if (this.detailCache.has(key)) return this.detailCache.get(key);

    const cfg = this.config;
    const item = (this.store.get('items', []) || []).find((m) => String(m.uid) === key) || {};
    const detail = await this._withClient(cfg, async (client) => {
      const lock = await client.getMailboxLock('INBOX');
      try {
        const msg = await client.fetchOne(key, { uid: true, flags: true, envelope: true, bodyStructure: true }, { uid: true });
        if (!msg) throw new Error('Message not found');
        const parts = this._collectParts(msg.bodyStructure);
        const html = parts.html ? (await this._downloadPartBuffer(client, key, parts.html)).toString('utf8') : '';
        const text = parts.text ? (await this._downloadPartBuffer(client, key, parts.text)).toString('utf8') : '';
        const attachments = [];
        for (const a of parts.attachments) {
          if (a.size > 25 * 1024 * 1024) continue;
          const buf = await this._downloadPartBuffer(client, key, a.part);
          attachments.push({
            filename: a.filename,
            contentType: a.contentType,
            size: buf.length,
            base64: buf.toString('base64'),
          });
        }
        const fromAddr = msg.envelope?.from?.[0] || {};
        return {
          uid: key,
          subject: msg.envelope?.subject || item.subject || '',
          from: fromAddr.name || fromAddr.address || item.from || '',
          fromEmail: fromAddr.address || item.fromEmail || '',
          to: (msg.envelope?.to || []).map((t) => t.address).filter(Boolean).join(', '),
          date: msg.envelope?.date ? new Date(msg.envelope.date).toISOString() : (item.date || ''),
          html,
          text,
          attachments,
          unread: !(msg.flags && msg.flags.has('\\Seen')),
        };
      } finally {
        lock.release();
      }
    });

    this._cacheDetail(key, detail);
    return detail;
  }

  async markRead(uid, isRead = true) {
    const key = String(uid);
    if (!/^\d+$/.test(key)) return false;
    const items = this.store.get('items', []);
    const found = items.find((m) => String(m.uid) === key);
    if (found) {
      found.unread = !isRead;
      const unreadCount = items.filter((m) => m.unread).length;
      this.store.set('items', items);
      this.store.set('unreadCount', unreadCount);
      this.store.save();
      this.emit('update', { items, unreadCount });
    }
    const cfg = this.config;
    if (cfg.enabled && cfg.user && cfg.pass) {
      try {
        await this._withClient(cfg, async (client) => {
          const lock = await client.getMailboxLock('INBOX');
          try {
            if (isRead) await client.messageFlagsAdd(key, ['\\Seen'], { uid: true });
            else await client.messageFlagsRemove(key, ['\\Seen'], { uid: true });
          } finally {
            lock.release();
          }
        });
      } catch (err) {
        this.emit('error', err?.message || String(err));
      }
    }
    return true;
  }

  async deleteMessage(uid) {
    const key = String(uid);
    if (!/^\d+$/.test(key)) return false;
    const items = this.store.get('items', []);
    const nextItems = items.filter((m) => String(m.uid) !== key);
    const unreadCount = nextItems.filter((m) => m.unread).length;
    this.store.set('items', nextItems);
    this.store.set('unreadCount', unreadCount);
    this.store.save();
    this.detailCache.delete(key);
    this.emit('update', { items: nextItems, unreadCount });

    const cfg = this.config;
    if (cfg.enabled && cfg.user && cfg.pass) {
      try {
        await this._withClient(cfg, async (client) => {
          const lock = await client.getMailboxLock('INBOX');
          try {
            await client.messageDelete(key, { uid: true });
          } finally {
            lock.release();
          }
        });
      } catch (err) {
        this.emit('error', err?.message || String(err));
      }
    }
    return true;
  }

  async sendMail({ to, cc, bcc, subject, text, html, attachments = [] } = {}) {
    const resolved = resolveTransportConfig(this.config);
    if (!resolved.user || !resolved.pass) {
      throw new Error('بيانات البريد الإلكتروني غير مكتملة');
    }
    const transporter = nodemailer.createTransport(buildSmtpOptions(this.config));
    const safeAttachments = Array.isArray(attachments)
      ? attachments.slice(0, 15).map((a) => ({
          filename: sanitizeAttachmentName(a.filename || 'attachment.dat'),
          content: Buffer.from(String(a.base64 || ''), 'base64'),
          contentType: stripHeaderCtl(a.contentType || 'application/octet-stream'),
        }))
      : [];
    const info = await transporter.sendMail({
      from: resolved.user,
      to: stripHeaderCtl(to),
      ...(cc ? { cc: stripHeaderCtl(cc) } : {}),
      ...(bcc ? { bcc: stripHeaderCtl(bcc) } : {}),
      subject: stripHeaderCtl(subject || ''),
      text: String(text || ''),
      ...(html ? { html: String(html) } : {}),
      attachments: safeAttachments,
    });
    return { ok: true, messageId: info.messageId };
  }

  getItems() {
    return this.store.get('items', []);
  }

  getUnreadCount() {
    return this.store.get('unreadCount', 0);
  }
}

module.exports = {
  EmailEngine,
  PROVIDERS,
  decodeRfc2047,
  parseAddress,
  parseMime,
  buildImapOptions,
  buildSmtpOptions,
  stripHeaderCtl,
  humanizeError,
};
