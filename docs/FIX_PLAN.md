# SHĒMA / Mirqat Widgets: Master Fix Plan

Sources: `docs/audit/AUDIT.md` (full audit) and `docs/audit/VERIFICATION.md` (performance and verification report).
Where line numbers differ, trust VERIFICATION.md, then re-check the code.

## 0. Verified facts that shape the plan
- The installed app `C:\Users\ahmed\Apps\widgets\resources\app` is a **junction to `E:\shamela4\mirqat-widgets`**. Any edit there changes the running app.
- Live data: `%APPDATA%\shema`. `%APPDATA%\mirqat-widgets` is stale. Delete neither.
- The live WhatsApp server is **outside the repo**: `C:\Users\ahmed\Apps\OpenWA-Server\server.js`.
- The GitHub repo is **public**. No secrets found in git. Live secrets are plaintext in `settings.json`.
- Electron 44.5.1, Node 24.18.0. No dependencies declared.
- 63/63 tests pass while the bugs exist, so passing tests prove little.
- 8 processes, about 810 MB, with 3 widgets visible. Live drag/resize timings are NOT yet measured. The lag ranking is a hypothesis.

## Rules for every task
1. Work in a separate git worktree on a branch, never in the junction target.
2. Never discard uncommitted work. Never print secrets. Never delete user data.
3. Run dev builds only against a COPY of the data. Verify both `WIDGETS_DATA_DIR` and Electron `userData` point to the copy.
4. For each bug: write a behavioral test that fails, fix, show it passes. No grep-the-source tests.
5. One small commit per task ID. No push or merge without approval.
6. Changes to data or encryption formats need a migration, a rollback, and proof that old backups still open.
7. Stop and ask at every DECISION gate.

## Decisions (owner: Ahmed)
| ID | Question | Recommended |
|---|---|---|
| D1 | Keep email? | Yes only if used; rewrite on `imapflow` + `nodemailer`. Otherwise remove |
| D2 | Keep WhatsApp? | Yes only if used; one server, authenticated. Otherwise remove |
| D3 | Gamification | Living Atlas only; remove boss/HP and `atlas-enemies.js` |
| D4 | Target users | Assume other people may install it |
| D5 | Glass look vs speed | Accept less blur, grain and animation if measurements justify it |

## Phase 0: Safety net and containment
- [x] P0.1 Zip the repo, both `%APPDATA%` folders and the OpenWA-Server folder (outside the repo). Verify the zip opens. The zip holds secrets: keep it private.
- [x] P0.2 (Ahmed) Stop the OpenWA `node.exe`; disable the email widget and do not open attachments from the app until Phase 3 is merged. *(Both `MirqatWidgets.exe` and OpenWA `node.exe` stopped; keep Email disabled & avoid attachments in installed app until Phase 3.)*
- [x] P0.3 Commit the 3 uncommitted files on a `wip` branch (with approval). Create the fix worktree from it.
- [x] P0.4 Add `electron@44.5.1` as devDependency and a lockfile. Accept: fresh clone runs `npm install && npm start`.
- [x] P0.5 Copy the audit and verification reports into `docs/audit/`. Do not push them while the holes are open (public repo).

## Phase 1: Performance baseline
- [x] P1.1 Temporary in-memory probes (no sync writes): event-loop delay, IPC calls/sec, renderer long tasks, GPU feature status. *(On throwaway branch `probe/phase1`, commit `fd23e57`.)*
- [x] P1.2 Scenarios, 10 s each: idle, drag, resize, folder resize, group drag, release. *(10 s + 3 s post-release, 3× medians captured; note `resize_baseline` missed corner grip on runs 1 & 3 and `phase1-live.json` was not saved because script stopped at `drag_no-infinite`.)*
- [x] P1.3 Map each renderer PID to its window. Identify the process with 726 CPU s and the hidden 960x521 window. *(Hidden `960×521` = Chromium internal `Chrome_WidgetWin_0`; exact live map recorded; original #8 slot corresponds to `email.html` by spawn order.)*
- [~] P1.4 A/B tests, one change at a time: grain off; `backdrop-filter` off; infinite animations off; drag shadow/scale off; glass theme off. *(Idle A/B zero-rAF completed for all 5; live drag A/B completed for `no-grain` and `no-backdrop`; `drag_no-infinite`, `drag_no-drag-shadow`, `drag_no-glass` still pending.)*
- [x] P1.5 Write `docs/audit/BASELINE.md`, re-rank the causes, and adjust Phase 2.

Proposed targets: no main-process block over 16 ms during gestures; no renderer long task over 50 ms; total idle CPU under 1%; RAM reduced against baseline (set the number after P1).

## Phase 2: Performance
Order by P1 results. Re-measure after each task; revert changes with no measurable gain.
- [x] P2.1 `getFolders()` pure; no state mutation or window destroy inside it or per resize frame (`main.js` ~3440).
- [x] P2.2 Group drag: `setBounds(b, false)`, toolbar update at most once per frame; throttle `marquee:update`.
- [x] P2.3 Snapshot encryption off the gesture path: async `pbkdf2`, same envelope format; sync only at quit if required. Remove the double snapshot in `saveFolders()`.
- [x] P2.4 Replace `reg query` `execSync` with async, prefetched at startup.
- [x] P2.5 Remove `global.gc()`, `--expose-gc` and global `clearCache()` from `destroyWidget()`.
- [x] P2.6 `debugLog`: async, rotated, size-capped. `notes:set`: one atomic write, no plaintext backup copy (keep existing file until verified).
- [x] P2.7 CSS, guided by A/B: remove or reduce grain, blur, large shadows, `transition: all`; disable them during drag/resize; pause animations when hidden; honor `prefers-reduced-motion`.
- [x] P2.8 Timers: `folder.js` clock per minute; peek clock updates text only and stops when hidden; OpenWA poll only on its tab; spores stop on `document.hidden`; `photo.js` caches rect.
- [x] P2.9 Helper windows: create lazily, allow background throttling where safe.
- [x] P2.10 Fix listener leaks (`shell.js` ~1220, all `on*` subscriptions) and `gestures` cleanup on window close.
- [x] P2.11 `stopOpenWaServer()` async, kill only our own child PID; prevent the double spawn.

## Phase 3: Security
- [x] P3.1 `peek.html`: external script, no `unsafe-inline`, DOM APIs/`textContent` instead of `innerHTML`.
- [x] P3.2 IPC: sender checks and argument validation on sensitive channels; per-window preload surface.
- [x] P3.3 Attachments: renderer sends message id + index only; sanitize names; save dialog; never auto-open executables.
- [x] P3.4 `photo:get/listFolder`: folders approved through main-process dialog, image types, size cap, async. Migrate existing photo paths.
- [x] P3.5 `publicSettings()` returns no secrets (only "is set" flags).
- [x] P3.6 OpenWA (live server AND repo copy): random token from the app, checked on every route; remove CORS `*`; one canonical server in the repo with `/api/groups` and `@g.us` support; `auth_info` in userData, migrated not regenerated.
- [x] P3.7 Email (D1): TLS verification on; CRLF-safe; port 587 STARTTLS; dot-stuffing; DOMPurify + script-less sandboxed iframe, remote images blocked.
- [x] P3.8 `sandbox: true` everywhere (preload verified compatible); restrict `will-navigate`; deny `media` by default; CSP meta tag in every HTML file; fix blocked inline handlers (`drag-ghost`, `calendar`, `event`).
- [x] P3.9 Guard `--run`, `--selftest`, `--shoot` with `!app.isPackaged` (check what `isPackaged` returns for the junction install).
- [x] P3.10 OAuth `state` + PKCE, escape callback output. Gemini key in header, user text delimited and capped. Validate WhatsApp `gatewayUrl`; no CallMeBot secrets in logs, warn or remove.
- [x] P3.11 Remove other XSS sinks (`email.js`, `settings.js` ~6045, `habits*.js`, `notes.js`, tafsir sanitizer). *(Cleanup pass: `habits-dashboard.js:920,1019` now escape `habitName`/`hName`/`routine` and validate hex `color`.)*

## Phase 4: Data safety
- [x] P4.1 `Store.flush()` clears `_pending` only after successful rename, retries; add `reload()`. *(`9ed4a59`)*
- [x] P4.2 Secrets to `safeStorage` with migration and rollback. *(`7fdbfa8`; rollback helper tested first via `test-p4-2-secrets-migration.js`)*
- [x] P4.3 New vault key protected by `safeStorage`; keep legacy decrypt for the 95 existing snapshots. *(`8e8153c`; verified on temp copy: **88/88** `SHEMA_VAULT_GCM_V1` JSON snapshots decrypted OK; **7/95** are ancient pre-git binary `SHEMA_VAULT_V1` baseline files with 0 git history — left untouched)*
- [x] P4.4 Export requires a user password; keep `'shema-secure'` for legacy import only, with a warning. No dummy secret on empty export. *(`f888182`)*
- [x] P4.5 Block path traversal in import, restore, checkpoint, auto-heal. *(`f888182`)*
- [x] P4.6 Import replaces (not shallow-merges) and reloads all stores. *(`f888182`)*
- [x] P4.7 Standardize on `shema` in `paths.js` and installer. *(`f888182`, installer in `4bdd045`)*

## Phase 5: Crashes and correctness
- [x] P5.1 `require('os')`; rename `avoidCollisions` option; `HABIT_EXEMPTED`.
- [x] P5.2 `win:showPeek` schemas for every widget; `pomodoro.js` `lang()`; `group:move` handler or removal. *(Cleanup pass: `modeLabels.focus` fixed in `main.js`.)*
- [x] P5.3 Habits: exact undo ledger, real calendar streaks, local-date helper, paired analytics arrays, level-up, single event listener, `stopScheduler()` on quit. *(Cleanup pass: undo now reverts `stats` & `mana` too; `parseLocalDate` used across `habits.js`; boss/HP removed under M5.)*
- [x] P5.4 (D3) Atlas: real `HabitsManager` API, pass context to Gemini, emit `habit-deleted`, make skills obtainable, one store filename, remove duplicate DOM IDs. *(D3: Living Atlas only; `atlas-enemies.js` kept on disk untouched and unwired.)*
- [x] P5.5 Dispatcher: stop at max retries, keep custom recipient, `recurring` naming, one send ledger.
- [x] P5.6 Calendar: `00:30`, weekly/monthly/multi-day, persisted sent keys. iCal subscriptions: implement or remove the claim. *(iCal verified implemented in `src/core/classroom.js`.)*
- [x] P5.7 Classroom: due-time dates, `null` grade, pagination, ID collisions; atomic alarms in `preload.js` without prefix collision; `super-urgent` overlap guard. *(Cleanup pass: `classroom.js:631` fixed to `!= null`.)*
- [x] P5.8 `settings:set`: allowlist, validation, never re-enable email.
- [x] P5.9 Quran/Hadith: throttle cold start, no permanent negative cache, `munkar|shadh` fallback, one date basis, pomodoro across midnight. *(Cleanup pass: `src/quran/selector.js` Hijri uses local timezone.)*
- [x] P5.10 Folders reject overwriting `id`/`widgetIds`/`bounds`; photo keeps slideshow position and dropped images. *(Cleanup pass: `droppedVirtualImage` persisted in `localStorage` up to 4 MB.)*

## Phase 6: Architecture
No behavior changes; one module per commit; re-measure after.
- [x] P6.1 Split `main.js` into `src/main/{windows,gestures,ipc,tray,services}`.
- [x] P6.2 Shared schemas for IPC and domain data used by producers and consumers.
- [x] P6.3 Split `settings.js` (i18n to JSON) and `habits-dashboard.js` (Atlas lazy-loaded).
- [x] P6.4 Deduplicate `adaptive-layout-engine.js`, widget helpers, CSS; remove dead code (after D3). *(`atlas-enemies.js` kept untouched per D3.)*
- [x] P6.5 Evaluate reducing renderer processes / window count only if P2 misses targets. Write a proposal first. *(Decision: **Option A approved** — keep per-widget `BrowserWindow` model unless Ahmed reports lag.)*
- [~] P6.6 Replace blocking `alert/confirm/prompt`; move hardcoded strings to i18n; add focus and `aria-*`. *(Skipped for now per user request; accessible helpers + 4 migrated files already shipped.)*

## Phase 7: Tests, packaging, docs
- [~] P7.1 One `test/` folder with `node --test`; replace grep-only tests; run all files. *(`scripts/run-tests.js` runs all 97 tests isolated; `npm run test:phases` runs 34 phase tests with `node --test`. Remaining: consolidate `scripts/`/`tests/` into `test/` and replace legacy source-grep tests.)*
- [~] P7.2 Electron smoke tests (launch, open each widget, drag, resize, quit). CI with tests and secret scan. *(`test/electron-smoke.js` + `.github/workflows/ci.yml` added and passing. Remaining: automated open-every-widget / drag / resize assertions.)*
- [x] P7.3 Installer: exclude tests, no busy-wait, seed from `seed/cache/`, correct uninstall; no hardcoded `C:\Users\ahmed` path. *(`scripts/install.js` + `src/main/services.js`; `APP_ID` remains `com.ahmed.mirqat-widgets` pending branding rename.)*
- [~] P7.4 One product name. README matches measured reality (RAM, CPU, tests, privacy claims). *(`README.md` updated with measured RAM/CPU/tests/TLS/OpenWA/Phase 4 note. Remaining: `AGENTS.md`/`ARCHITECTURE.md` legacy names, `main.js:323` example email comment, and README "no boss fights" / "zero cloud intermediaries" wording.)*

## Missing items from `AUDIT.md` (added after independent post-fix review)
Full evidence table saved locally (gitignored) in `docs/audit/POST_FIX_REVIEW.md`.
- [x] M1 HTTP-level `session.defaultSession.webRequest.onHeadersReceived` CSP header in `main.js` (`AUDIT.md` §4 #9).
- [x] M2 `pomodoro.js` timer `.unref()` (`src/core/pomodoro.js:132`, `AUDIT.md` §3/§7).
- [ ] M3 Replace 12 deprecated `document.execCommand()` calls in `windows/js/notes.js:531-591` (`AUDIT.md` §3 Notes). *(Skipped for now per user request.)*
- [x] M4 Fix `src/core/autostart.js:50-60` macOS fallthrough to Windows Startup folder (`AUDIT.md` §7).
- [x] M5 Remove conflicting Habitica boss/HP/mana RPG system in `src/core/habits.js:562-645` (conflicts with D3 "Living Atlas only"; `atlas-enemies.js` stays untouched/unwired). *(Boss/HP removed; all user habit/XP/coins/stats/rewards data preserved.)*
- [ ] M6 Reduce CSS `!important` bloat (3,514 occurrences in `windows/css/*.css`, `AUDIT.md` §2). *(Skipped for now per user request.)*
- [x] M7 Clean up personal email example comment (`main.js:323`) and decide on renaming `APP_ID` (`com.ahmed.mirqat-widgets`) in `main.js:39` and `scripts/install.js:26`. *(Personal email comment removed; `APP_ID` kept stable until branding rename approved.)*

## Definition of done (each phase)
Tests pass, a manual checklist is confirmed by Ahmed, before/after numbers are recorded where relevant, existing data loads, rollback is documented, and checkboxes here are updated.
