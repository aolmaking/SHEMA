'use strict';
/**
 * Unified isolated test runner for SHĒMA.
 * Runs the legacy suite + all Phase 2/3/5/6/7 tests against a fresh temp
 * WIDGETS_DATA_DIR and WIDGETS_STARTUP_DIR so real user data is never touched.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');

const LEGACY_TESTS = [
  'scripts/test_security_and_verification.js',
  'scripts/test_user_modifications.js',
  'scripts/test_user_enhancements.js',
  'scripts/test_level2_integration.js',
  'scripts/test_classroom_unit.js',
  'scripts/test_hidden_courses_and_notifications.js',
  'scripts/test_settings_window.js',
  'scripts/test_quran_integrity.js',
  'scripts/test_checkbox_alignment.js',
  'scripts/test_email_error_and_per_widget_styles.js',
  'scripts/test_todo_move_done_to_bottom.js',
  'scripts/test_calendar_events_and_whatsapp.js',
  'scripts/test_reliable_dispatcher.js',
  'scripts/test_calendar_supercharged.js',
  'scripts/test_habits_system.js',
  'test/test-habits-user-control-and-fixes.js',
  'test/test-folder-dissolution.js',
  'test/test-folder-widget.js',
  'tests/test-habits-advanced-sync-kpi.js',
  'scripts/test_12_pillars_comprehensive.js',
  'scripts/test_themes_integration.js',
  'scripts/test_dashboard_ui.js',
  'scripts/test_radical_themes_and_resizing.js',
  'scripts/test_habits_runtime.js',
  'scripts/test_calendar_bento_and_views.js',
  'scripts/test_deep_audit_cross_widget_sync.js',
  'scripts/test_extreme_deep_forensics.js',
  'scripts/test_smart_miniaturization_and_downscaling.js',
  'scripts/test_peek_theme_and_ui.js',
  'scripts/test_appearance_scope_and_settings_theme.js',
  'scripts/test_power_and_battery_saver.js',
  'scripts/test_scoped_appearance_all_widgets.js',
  'tests/test-habits-month-nav.js',
  'tests/test_habits_dashboard_header_and_radius.js',
  'scripts/test_smart_folder_min_max_system.js',
  'scripts/test_folder_no_shift_on_widget_activate.js',
  'scripts/test_drag_out_icon_to_desktop.js',
  'scripts/test_clock_evolved_widget.js',
  'scripts/test_widget_opening_collision_and_sensitivity.js',
  'scripts/test_quran_long_ayah_fit.js',
  'scripts/test_classic_removal_and_migration.js',
  'scripts/test_widget_complete_shutdown.js',
  'scripts/test_pomodoro_max_transparency.js',
  'scripts/test_widget_complete_closure_and_folder_purge.js',
  'scripts/test_mini_widget_snug_fit_and_grid_alignment.js',
  'test/test-habits-settings-and-dashboard-sync.js',
  'test/test-external-links-browser-routing.js',
  'scripts/test_widget_enable_switches.js',
  'test/test_whatsapp_routing_and_habit_reminders.js',
  'test/test-atlas-phase1.js',
  'test/test-atlas-phase1-ai-and-settings.js',
  'test/test-atlas-phase2.js',
  'test/test-atlas-phase2-skills.js',
  'test/test-atlas-phase2-evolution.js',
  'test/test-atlas-phase2-enhancements.js',
  'test/test-atlas-phase3-trials.js',
  'test/test-atlas-phase3-evolution.js',
  'test/test-atlas-phase4-ui.js',
  'test/test-atlas-deep-forensics.js',
  'test/test-security-backup-and-penetration.js',
  'test/test-habits-dashboard-integration.js',
  'test/test-habits-types-and-quantities.js',
  'test/test_habits_quick_journal.js',
];

function discoverPhaseTests() {
  const testDir = path.join(ROOT, 'test');
  return fs.readdirSync(testDir)
    .filter((f) => /^test-p\d+-.*\.js$/.test(f))
    .sort()
    .map((f) => `test/${f}`);
}

const allTests = [...LEGACY_TESTS, ...discoverPhaseTests()];
const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'shema-tests-'));
const env = {
  ...process.env,
  WIDGETS_DATA_DIR: path.join(tmpBase, 'data'),
  WIDGETS_STARTUP_DIR: path.join(tmpBase, 'startup'),
};
fs.mkdirSync(env.WIDGETS_DATA_DIR, { recursive: true });
fs.mkdirSync(env.WIDGETS_STARTUP_DIR, { recursive: true });

let pass = 0;
let fail = 0;
const started = Date.now();

try {
  for (const rel of allTests) {
    const res = spawnSync(process.execPath, [path.join(ROOT, rel)], {
      cwd: ROOT,
      env,
      encoding: 'utf8',
      timeout: 30000,
    });
    if (res.status === 0) {
      pass++;
    } else {
      fail++;
      console.error(`FAIL [${res.status}]: ${rel}`);
      if (res.stderr) console.error(res.stderr.trim().split('\n').slice(-10).join('\n'));
      else if (res.stdout) console.error(res.stdout.trim().split('\n').slice(-10).join('\n'));
    }
  }
} finally {
  fs.rmSync(tmpBase, { recursive: true, force: true });
}

const elapsed = ((Date.now() - started) / 1000).toFixed(1);
console.log(`SUITE_SUMMARY: TOTAL=${pass + fail} PASS=${pass} FAIL=${fail} ELAPSED=${elapsed}s`);
process.exit(fail > 0 ? 1 : 0);
