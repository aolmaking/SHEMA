'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Store } = require('../src/core/store');
const { ReliableDispatcher, MAX_RETRIES } = require('../src/core/reliable-dispatch');

const tmpFile = path.join(os.tmpdir(), `shema-p5-5-${process.pid}-${Date.now()}.json`);
const store = new Store(tmpFile, { dispatched: {}, planned: {}, retryQueue: [] });

(async () => {
  try {
    const sentRecipients = [];
    const dispatcher = new ReliableDispatcher(store, () => ({
      language: 'en',
      whatsapp: {
        enabled: true,
        provider: 'openwa',
        phone: '1111111111',
        routes: {
          superUrgent: { useCustom: true, recipient: '9999999999' },
          calendarEvents: { useCustom: true, recipient: '8888888888' },
        },
      },
    }));

    // Stub executeSendWhatsApp to record recipient and simulate failures
    let shouldFail = true;
    dispatcher.executeSendWhatsApp = async (_msg, _waCfg, overrideRecipient) => {
      sentRecipients.push(overrideRecipient);
      if (shouldFail) return { ok: false, error: 'offline' };
      return { ok: true, recipients: [overrideRecipient || '1111111111'] };
    };

    // 1. Custom recipient must be preserved on retryQueue entries for BOTH todo_urgent and calendar_event
    const now = new Date(2026, 11, 26, 10, 0, 0).getTime();
    const task = {
      id: 't1',
      text: 'Urgent Assignment',
      done: false,
      due: new Date(now + 30 * 60 * 1000).toISOString(),
    };
    const ev = {
      id: 'e1',
      title: 'Monthly Bill',
      date: '2026-01-31',
      time: '10:00',
      recurring: 'monthly',
      whatsapp: { enabled: true, timings: ['at_event'] },
    };

    await dispatcher.catchup({ todos: [task], calendarEvents: [ev], now });
    const todoRetry = dispatcher.retryQueue.find((q) => q.itemData?.type === 'todo_urgent');
    assert.ok(todoRetry, 'Expected todo_urgent retry entry');
    assert.strictEqual(todoRetry.itemData.recipient, '9999999999',
      `todo_urgent retry must preserve custom recipient 9999999999, got ${todoRetry.itemData.recipient}`);

    // 2. recurring === 'monthly' / 'yearly' uses `recurring` (not only `recurrence`)
    const yrEv = {
      id: 'e2',
      title: 'Birthday',
      date: '2024-12-26',
      time: '09:30',
      recurring: 'yearly',
      whatsapp: { enabled: true, timings: ['at_event'] },
    };
    const beforeLen = sentRecipients.length;
    await dispatcher.catchup({ todos: [], calendarEvents: [yrEv], now });
    assert.ok(sentRecipients.length > beforeLen, 'catchup must fire yearly event using ev.recurring');
    const calRetry = dispatcher.retryQueue.find((q) => q.itemData?.event?.id === 'e2');
    assert.ok(calRetry, 'Expected calendar_event retry entry for e2');
    assert.strictEqual(calRetry.itemData.recipient, '8888888888',
      `calendar_event retry must preserve route custom recipient 8888888888, got ${calRetry.itemData.recipient}`);

    // 3. Stop at MAX_RETRIES: once FAILED_MAX_RETRIES, catchup must NOT re-send it again
    const maxKey = `todo_${task.id}_${new Date(task.due).getTime()}_1h_critical`;
    store.data.dispatched[maxKey] = { alertKey: maxKey, status: 'FAILED_MAX_RETRIES', attempts: MAX_RETRIES };
    store.data.retryQueue = store.data.retryQueue.filter((q) => q.alertKey !== maxKey);
    shouldFail = false;
    const beforeMax = sentRecipients.length;
    await dispatcher.catchup({ todos: [task], calendarEvents: [], now });
    assert.strictEqual(sentRecipients.length, beforeMax,
      'catchup must stop re-sending an alert that already reached FAILED_MAX_RETRIES');

    // 4. planCalendarEventAlerts applies event.time hours/minutes to triggerTs
    dispatcher.planCalendarEventAlerts(yrEv);
    const planKey = Object.keys(dispatcher.planned).find((k) => k.startsWith('cal_e2_'));
    assert.ok(planKey, 'Expected planned entry for e2');
    const triggerDate = new Date(dispatcher.planned[planKey].triggerTs);
    assert.strictEqual(triggerDate.getHours(), 9, `Expected hour 9, got ${triggerDate.getHours()}`);
    assert.strictEqual(triggerDate.getMinutes(), 30, `Expected minute 30, got ${triggerDate.getMinutes()}`);

    console.log('PASS test-p5-5-dispatcher');
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
