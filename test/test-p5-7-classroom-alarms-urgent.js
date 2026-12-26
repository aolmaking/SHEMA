'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Store } = require('../src/core/store');
const { ClassroomEngine, parseClassroomDeadline } = require('../src/core/classroom');
const { SuperUrgentMonitor } = require('../src/core/super-urgent');

(async () => {
  const root = path.join(__dirname, '..');
  const engine = new ClassroomEngine(() => ({}), () => {});

  // 1. null assignedGrade / draftGrade must NOT count as submitted
  const unsubmittedWithNull = {
    id: 'cr_1',
    text: 'Essay',
    classroom: {
      courseId: 'c1',
      courseWorkId: 'w1',
      state: 'CREATED',
      assignedGrade: null,
      draftGrade: null,
    },
  };
  const check = engine.canMarkDone(unsubmittedWithNull);
  assert.strictEqual(check.allowed, false, 'Submission with state CREATED and assignedGrade: null must NOT be allowed done');

  // 2. parseClassroomDeadline handles dueTime.hours === 0 / minutes === 0
  const tsMidnight = parseClassroomDeadline({ year: 2026, month: 12, day: 26 }, { hours: 0, minutes: 0 });
  assert.strictEqual(tsMidnight, Date.UTC(2026, 11, 26, 0, 0, 0), 'dueTime 00:00 must be UTC midnight, not 23:59');

  // 3. classroom.js handles nextPageToken pagination and avoids iCal title-prefix ID collisions
  const crSrc = fs.readFileSync(path.join(root, 'src/core/classroom.js'), 'utf8');
  assert.ok(crSrc.includes('nextPageToken'), 'classroom.js must paginate via nextPageToken');
  assert.ok(crSrc.includes('s.assignedGrade != null || s.draftGrade != null'), 'classroom.js getSubmission must ignore null grades');
  assert.ok(!crSrc.includes('const taskId = `ical_${a.title.slice(0, 30)'), 'classroom.js must not build colliding iCal IDs from title prefix');

  // 4. preload.js delegates clock alarms atomically to main.js without prefix collision
  const preloadSrc = fs.readFileSync(path.join(root, 'preload.js'), 'utf8');
  const mainSrc = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
  assert.ok(preloadSrc.includes("ipcRenderer.invoke('clock:setAlarmForTask'"), 'preload.js must use atomic clock:setAlarmForTask');
  assert.ok(preloadSrc.includes("ipcRenderer.invoke('clock:removeAlarmForTask'"), 'preload.js must use atomic clock:removeAlarmForTask');
  assert.ok(mainSrc.includes("ipcMain.handle('clock:removeAlarmForTask'"), 'main.js must handle clock:removeAlarmForTask');
  // Verify exact boundary check so removing task "1" does NOT delete task "12"
  assert.ok(mainSrc.includes('alarm_task_${taskId}_'), 'removeAlarmForTask must require underscore boundary before suffix');

  // 5. SuperUrgentMonitor overlap guard prevents concurrent evaluate() re-entry
  const tmpTodo = path.join(os.tmpdir(), `shema-p5-7-su-${process.pid}-${Date.now()}.json`);
  try {
    const tStore = new Store(tmpTodo, {
      items: [{ id: 'u1', text: 'Due soon', done: false, due: new Date(Date.now() + 600000).toISOString() }],
    });
    let activeCalls = 0;
    let maxConcurrent = 0;
    const fakeWa = {
      notifySuperUrgent: async () => {
        activeCalls++;
        if (activeCalls > maxConcurrent) maxConcurrent = activeCalls;
        await new Promise((r) => setTimeout(r, 40));
        activeCalls--;
        return { ok: true };
      },
    };
    const mon = new SuperUrgentMonitor(tStore, () => ({
      superUrgent: { enabled: true, desktopIntervalMinutes: 1, whatsappIntervalMinutes: 1 },
      whatsapp: { enabled: true },
    }), fakeWa);
    await Promise.all([mon.evaluate(), mon.evaluate(), mon.evaluate()]);
    assert.strictEqual(maxConcurrent, 1, `SuperUrgentMonitor.evaluate must not overlap (maxConcurrent=${maxConcurrent})`);
  } finally {
    fs.rmSync(tmpTodo, { force: true });
  }

  console.log('PASS test-p5-7-classroom-alarms-urgent');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
