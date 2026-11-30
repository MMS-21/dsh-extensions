# Native Sina test build

This build runs in an isolated real DSH profile, not inside Data Formulator's web app. It does not install or modify the main DSH profile. It is an early MVP candidate, not a completed feature-parity release.

## Open

Run `Launch-Sina-MVP.ps1 -Open` in PowerShell from this directory. It builds the native client, validates and prepares `D:/DSH/sina-evidence/mvp/profile`, starts the packaged Desktop host without a desktop window, and opens its authenticated local URL in your browser. Alternatively open `D:/DSH/sina-evidence/mvp/Open-Sina.url` while the host is running. Treat that shortcut as a private local test entry.

Click the whale/DeepSeek Harness branding itself and choose **Sina**. The sidebar shows Projects → Chats; analytical threads appear in the main view. Existing native workspaces back project storage without a second workspace column. A test CSV is available at `D:/DSH/sina-evidence/mvp/sample.csv`.

## Try without a model

1. Open **Data** from the database icon/sidebar action and click **Add CSV**. Upload your own file or the sample. Upload links it to the current project.
2. Select its dataset card and inspect the Data view.
3. Choose X/Y fields and a bar, line or scatter chart. Scatter requires numeric X and Y.
4. Click Create chart. The result uses the actual imported rows and is saved in the workspace. Open Saved charts after reloading to recover it.
5. Click New thread to create a real Sina-preset DSH session. Switching to DSH and back preserves the in-memory analytical draft.

## Try with your model

The isolated profile has no copied account credentials. Sign in or configure a provider using ordinary DSH account/model settings; Sina uses that same native catalog. Then return to Sina and choose the model. Ask: “Inspect this dataset, then plot revenue by month using sina_visualize.”

The native tool result should become a chart card in its analytical thread. Select the dataset you want to analyze; selected data is used ahead of other project-linked data. Once the turn completes, choose Branch from result and ask a follow-up. This uses native session.fork with the result's event boundary. Native questions/approval policy remain owned by DSH; richer question presentation within the analytical columns is not yet adapted.

**Live provider execution and result branching have not been qualified in this credential-free test profile.** The initial UI qualification proved upload, table values, manual charts, recovery, native blank-thread creation, switcher behavior and draft preservation. Do not interpret those checks as a successful AI inference test.

## Current limits

- CSV import: 8 MiB, 10,000 rows, 200 columns; JSON import remains available as a tool.
- Charts: at most 200 input rows, one X/Y pair; no grouping/color channels, report editor, joins, full Data Formulator chart catalog or Python worker yet.
- Conversation view reads a bounded native history window (100 messages); full history paging, surface rewrite handling, stream reconnection and incremental token rendering still need qualification.
- Branches/new-thread creation are not automatically retried. Unknown outcomes require inspecting native sessions; crash-proof branch transaction reconciliation remains pending.
- Manual chart provenance identifies a manual workspace operation; model chart cards also carry the actual result event for branching. No synthetic tool-call identities are invented.
- Analysis thread metadata and datasets/charts persist. UI selections and unsent drafts are retained through mode changes, not a complete application restart.

Stop the isolated host by creating `D:/DSH/sina-evidence/mvp/stop.flag`. Run the launcher again to restart it. Do not run multiple launchers against the same test profile concurrently.

Source checks: `npm test` (30 passing tests), `npm run build:native`, and packaged Loader/preset checks. UI screenshot: `D:/DSH/sina-evidence/mvp/native-mvp.png`.
