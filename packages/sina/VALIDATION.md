# Sina integration qualification — 2026-11-25

Candidate: **0.1.2**. Desktop installation was **not updated** during this qualification.

## What was tested

The packaged `dsh-desktop-host/lib/index.js` was launched through its real IPC interface, as Electron Desktop launches it. It used an isolated profile under `D:/DSH/sina-evidence/native`, the native base/web bundles, and a copied Sina candidate. No desktop credentials, chats, account grants or user settings were copied. Plugin discovery and host reflection were automatic; the qualification did not manually register Sina's service or gateway definitions.

The e2e browser loaded this host's authenticated application URL, selected Sina through the actual experience selector, and observed the real HTTP startup response and embedded Data Formulator interface. Python startup was real, not a fixture response.

| Check | Result |
| --- | --- |
| Native Desktop host boots the isolated profile and discovers Sina | Passed |
| Cold browser → `/api/sina/start` → host → Python → actual Sina iframe | Passed; startup HTTP 200; cold UI test 12.38 seconds |
| Repeatable native-host startup test | Passed |
| Unsent DSH draft survives switching to Sina and back | Passed |
| Open Sina model-dialog draft survives switching away and back | Passed; same iframe document retained |
| CSV import, persisted table readback, temporary workspace cleanup on native-launched Python | Passed |
| Graceful native host shutdown stops its Python child | Passed; stop/exit recorded in runtime log |
| Lifecycle tests, including cancellation and retry after timeout | 5 passed |
| Packaged gateway contract fixture test | Passed previously; this alone is not full integration evidence |
| Upstream Data Formulator frontend suite | 391 passed previously; not rerun for the selector-only change |

Final repeatable native-host run: `01a210d4-635c-7ef8-81e2-464bc07471de`, **2 passed, 0 failed, no retries**. Report: `packages/sina/.e2e/report.json` (generated, local). Test sources: `tests/integration.e2e.ts` and `e2e.config.ts`.

## Defects exposed by broader validation

- Earlier service-registration tests manually supplied reflection and never traversed the HTTP route. They could not establish deployment readiness.
- An installation-root module anchor in the initial generic harness failed to import the profile-local Sina package. The profile anchor succeeded. The subsequent native-host qualification used the real launcher rather than treating that harness correction as proof of a fix in the personal desktop profile.
- Selecting an already-running Sina view republished `starting`, unmounting its iframe. Candidate 0.1.2 returns the existing ready state instead. The draft-preservation regression test catches the original behavior.
- Fresh native profiles have preview/account onboarding. These blocked initial test actions. The isolated fixture now acknowledges preview onboarding without credentials; the preservation test dismisses the account prompt triggered by typing in its credential-free DSH composer.

## Limits and release gate

This qualifies the **startup/view/storage integration**, not live AI analysis. The DSH/ChatGPT model bridge remains unimplemented. No model inference, generated chart/report, dashboard feature parity, external connector credentials, or other installed third-party plugin combinations were validated. The existing personal profile's historical 404 has not been assigned a definitive root cause from these isolated tests.

Before release as a complete analytics experience: implement and test the intended model route; run a real import → transform → chart → report → export workflow; then confirm the installed personal profile's endpoint registration after an actual host restart. Do not claim full feature parity or subscription support from these results.

## Reproducing

1. Build the pinned Data Formulator checkout and run `npm ci` in this package for test dependencies.
2. Run `validate-integration.mjs <test-root> --inspect` through packaged Electron with `ELECTRON_RUN_AS_NODE=1` to prepare only the isolated profile. This creates test-only onboarding settings and explicit Python/storage paths.
3. Run `validate-desktop.mjs <test-root>` through packaged Electron with `ELECTRON_RUN_AS_NODE=1`. It starts the exact native child host via IPC and writes `<test-root>/entry.json` when ready.
4. Set `SINA_TEST_ENTRY` to that file when using a custom root; otherwise the default is `D:/DSH/sina-evidence/native/entry.json`. Run `npm run test:e2e` (or the e2e MCP server with this package's config).
5. Run `smoke-data.mjs <Python-service-URL>` to test CSV persistence using a temporary workspace that is removed afterward.
6. Create `<test-root>/stop.flag` to request graceful host and Python shutdown. The flag must be removed before the next run.

Evidence artifacts and transient test login URLs remain outside the plugin package under `D:/DSH/sina-evidence`; do not distribute them.

## Thread Canvas revision 2 source/build qualification — 2026-11-30

The current revision 2 evidence is maintained in [THREAD-VALIDATION.md](../../docs/sina-native/THREAD-VALIDATION.md), with a safe non-executing UI check sequence in [THREAD-WALKTHROUGH.md](../../docs/sina-native/THREAD-WALKTHROUGH.md). Latest Sina package suite: 156/156. The focused spatial source suite: 6/6. `npm run build` passed against pinned Data Formulator revision `8fbe65f3e0111d94d70a0955ce0104dd3bef5ed5` in the dedicated scratch checkout. The updated spatial-mode E2E was attempted; the browser could not reach its isolated host endpoint (`ERR_CONNECTION_REFUSED`) before either test navigated.

These results qualify source fixtures and bundle generation only. The isolated host reached ready state, but the separate e2e browser could not reach its loopback endpoint; mounted viewport, focus, and screenshot qualification were not completed. Native Agent thread operations remain unavailable because the installed host does not expose a trusted invocation-bound authorization/policy adapter to the Sina Agent. Migration activation remains disabled. No personal DSH profile or installation was modified.
