# Native Sina implementation

## DSH shell placement — user direction, 28 November 2026

Sina's Data Formulator threads, composer, charts, and table belong in DSH's main chat content area. DSH owns the outer shell. The DSH sidebar's Connected data entry opens the datastore; the separate brand-level DSH/Sina experience popup is removed. The native source build now renders the upstream connected-data shelf without its duplicate icon rail and keeps the approved analytical thread/chart components. The right sidebar redesign is deferred; do not move the chart there yet. Native model-backed CSV → question → chart qualification remains an open gate; source and unit tests alone do not prove that flow in the personal desktop profile.

The chat mode picker is the entry point for analysis. Sina mode must keep DSH's composer, session controls, and ordinary chat behavior available while adding native branching threads, result cards, chart canvas, and data table. Connected data gets its own sidebar page. Reuse MIT-licensed Data Formulator logic and components where they fit, but do not mount the entire Data Formulator app in the conversation or replace the DSH chat content with it. DSH session events and forks own the thread graph; DSH's existing composer submits questions. The right sidebar redesign remains deferred.

The installed 0.3.6 preview is the rejected full-app chat overlay. Source work has removed that overlay, but the replacement is not installed yet. The native adapter builds Microsoft's `ThreadGraph` and `buildThreads` directly from pinned upstream source and projects DSH turns and chart tool results into Data Formulator nodes.

### 0.3.7 native preview qualification

The source candidate mounts Data Formulator's `DataThread` and `VisualizationViewFC` inside DSH's conversation view. DSH still owns the composer, session header, model selection and persisted messages. The mode preset selects this view automatically. Connected data mounts Data Formulator's source shelf, upload dialog and table canvas on its sidebar page. The component roots provide Data Formulator's required drag-and-drop context.

In an isolated Desktop host, a real Sina DSH session reopened as a thread in the conversation view, with no second composer or exposed injected system reminder. A four-row CSV imported through Connected data, showed its rows and columns, and remained visible after switching to DSH chat and back. The package build and 57 tests passed. The fixture has no configured model, so an actual question-to-chart run has not been qualified. Session fork controls, chart editing persistence in DSH, and complete report/export behavior remain open gates. The personal plugin installation remains at 0.3.6 until those interaction gates are met.

Subsequent source work added a native chart-result branch action, linked fork sessions in Data Formulator's thread graph, discovery of Connected data imports by the Sina agent, and durable chart-edit storage. A code-level flow covers CSV import → dataset discovery → inspect → native chart tool → Data Formulator chart/table projection. The package build and 61 tests pass. Per the user's latest direction, computer use and e2e were not used for this subsequent work. Live model output, branch navigation in the desktop UI, and report/export interaction remain unverified; the source remains a preview.

## Binding approved UI — supersedes earlier visual plans

The approved product UI is the faithful prototype at `D:/DSH/prototypes/sina-formulator`, using the current Data Formulator website interface. It is **the UI to implement**, not inspiration or a reference for a redesign. The earlier custom prototype and simplified `native/client-source.js` UI do not satisfy this requirement. Preserve the homepage, example sessions, thread graph, cards, editor, report canvas and interactions. Apply only user-approved visual changes.

Approved changes: name the header and homepage Sina; remove the introductory flame image and the identified Home/model/language/GitHub/Exit header controls; remove the independent theme toggle and adopt DSH's current theme. Keep examples and saved sessions. Reuse DSH models, native sessions, questions, policy and credentials; do not revive a standalone Python model loop.

If an integration constraint requires changing that approved UI, explain the exact constraint and proposed adjustment to the user **before** implementing a substitute. Do not deploy a reduced custom UI as a completed replacement.

Source finding: upstream `main` at `5477f0e236426dc8f74a498ec400414fba7fbc0f` builds the older UI. Published `dev` at `8fbe65f3e0111d94d70a0955ce0104dd3bef5ed5` contains the newer Open-as-chat thread controls and Example sessions UI. A separate checkout at `D:/DSH/research/data-formulator-approved` is being prepared for the source port; visual equivalence still needs verification.

## Confirmed interaction and visual scope

Preserve the Data Formulator experience: dataset shelf on the left, side-by-side branching analytical threads with message/chart/report cards in the middle, composer below those threads, and the selected chart/report plus data table on the right. Do not replace the thread layout with DSH's ordinary single conversation column.

Keep DSH's existing outer shell, navigation, account/provider configuration and runtime. Preserve the approved analytical UI; map its theme to DSH without replacing its components or interactions. The binding approved UI section above takes precedence over all historical checkpoints below.

Reuse missing analytical capabilities from Data Formulator where suitable, retaining upstream notices. Adapt their storage, execution and event interfaces to the native host. Do not bring back a second provider configuration or agent loop simply to reuse a tool.

## Delivery gates

1. **Native session adapter (in progress):** consume the existing DSH session service; capture workspace/model/context before asynchronous work; journal prompt identity before submission; preserve unknown outcomes; never retry a fork automatically.
2. **Data and artifacts:** versioned local datasets, bounded inspection/aggregation, editable chart documents, staged writes and restart recovery. Retain the dashboard design skill.
3. **Native view:** implement the approved prototype using the host React instance and theme. Connect real session observations and native questions; no iframe, separate login, or second model loop.
4. **Real analytical run:** import → inspect → transform → chart → branch → report through the selected native provider. Prove cancellation, reconnection and restart recovery.
5. **Installation:** replace the historical embedded entry point only after host validation passes. Remove obsolete runtime dependencies from the release package then. Never migrate or delete existing user data implicitly.

## Current boundaries

`packages/sina/native/session-adapter.mjs` is an injected-service adapter, not a new RPC endpoint. Its journal is supplied by the host integration; `native/operation-journal.mjs` provides the first host-side disk implementation. No browser-local persistence is assumed. Contract tests use a simulated DSH service and do not constitute a live model test.

The existing package entry point remains historical until gate 3. Do not install it as the native implementation. No changes to the installed application are part of this source checkpoint.

## Checkpoint 1 — 2026-11-25

- Native session adapter: model catalog, selection before prompt, captured workspace/content, concurrent request deduplication, stable request ID on an unknown prompt receipt, native follow/cancel forwarding. Uncertain creation and model selection require reconciliation; no fork implementation or automatic fork retries yet.
- Disk operation journal: serialized replacement writes per ID, fresh-instance recovery, strict JSON values and operation path validation. This is not a cross-process lock, cross-store transaction or power-loss durability guarantee. Running records after a hard crash intentionally require reconciliation.
- Dataset contract: immutable content versions, scalar validation, schema/null counts, bounded paging and group aggregation. This initial in-memory adapter is limited to 10,000 rows, 200 columns and 200 groups; large datasets need a worker engine. No file importer/storage adapter yet.
- Editable chart document: chart kind and encoding fields reference an exact workspace/data version and native session/tool origin. Renderer, artifact persistence and UI binding remain pending.
- Verification: `npm test` from `packages/sina` passed 18 tests (13 native foundation tests plus 5 historical runtime tests). No e2e run is needed for this headless source checkpoint; no native UI or provider-backed workflow has been validated.

Next: prove host preset registration and the actual model/session observation seam, then bind the approved UI to those services and register workspace-scoped data/artifact tools. Preserve existing dashboard design rules in the Sina preset. Do not label scripted prototype responses as live analysis.

## Checkpoint 2 — native preset and real host compatibility

- Added `native/host.mjs` as the explicit alternate `./native` package export. It registers `sina-analytics` through the existing host preset registry; its child plugin contributes the analytics persona and skills in preset scope.
- Copied all four original dashboard/report skills and their supporting files byte-for-byte into Sina. They work without requiring the Power BI plugin to be active. A source parity test protects this checkpoint; future source changes should deliberately update the copies.
- Native session adapter creates Sina sessions with the analytics preset by default. Existing caller-supplied sessions are not silently changed to another preset.
- `verify-native-host.mjs` passed using the packaged Electron/DSH libraries: real scoped persona activation, coding persona isolation and disposal, with real skill registration.
- `validate-native-preset.mjs` passed using an isolated profile and the actual packaged Loader: bundle discovery, preset activation/resolution, scope binding, global persona isolation, model catalog access and session method availability. It makes no model requests and does not copy personal credentials.
- Existing default entry point remains the historical embedded runtime. README clearly distinguishes it from the native export. Personal installation is unchanged.

Remaining gate: native UI binding and full conversation observation/reconnection, actual provider-backed inference, workspace-scoped dataset/artifact tool registration, persistence and rendering. Host API availability is not evidence of successful live model execution. The standalone preview remains scripted.

## Checkpoint 3 — workspace data tools

- Confirmed visual scope above: preserve side-by-side branching threads and the dataset/canvas/composer arrangement; apply DSH design tokens rather than rebuilding the shell.
- Added three preset-scoped native tools: import a workspace JSON table, inspect a version, and aggregate it into a new immutable dataset. No arbitrary model-supplied workspace routing or repeated full-table tool content.
- Added a content-addressed workspace dataset store, bounded reads, content verification, source/derivation provenance and fresh-instance recovery. Source tables remain intact. Concurrent identical commits converge on one dataset version. Not a general transaction engine or full worker sandbox.
- Real packaged profile validation confirms the three tools appear in Sina's model-facing tool assembly and do not leak into the global coding tool set. Tool-chain fixtures exercise execution and recovery; no live model request yet.
- [Tool parity](./TOOL-PARITY.md) explicitly tracks upstream reuse, adaptations and gaps. JSON import/group aggregation is the first slice, not a claim of complete Data Formulator capability.

Next: chart/tool artifact commit and the native branching-view adapter. Keep the existing conversation/model/approval system. Install only after the connected workflow is validated.

## Experience switcher — implemented in source

The button below the unchanged whale/DeepSeek Harness branding now uses a custom DSH/Sina menu instead of a native select: rounded outer surface and rows, two descriptions, active checkmark and DSH theme variables. The component is reusable from `native/experience-switcher.mjs`; the existing browser entry consumes its generated copy via `npm run build`.

Verified against the actual isolated Desktop host: both rows display, the trigger opens and closes on repeat clicks, selecting the current mode dismisses the menu, and Escape dismisses it. Browser checking caught and fixed a native popover light-dismiss/reopen issue by using the native `popoverTarget` invoker. Build and syntax checks pass. Screenshot: `D:/DSH/sina-evidence/native/switcher-preview.png`.

This is a switcher UI change, not completion of the native analytical view. The historical entry still routes Sina to the embedded view; do not present that as the new MVP. The personal installation has not been updated. The verified isolated host was shut down after checking.

## Native MVP candidate — runnable analytical surface

See `packages/sina/MVP.md` for launch steps, observed validation and limits. `native/client-source.js` now implements the dataset shelf, horizontally arranged native session columns, composer and selected chart/table canvas inside DSH's existing shell. The isolated candidate package points directly to this native client/host; it does not mount an iframe or launch Flask. Historical default package exports remain unchanged until release qualification.

Added bounded CSV import, saved/manual chart editing, a model-facing `sina_visualize` tool, native prompt/observe/cancel/fork calls, operational request persistence and native analysis-thread metadata. Actual tool-result events carry branch boundaries; manual charts do not pretend to have native tool-result events.

Verified in the actual isolated Desktop host: CSV upload and table values, real manual SVG chart, recovery of the saved chart after reload, native Sina-session creation, and draft retention across DSH/Sina switching. Thirty focused tests pass, plus native bundle/preset/tool assembly checks. No account credentials were copied. Live model inference and chart-result branching remain unqualified, not marked complete.

## Desktop replacement installed

At the user's explicit request, installed `0.2.0-native-mvp` into both existing desktop package locations after DSH closed. Both package manifests export `native/host.mjs` and `native/client.js`; the old runtime/iframe entry files are absent from the active copies. The existing bundle identity and desktop manifest are preserved. Installation verified file hashes against the staged candidate. Existing `plugin-data/sina` and native account/provider settings were not modified.

Rollback backup: `D:/DSH/dsh-extensions-source/packages/sina/desktop-backup-native-20261125-205214-174`. The previous copies are under `installed-0` and `installed-1` in that backup. Main-app runtime/live inference still requires user testing after reopening DSH; isolated qualification does not imply a completed provider-backed workflow.

## Integrated navigation and first CSV workflow

The existing whale/DeepSeek Harness branding button now opens the experience menu; the redundant below-brand trigger is removed. Sina has a temporary Ibn Sina-inspired SVG mark. Projects → Chats → Threads is the analytical navigation hierarchy; native workspaces remain the storage scope. The ordinary DSH workspace interface remains unchanged.

Removed the separate workspace/data column and persistent MVP limits notice. Sidebar projects/chats replace the ordinary workspace list only while Sina is active. Data has a database icon in the existing navigation rail for Sina and a More action for regular DSH. The browser lists workspace datasets and links them to projects, without copying contents. CSV upload opens the table immediately and links it to the active project. Selected/linked data, rather than the last unrelated import, supplies model context.

Each chat has an independent analysis metadata record referencing native sessions. First-use migration preserves legacy analysis metadata and links existing datasets into the initial project; the legacy record is retained. Explicit project creation can choose an existing native workspace for storage. Connector creation is still pending; this version handles CSV.

Validation: 32 focused tests passed, including project/chat isolation, shared dataset links and legacy migration. Actual isolated DSH UI checks passed for branding menu toggle, project/chat creation, dataset linking, Data/More placement, CSV upload and chart creation. Live model invocation remains unqualified. Screenshot: `D:/DSH/sina-evidence/navigation/integrated-navigation.png`.

Installed this update as `0.2.1-native-mvp` in both personal Desktop package locations after the user closed DSH. Both client hashes match; project module presence verified. Rollback backup: `D:/DSH/dsh-extensions-source/packages/sina/desktop-backup-native-20261125-212432-483`. User data and account/provider settings were preserved.

## Approved source integration checkpoint — 26 November 2026

The approved source UI now mounts in an isolated real DSH Desktop host using host React, a memory router, scoped styles and native theme updates. It is not installed into the user's Desktop profile yet. Evidence: `D:/DSH/sina-evidence/approved-candidate-v6/first-render.png`.

Implemented: host-backed view save/load with revision checks, CSV/table projection and workspace isolation, packaged example conversion/import without runtime Python, model catalog/native prompt transport, native chart result projection, completion-summary preservation, native asset routes and candidate build/host entry. Standalone header model/language/Home/GitHub controls and model onboarding are suppressed in native mode. Dialog containers stay in Sina's panel. The live simplified MVP remains unchanged.

Qualification: 11 focused checks passed together; the additional packaged stock import check passes (738 input rows). Actual host preset/registration checks passed. Browser checks caught and fixed a missing remote service declaration and the GET asset body-mode contract. The homepage and example cards render. End-to-end example opening, actual native model inference, continuation/branch mapping, report/question/cancellation adapters and CSV upload through the source UI still require qualification. Do not describe this candidate as a finished installation. Some optional direct source asset requests still return 404.

Candidate files: `native/approved-host.mjs`, `native/approved-client-source.js`, `native/approved-client.js`, `native/approved-data.mjs`, `native/approved-artifacts.mjs`, `native/approved-assets.mjs`; build scripts `build-approved.mjs` and `build-approved-client.mjs`. `validate-native-preset.mjs --approved --prepare-mvp` prepares the isolated candidate. Existing installer still targets the old simplified entry: do not use it for the approved UI without updating and qualifying its candidate manifest.

Latest qualification update: 12 focused checks pass. The stock example browser flow received a 204/empty archive through the raw static download route, so a native RPC archive transfer was added while keeping SHA-256 verification. This transfer is not yet browser-qualified. Native session creation now journals a null sessionId plus its candidate before creation, conforming to workspace membership validation. Remaining qualification gates above still apply; no Desktop installation was performed.

## Import/rendering repair installed — 26 November 2026

Fixed the upstream example flow: verified archive bytes transfer through native RPC; import preserves the session state and every table; source previews hydrate against their native view identity. All five packaged examples pass table-count and full-row-count checks, including the 22,360-row gas example. The in-memory store now accepts up to 100,000 rows/32 MiB, while model samples remain bounded. Workspace-scoped adapter serialization preserves table aliases during overlapping uploads/autosaves and rejects stale saves.

Fixed the blank chart: upstream used document.getElementById for a container inside the native ShadowRoot. VisualizationView now uses a React ref; table maximize resolves its canvas within the native root. Default demo thumbnails use native asset paths, and standalone auth controls no longer call a separate auth endpoint. Recorded source overlays in packages/sina/upstream/overrides, with a pinned-source build, so these adaptations are reproducible.

Validation: all 43 package tests pass. Real DSH isolated host activation/preset checks pass. Browser checks on approved-candidate-v9 confirm example import, native data hydration, chart canvas and thumbnail rendering, thread content and table preview with no missing-asset failures. CSV upload through the actual upstream dialog passed on v8. Evidence: D:/DSH/sina-evidence/approved-candidate-v9/example-render.png and D:/DSH/sina-evidence/approved-candidate-v8/csv-upload.png.

Installed 0.3.0-native-preview into both existing Desktop package locations with the approved host/client entry and native theme dependency. Both client hashes match the built source. Backup: D:/DSH/dsh-extensions-source/packages/sina/desktop-backup-native-20261126-015837-712. Existing data, desktop provider/account settings and four design skills were preserved. Isolated test hosts were stopped before replacement. Live provider inference and the complete advanced report/clarification/resume/branch adapters remain preview qualification work; this repair does not certify them as complete.

## Upload/deletion and approved-style correction — 26 November 2026

User reported broken personal CSV uploads, missing session deletion, and visual divergence from the approved prototype. Root causes: the native adapter reparsed CSV independently of upstream's normalized preview; compressed raw-data uploads had no decoder; the sessions/delete endpoint was absent; workspace-file POST could incorrectly acknowledge success without storing content; and native light mode forced upstream's newer sharp style instead of the approved soft styling.

Fixes: native table uploads now reuse upstream normalized rows through its gzip JSON path (including pasted data and TSV normalization); Excel .xlsx uses upstream's loadBinaryDataWrapper and loads every populated worksheet through the same table path. File methods no longer acknowledge unsupported writes. Session deletion removes the analytical state from listing/load, preserves a deletion marker against stale autosaves, and retains shared datasets. Optional unperformed domain-semantic inference is explicitly marked not_run instead of producing a misleading upload-failed warning. Light mode uses upstream soft; dark mode retains dark colours on the same soft geometry/type system. Added the source overrides for tableThunks, UnifiedDataUploadDialog, look definitions and entry.

Verification: 12 focused regression tests pass. Actual isolated DSH browser checks verified CSV row persistence, both sheets of a two-sheet Excel workbook, and deleting exactly one generated test session through upstream's confirmation dialog. Screenshots: D:/DSH/sina-evidence/upload-delete-repair/csv-fixed.png, excel-fixed.png and delete-fixed.png. The user's personal sessions were not deleted during qualification. Native test host stopped before installation. Installation target version is 0.3.1-native-preview; provider/account settings and design skills are preserved.

Installed 0.3.1-native-preview successfully in both Desktop package locations; both compiled client hashes verified. Rollback backup: D:/DSH/dsh-extensions-source/packages/sina/desktop-backup-native-20261126-021627-856. Live DSH must reopen to load the repair.

## Explicit native model selection, sidebar and theme repair — 26 November 2026

User reported no visible/control of Sina's model, clipped DSH sidebar actions and a mismatched dark palette. No e2e or computer-use tools were used for this repair.

Root causes: captureContext always chose catalog.default and ignored user selection; the theme bridge forwarded only colorScheme; the sidebar action wrapper returned two full-width flex siblings (an otherwise empty brand-switcher wrapper plus the new-session child). Fixed these by adding a visible native DSH model control with provider/model labels, refresh and availability/activity/errors; capturing the selected native route before session preparation; wrapping sidebar action content in one width-constrained column; and forwarding actual computed DSH palette/font values to the scoped source application and chart ink. A model chosen by the user is not silently replaced by the default when it disappears from the catalog.

Validation: source build and compiled-client syntax checks pass. Eight focused tests pass, including selected model reaching native selectModel and prompt rather than the hidden source/default value, catalog failure blocking submission, model selection refresh/capture and live palette forwarding. Actual packaged DSH host activation/preset/session API registration check passes without a provider request. No visual/e2e verification or live model inference is claimed for this repair. Candidate version: 0.3.2-native-preview.

Installed 0.3.2-native-preview into both Desktop plugin locations and verified compiled-client hashes. Rollback backup: D:/DSH/dsh-extensions-source/packages/sina/desktop-backup-native-20261126-023934-879. Existing account/provider settings, datasets and design skills were retained. Reopen DSH to load the native model control and palette/layout repairs.

## Real unanswered-message diagnosis — 26 November 2026

The user's latest native journal confirmed request acceptance with their selected openai-codex model. Reading the real compressed v4 session log confirmed assistant/message output followed by turn/end(completed). The adapter discarded it because it bound requestTurn from user/message.data.turn; real user/message is a DTO with content/source/role/id and no turn. Native turn/start and step/start carry the turn identity.

Fixed the adapter to track lifecycle turn identity and bind the matching user-message rpcId to it, while continuing to exclude unrelated turns and internal messages. Added a regression fixture matching the actual event shapes. Nine focused response/model-selection tests passed. A replay of the actual recorded session also delivered the exact completed public answer without issuing any provider request. A temporary full-log diagnostic copy was removed after replay. No e2e or computer use was used.

Candidate: 0.3.3-native-preview. Compiled client rebuilt and syntax checked. Installation pending closure of the live DSH window. Do not mark installed until both package locations are replaced and verified.

Installed 0.3.3-native-preview after the user closed DSH. Both Desktop plugin locations match the repaired compiled client hash. Backup: D:/DSH/dsh-extensions-source/packages/sina/desktop-backup-native-20261126-032901-284. Provider settings and user data were preserved. Response filtering was verified against actual recorded native events; no new provider request or e2e/browser testing was performed during this installation.

## Thread Canvas revision 2 continuation — 30 November 2026

The source implementation now reuses existing Data Formulator cards with stable native message/artifact anchors and exact branch boundaries. Multiple events in one turn remain independently addressable without copying inherited history. Branch details are attached to the source message/artifact, and incomplete-history feedback is limited to the affected selected card in explicit v2 projection. A test caught and fixed the warning path affecting legacy projection; legacy remains the shipped default. The same surface has an opt-in spatial layout with keyboard selection, move mode, fit/zoom and a selected-card inspector. Positions remain temporary.

Production journal, projects, approved-data/view records and canonical migration use the shared exclusive writer. Synthetic tests cover revision CAS, receipts, migration backup/rollback and process-restart uncertainty. The new Agent thread-service facade enforces capability checks and immutable trusted scope but has no verified host scope resolver or authorized DSH adapter; all Agent thread operations stay unavailable. Production migration activation remains off without writer-quiescence, compatibility, and trusted-principal proofs.

Latest verification: Sina `npm test` 153/153; focused exact-projection/service/tool/focus regressions 36/36; pinned approved UI `npm run build` exit 0. The isolated desktop host reached ready state, but the browser could not reach its loopback endpoint, so there is no mounted UI qualification. The spatial-mode E2E test source parses but could not be run against the unreachable host. Full current evidence and the smallest required host extension are in [THREAD-VALIDATION.md](./THREAD-VALIDATION.md); exact checking steps are in [THREAD-WALKTHROUGH.md](./THREAD-WALKTHROUGH.md). No personal DSH installation or profile was modified.
