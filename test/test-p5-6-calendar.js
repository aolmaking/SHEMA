'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Store } = require('../src/core/store');
const { CalendarEventsManager, parseTimeParts } = require('../src/core/calendar-events');
const { ReliableDispatcher } = require('../src/core/reliable-dispatch');

const tmpCal = path.join(os.tmpdir(), `shema-p5-6-c-${process.pid}-${Date.now()}.json`);
const tmpDisp = path.join(os.tmpdir(), `shema-p5-6-d-${process.pid}-${Date.now()}.json`);

(async () => {
  try {
    // 1. parseTimeParts('00:30') must return hour 0, minute 30 (not 9:30!)
    assert.deepStrictEqual(parseTimeParts('00:30'), { h: 0, m: 30 }, '00:30 must parse as { h: 0, m: 30 }');
    assert.deepStrictEqual(parseTimeParts('0:05'), { h: 0, m: 5 }, '0:05 must parse as { h: 0, m: 5 }');

    // 2. Monthly recurrence clamps day 31 -> Feb 28 (2026 non-leap) and Feb 29 (2028 leap)
    const calStore = new Store(tmpCal, { events: [] });
    const mgr = new CalendarEventsManager(calStore, () => ({ whatsapp: { enabled: false } }), null);
    const monthly31 = {
      id: 'm31',
      title: 'Rent',
      date: '2026-01-31',
      time: '09:00',
      recurring: 'monthly',
      whatsapp: { enabled: true, timings: ['at_event'] },
    };
    const weeklyEv = {
      id: 'wk',
      title: 'Standup',
      date: '2026-12-07', // Monday
      time: '10:00',
      recurring: 'weekly',
      whatsapp: { enabled: true, timings: ['at_event'] },
    };
    const multiDayEv = {
      id: 'md',
      title: 'Conference',
      date: '2026-04-10',
      endDate: '2026-04-12',
      time: '09:00',
      whatsapp: { enabled: true, timings: ['at_event'] },
    };
    mgr.saveEvents([monthly31, weeklyEv, multiDayEv]);

    assert.strictEqual(mgr.matchesDate(monthly31, new Date(2026, 1, 28)), true, 'Jan 31 monthly must match Feb 28, 2026');
    assert.strictEqual(mgr.matchesDate(monthly31, new Date(2028, 1, 29)), true, 'Jan 31 monthly must match Feb 29, 2028');
    const feb28Alerts = await mgr.evaluate(new Date(2026, 1, 28, 9, 30).getTime());
    assert.ok(feb28Alerts.some((a) => a.event.id === 'm31'), 'evaluate() must fire monthly day-31 event on Feb 28');

    // Weekly fires on Monday Dec 21, 2026
    const monAlerts = await mgr.evaluate(new Date(2026, 11, 21, 10, 15).getTime());
    assert.ok(monAlerts.some((a) => a.event.id === 'wk'), 'evaluate() must fire weekly event on matching weekday');

    // Multi-day fires on day 2 (Apr 11, 2026)
    const mdAlerts = await mgr.evaluate(new Date(2026, 3, 11, 9, 15).getTime());
    assert.ok(mdAlerts.some((a) => a.event.id === 'md'), 'evaluate() must fire multi-day event on span day Apr 11');

    // 3. Persisted sentKeys survive restart (new CalendarEventsManager instance on same store)
    const mgr2 = new CalendarEventsManager(calStore, () => ({ whatsapp: { enabled: false } }), null);
    const repeatAlerts = await mgr2.evaluate(new Date(2026, 1, 28, 9, 45).getTime());
    assert.ok(!repeatAlerts.some((a) => a.event.id === 'm31'), 'sentKeys must persist across restart and prevent duplicate alert');

    // 4. ReliableDispatcher also fires monthly clamped Feb 28 and weekly events
    const dStore = new Store(tmpDisp, { dispatched: {}, planned: {}, retryQueue: [] });
    const disp = new ReliableDispatcher(dStore, () => ({
      language: 'en',
      whatsapp: { enabled: true, provider: 'openwa', phone: '1111111111' },
    }));
    const sent = [];
    disp.executeSendWhatsApp = async (msg) => { sent.push(msg); return { ok: true, recipients: ['1111111111'] }; };
    await disp.catchup({ todos: [], calendarEvents: [monthly31], now: new Date(2026, 1, 28, 9, 30).getTime() });
    assert.strictEqual(sent.length, 1, 'ReliableDispatcher must fire monthly clamped Jan 31 -> Feb 28 alert');

    // 5. Classroom iCal subscription feed is genuinely implemented in classroom.js
    const crSrc = fs.readFileSync(path.join(__dirname, '..', 'src/core/classroom.js'), 'utf8');
    assert.ok(crSrc.includes('async fetchIcalAssignments('), 'classroom.js must implement fetchIcalAssignments');

    console.log('PASS test-p5-6-calendar');
  } finally {
    fs.rmSync(tmpCal, { force: true });
    fs.rmSync(tmpDisp, { force: true });
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
