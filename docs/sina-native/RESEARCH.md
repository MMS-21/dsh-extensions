# Adapting Data Formulator into native Sina

Research date: 2026-11-25. Status: architecture research, **not an implemented native port**.

## 1. Decision

Build Sina as a native DSH analytics experience. Copy and adapt Data Formulator's useful presentation components, analytical interaction patterns, chart semantics, and selected computation libraries. DSH remains the owner of providers, authentication, agent execution, conversation history, workspaces, questions, cancellation, and permissions.

There is **no model bridge to a second application** in this architecture. Sina is a DSH Agent preset plus a native analytics view and data/artifact tools. Its visual chat may differ substantially from DSH's regular chat while addressing the same underlying native Sessions.

The previous iframe/Flask/LiteLLM integration is a discontinued architecture for this work. Its successful startup tests do not qualify the native design. Do not add features to it or represent it as the native implementation.

### The user experience being preserved

The supplied reference shows a dataset shelf on the left, adjacent branching thread columns in the middle, a selected visualization and its table on the right, and a composer/progress area beneath the threads. We should preserve this analytical interaction model, including selectable result cards, returning to earlier questions, and exploring an alternative branch without discarding earlier results.

It does **not** require a second login, model catalog, conversation engine, workspace manager, or application server.

```mermaid
flowchart TB
  subgraph Shell[Existing DSH shell]
    Modes[Regular / Sina experience selector]
    Workspace[Existing workspace identity]
    Providers[Existing providers and credentials]
  end
  Modes --> Regular[Regular DSH chat]
  Modes --> Sina[Sina native workspace]
  Workspace --> Sina
  subgraph SinaUI[Adapted Data Formulator presentation]
    Shelf[Dataset shelf]
    Threads[Chat and branching thread columns]
    Canvas[Chart / table / report editor]
    Composer[Analytics composer and progress]
  end
  Sina --> SinaUI
  Composer --> Session[Native DSH Session commands]
  Session --> Agent[Sina Agent preset]
  Providers --> Agent
  Agent --> Tools[Scoped analytics tools]
  Tools --> Worker[Data computation jobs]
  Tools --> Artifacts[Versioned datasets and artifacts]
  Session --> Events[Native conversation events]
  Events --> Projection[Analytics view projection]
  Artifacts --> Projection
  Projection --> Threads
  Projection --> Shelf
  Projection --> Canvas
```

## 2. Research basis and confidence

### Examined upstream

- Repository: `microsoft/data-formulator`.
- Pinned source revision: `5477f0e236426dc8f74a498ec400414fba7fbc0f`, version `0.8.0b1`.
- Local checkout: `D:/DSH/research/data-formulator`.
- The checkout contains the earlier Sina branding overlay. Internal components and runtime coupling were inspected; branding edits must not be mistaken for upstream changes.
- A reproducible static inventory of 34 selected modules, their imports, line counts, and state/API coupling is in [source-inventory.json](./source-inventory.json). It is an inventory, not a claim that every line or every upstream feature was audited.
- The public repository and license were checked. The hosted site requires JavaScript, so public HTML retrieval does not establish hosted deployment version or pixel parity. The supplied screenshot is the visual reference.

### Examined DSH

Read the actual installed package implementation from `D:/DSH/resources/app.asar/dsh/node_modules/@deepseek-ai`, using Electron in Node mode. Research copies are in `D:/DSH/sina-evidence/native-research`; the installed files were not modified. This matters because the packaged APIs differ from assumptions made during the earlier integration.

Examined native Session creation, model selection, prompting, forking, event observation, Agent presets, tool registration, prompt sections, workspace management, and client model selection. See [HOST-CAPABILITIES.md](./HOST-CAPABILITIES.md) for exact source anchors and qualifications.

### What is established versus proposed

| Established from source | Proposed design requiring implementation validation |
| --- | --- |
| Data Formulator contains reusable React/MUI analytical UI and Flint/Vega rendering logic | Those components can be extracted cleanly under DSH's actual React and module loader |
| Its top-level chat/thread/editor containers depend on its Redux state and backend APIs | A DSH-derived projection and explicit UI ports can replace those dependencies |
| DSH supports native Sessions, Agent presets, model catalog/selection, prompt admission, and fork operations | A Sina-specific preset, graph projection, and artifact tools work together end to end |
| Native fork passes the default route as creation fallback, while AgentModel prioritizes recorded Session selection | Sina verifies the effective child route and preserves the intended source-thread selection at branch creation |
| Upstream separates lightweight table references from server-side materialized data | Sina can provide equivalent bounded previews using a DSH-owned dataset repository |

No live provider call, chart generation through the proposed preset, extracted component bundle, or native data worker was implemented or tested for this research. These remain explicit validation milestones.

## 3. How Data Formulator actually works

### Presentation is not a standalone component library

`DataFormulator.tsx` composes `DataSourceSidebar`, `DataThread`, `VisualizationView`, and `ReportView` with resizable panes, shared focus, drag-and-drop, model state, and workspace operations. Copying that root imports the standalone application behavior again. [U1]

Several important files are large and coupled: the inspected `DataThread.tsx` has 3,404 lines, `SimpleChartRecBox.tsx` 2,628, and `DataSourceSidebar.tsx` 2,543. Their existence is useful, but they are not drop-in native DSH widgets. These measurements justify extracting seams instead of repeatedly patching the whole application.

### Threads are an analytical graph

The upstream model contains input/derived tables, chart references, loaded-table nodes, draft nodes, text turns, and generated reports. Text turns and several artifact types carry explicit `parentNodeId` edges. Branches can share a parent. Dataset derivation provenance and conversation placement are related but separate concepts. [U2]

The display builds thread columns from trigger chains, explicit parent edges, loaded-table references, and artifact placement. `DataThreadCards.tsx` supplies more presentation-oriented chart, trigger, and table cards. `threadLayout.ts` delegates column geometry to the shared layout system. [U3][U4]

Therefore, Sina needs a graph projection over native DSH conversations **plus** artifact/data provenance. Merely showing all native chats in adjacent columns would lose the analytical semantics.

### Chat behavior is currently mixed with agent orchestration

`AgentChatInput.tsx` is comparatively suitable for extraction: it has controlled input and callbacks for send, stop, files, images, and progress. However, its surrounding `SimpleChartRecBox.tsx` and `DataLoadingChat.tsx` own agent submissions, stream handling, pending clarification state, and upstream API calls. Reuse the input interaction and presentation; replace the orchestrators. [U5][U6][U7]

`AnalystAgent` is a Python tool-calling loop with core tools and gated skills. Its core/report skills are useful references for action schemas and analytical instructions, but retaining that loop would reintroduce a second agent runtime. Some comments and legacy metadata name older actions; implementation and current `tools.json` must be checked rather than copied from comments alone. [U8]

### Charts, rendering, and editing have separable value

- `ChartTemplates.tsx`, `EncodingBox.tsx`, and encoding shelves define chart choices and field controls.
- `VisualizationView.tsx` combines editable visualization presentation with application state and export/API operations.
- `ChartRenderService.tsx` generates cached thumbnails, with lightweight image consumers in threads instead of repeatedly mounting full charts.
- `chartCache.ts` keys cache entries on chart structure, data content, semantics, variant and theme inputs.
- `flint-chart` is an independently packaged semantic chart library; the inspected installation is `0.5.0`. [U9][U10][U11]

Use these as the visual foundation. Manual chart edits should normally be local artifact revisions and renders, not new LLM requests.

### Persistence currently belongs to the standalone app

`dfSlice.tsx` combines analytical state, selected models, identity/configuration, pending runs, and artifacts. `store.ts` uses Redux Persist and localForage. `workspaceService.ts` calls server workspace APIs and maintains browser recovery metadata; recovery state deliberately strips derived rows. `workspaceDB.ts` is not the authoritative full dataset store. [U12][U13]

These persistence and identity layers should not be installed beside DSH's equivalents. Their useful concepts—bounded metadata, recoverable state, immutable table references—should be adapted into the Sina domain model.

## 4. What to copy, adapt, replace, or defer

The full file-level matrix is [COMPONENT-MAP.md](./COMPONENT-MAP.md). The practical split is:

| Area | Approach |
| --- | --- |
| Thread-card appearance, selection states, chart/report previews | Copy/adapt under retained MIT notices |
| Thread layout geometry and responsive layout concepts | Reuse with DSH content-container measurements |
| Dataset shelf/catalog presentation | Adapt; replace identity, credential and API ownership |
| Chart templates, semantic encodings, Flint/Vega composition | Reuse/extract; pin versions and normalize inputs |
| Virtualized table presentation | Adapt its paging, sorting and export boundary |
| Report editor and chart-reference presentation | Reuse controlled editor portions; replace save/generation services |
| Chat bubbles, compact artifact cards, composer visuals | Adapt as a different renderer for native DSH Sessions |
| Native conversation execution, provider catalog, login, model selection | Use DSH; do not copy the standalone equivalents |
| Upstream Redux persisted app store and workspace manager | Replace as durable authorities; an ephemeral UI slice is acceptable |
| Flask routes, Python LLM client, standalone AnalystAgent loop | Do not use in the native experience |
| Useful pandas/DuckDB/parquet computation and selected loaders | Extract into computation tools/jobs without a web application or provider configuration |
| Dashboard/data-app authoring | Reserve artifact extension points; implement after the first analytical flow |

Do not promise a reuse percentage or effortless one-to-one port. Reuse is substantial in presentation, chart semantics, tests, and data helpers; orchestration must change intentionally.

## 5. Shared DSH providers and analytical character

### Runtime path

1. Register a Sina Agent preset using `@deepseek-ai/dsh-agent-preset` and scoped prompt/tool contributions.
2. Create or resume an ordinary native Session with the Sina preset and current native workspace.
3. Use the same provider catalog and model-selection service as regular DSH. Reuse the native session-scoped model-selection slot or its directory service rather than maintaining a second list.
4. Submit through native `sessionController` commands, including native attachment admission and a durable prompt request ID.
5. Observe normal native Session events and tool outcomes to update the analytics view.
6. Stop/steer/queue through the existing native agent control path. No second cancellation flag owned by the UI.

No API key, ChatGPT OAuth token, or provider URL is copied into Sina UI state, Python code, or a separate model service. Do not call `ctx.llm.stream()` directly from the new UI/backend as a replacement conversation engine: the Session/Agent path is what preserves native logging, accounting, tool execution and policy behavior.

### Model selection semantics

The provider catalog and authentication are shared. Selection may still be per Session, as DSH already supports. At first Sina session creation, use an explicitly selected current route where available, otherwise the native default. Switching experience must not silently change the model in an existing coding or analytics Session.

A branch should inherit its source thread's currently selected provider/model/reasoning settings, captured when branching, unless the user chooses otherwise. The native fork passes the current default as creation fallback, but `AgentModel.current()` prioritizes recorded Session selection over that fallback. Seeded history can therefore preserve a selection already. Read the effective child selection and reconcile only if necessary through the supported API before its first prompt. Validate a historical fork cut and two different configured selections; do not label this a confirmed host inheritance bug.

Models differ in tool use, image inputs, structured outputs and supported parameters. Use DSH's capability checks and adapters. A text-only model must still be usable for text/tabular analysis where supported; image-specific actions should explain the missing capability without demanding a second provider configuration.

### Skills and persona

Sina's role is analysis: inspect data before making claims, identify grain and units, preserve provenance, choose useful charts, and distinguish computed facts from interpretation. Translate the relevant upstream core/data-loading/report instructions into DSH skills and analytics tools. Do not preserve upstream loop-control instructions such as private trajectory formats or its exact pause/resume protocol.

Keep the user's existing skills:

- `dashboard-design-process`
- `dashboard-design-patterns`, including its reference files
- `dashboard-design-review`
- `analysis-report-workflow` where its content fits the task

They currently live in `packages/powerbi-live-designer/skills`; `skills.js` already demonstrates native registration with resource paths. Research read these as existing source assets, not as instructions to start designing a dashboard now. Extract a shared skills package or independent reusable registration module during implementation; avoid a runtime dependency that requires the Power BI plugin to be active merely to use Sina. Preserve existing skill names, references, authorship and license.

Preset scope must not change the global coding persona or unregister globally shared tools. Verify how tool inheritance/filtering works before promising strict tool separation. A persona change alone is not a data tool implementation.

## 6. Workspace, conversation, and provenance ownership

### Ownership rules

| Record | Durable owner | UI role |
| --- | --- | --- |
| Workspace identity and root directory | Native DSH workspace registry | Select existing workspace; no second workspace account |
| User/assistant messages, tool calls, selected model, run lifecycle | Native DSH Session log/projections | Render in analytics thread style |
| Analysis grouping and branch graph edges | Sina metadata using a DSH storage domain | Organize related native Session IDs |
| Dataset contents and immutable versions | Workspace-associated dataset repository | Bounded preview, schema and data references |
| Charts, reports, annotations and revisions | Workspace-associated artifact repository | Edit/open/export selected artifacts |
| Selected card, panel widths, scroll positions, unsent drafts | Native draft facilities where suitable; scoped UI preferences otherwise | Recoverable view state, never another conversation database |

The data shelf in the screenshot is a view of data **inside the active DSH workspace/analysis**, not another global workspace registry. The global DSH workspace sidebar can remain collapsible while Sina shows its own dataset shelf in the central workspace area.

### Proposed records

These are new design contracts, not claimed existing APIs:

```ts
type DatasetVersionRef = {
  workspaceId: string;
  datasetId: string;
  versionId: string;
  contentHash: string;
};

type OriginRef = { sessionId: string; eventSeq: number; toolCallId?: string };

type AnalysisBranch = {
  analysisId: string;
  sessionId: string;
  parentSessionId?: string;
  forkEventSeq?: number;
  datasetVersions: DatasetVersionRef[];
};

type ArtifactRevision = {
  artifactId: string;
  revisionId: string;
  kind: 'chart' | 'report' | 'table-view';
  origin: OriginRef;
  inputs: DatasetVersionRef[];
  parentRevisionId?: string;
  contentRef: string;
};
```

Keep four concepts distinct: native conversation ancestry, analytical card placement, dataset derivation, and artifact revision history. One overloaded `parentNodeId` cannot safely represent all four in the native integration.

### Native fork and analytical branching

DSH supports a Session fork at an event sequence. Without a sequence, the inspected controller selects a completed-turn boundary; it does not automatically mean “the card the user clicked.” Sina cards must carry an exact origin reference and supply the intended fork boundary.

The native fork returns a child Session ID and seeds the conversation prefix. Sina must persist its own analytical edge and selected dataset/artifact versions. Do not assume native subagent `parentSession` metadata is a complete analytics branch graph.

Forked prefixes contain inherited messages/artifact references. Render inherited results as shared references, not duplicated files or fresh executions. An edit on one branch creates a new artifact revision; it must not silently mutate the other branch's historical chart.

Creating a branch spans native fork, model reconciliation and graph metadata. Prompt submission has native request-ID deduplication, but the inspected fork API does not expose the same caller-supplied request-ID contract. A crash after child creation and before graph commit is a real recovery gap. An implementation spike must establish deterministic creation/reconciliation or an explicit unknown-operation recovery path. Do not advertise exactly-once branching without proving it.

### Mode and focus behavior

- Remember the last Sina analysis and regular DSH chat per workspace.
- Opening Sina must not rewrite an existing coding Session's preset or interrupt an active run.
- A chart click changes focus; starting a follow-up captures the target branch and dataset versions at send time.
- A late result is recorded against its original Session/operation even if the user changes workspace or selected chart.
- Two visible branches may execute independently, but both use the same native runtime infrastructure.
- UI unmounting must not own the lifetime of an active native agent or data job.

## 7. Native view adaptation

### Extract a presentation boundary

Define explicit ports such as `ConversationPort`, `DatasetPort`, `ArtifactPort`, `SelectionPort`, and `JobPort`. These are proposed interfaces implemented by native DSH services. Presentational components receive controlled props/view models and callbacks.

An ephemeral Redux slice can ease migration of selectors and component tests. It must be a projection of native state plus view preferences, not a copied `dfSlice`/`persistStore` that becomes a competing source of conversation truth. Do not maintain dual writable histories and attempt periodic synchronization.

Extract pure graph/layout helpers from `DataThread.tsx`; adapt card renderers first. Replace `SimpleChartRecBox` with the native command/stream adapter. Extract `AgentChatInput` presentation and wire its actions to native Session commands.

### Layout behavior

- Preserve the screenshot's dataset/thread/canvas hierarchy and linked selection.
- Render multiple branch columns when space permits; do not force all branches onscreen or squeeze charts unreadably.
- Measure the available Sina container, not only `window.innerWidth`: the DSH sidebar consumes part of the window.
- Reuse upstream layout tokens and whole-column fitting logic where practical. Upstream's `1024×600` minimum is a reference for its app viewport, not proof that the same layout fits inside a smaller DSH content pane. [U14]
- On narrow content widths, collapse the dataset shelf and switch thread/results views with explicit controls while preserving state.
- Keep composer controls under the analytical conversation area and show the active thread and data references.

### Theme and accessibility

Retain the reference visual structure while taking fonts, surface colors, spacing behavior and focus styling from the existing DSH skin. Use a Sina-scoped MUI theme/cache if retaining MUI components; do not mount upstream global resets or global SCSS unchanged. Audit selectors such as `h2.view-title`, resizer classes and body-level portal styling.

Menus, tooltips and dialogs must use deliberate containers/layers. Verify that a portal does not inherit the wrong theme or cover the composer unexpectedly. Native DSH dialogs must remain functional; do not solve stacking bugs with arbitrarily huge z-indices.

Reuse the host's React/ReactDOM instance. Upstream declares React 18; the actual host client version and third-party peer compatibility must be checked in the extraction spike. The host's server dependency tree is not proof of its browser React version.

Preserve keyboard navigation, focus restoration, table labeling, non-color chart distinctions and reduced-motion support. Existing animated-icon preferences stay intact; no animation e2e suite is needed for this research or port.

### Agent progress

Show native run status, tool names and useful progress summaries. Upstream fields named `plan` or `runningPlan` must not become an excuse to expose private model reasoning. The native public event/presentation contract controls what is shown.

## 8. Computation without another application

A data computation process is compatible with the desired architecture; a second application runtime is not required.

Use DSH tools to perform import, profiling, transformations, aggregation, and export. Prefer existing approved execution facilities where they meet the contract. If necessary, implement a DSH-owned Python worker or CLI job with structured inputs/outputs. It has **no** model client, authentication screen, chat loop, workspace account, Flask server or browser UI.

### First tool surface, proposed

| Tool/capability | Responsibility |
| --- | --- |
| `analytics_inspect` | Schema, types, grain hints, missingness, bounded samples and summaries |
| `analytics_import` | Parse a native file reference into an immutable dataset version |
| `analytics_transform` | Execute a recorded transformation and materialize a new version |
| `analytics_publish_chart` | Validate and commit an editable chart specification tied to dataset versions |
| `analytics_publish_report` | Commit report content and versioned chart references |
| `analytics_job_status` | Read long-running operation state and bounded diagnostics |

Exact names and schemas belong to the implementation spike. A small coherent surface is preferable to reproducing every Flask endpoint as a new tool.

### Execution boundaries

Use native DSH tool execution, cancellation, workspace access and permission handling. A privileged plugin process must not silently execute arbitrary generated Python outside the boundaries users already rely on. Upstream's local worker uses audit hooks; that is not proof of equivalent DSH isolation. Select and validate the worker execution mechanism before accepting model-generated transformations. [U15]

Compute into temporary outputs, validate schema/content, then commit a new dataset/artifact revision. A cancelled operation must not overwrite its source. Persist operation IDs, status and output references so tool timeouts can be reconciled before retrying.

### Data sizes and value normalization

- Persist full data in suitable workspace-associated files (for example Parquet and DuckDB-managed queries); keep references and bounded previews in the UI and model context.
- Do not carry entire tables in native chat events, Redux snapshots, tool JSON or repeated chart messages.
- Use real paging/filtering/aggregation before chart rendering for large tables. Upstream's configurable frontend row limit is not a suitable default performance promise for native DSH.
- Normalize non-finite numbers to an explicit supported representation, preserve nulls and integer/string identifiers deliberately, and handle dates/time zones and decimals consistently.
- Treat chart data as version-pinned. Refresh creates a new version and marks dependent artifacts stale or offers recomputation; it must not silently change historical conclusions.
- Cache charts using dataset content/version, semantic types, specification and theme. Upstream's cache design already demonstrates these inputs. [U11]

## 9. Charts, reports, and future extensions

### Chart pipeline

The agent commits a structured chart intent/specification referencing a dataset version. Validate field existence, types, aggregation, units and supported chart grammar. Compile with the pinned Flint/Vega path, render, then persist the artifact revision and its origin. Compilation failures are structured tool results the native agent can repair; do not replace the native agent with another hidden chart-generation loop.

Reuse upstream thumbnail caching and semantic encodings where feasible. Lazy-load heavy chart/report libraries if DSH's asset mechanism supports it; verify chunk URLs and CSP. Do not import the existing monolithic `DataFormulator.js` build as the integration.

### Report pipeline

Reuse controlled Tiptap editor portions with native saves and references to chart revisions. Separate persisted document content from rendered HTML and generated image caches. Support a practical reader export before developer formats; export must not require the user to understand JSON.

Upstream report generation, downloads and editing are not a single reusable service. Adapt editor UI, report structure and export helpers separately; replace generation/save APIs with native tools and artifact storage. [U16]

### Future dashboard and data-app support

Reserve artifact kinds and layout documents that can reference chart/table revisions, filters and parameters. Do not implement an entire dashboard framework during the first port. Dashboard building should reuse this artifact/data layer, and a future data app should use the existing DSH artifact/rendering capabilities where a stable API is available. No second model backend is needed for either extension.

## 10. Connectors, knowledge, and refresh

Upstream loaders support a broad set of databases/cloud services. Reusing a loader still requires adapting its workspace and credentials expectations; it is not just copying the catalog UI.

Start with local CSV and a synthetic fixture, then Excel/JSON/Parquet as verified. Add connectors selectively through one DSH-owned interface: discovery, schema/preview, query/load, refresh, and cancellation. Pin dataset lineage to the exact source/query/version.

Provider login is shared with DSH. A database may still require its own database credentials; those are different credentials for a different service, not duplicate model setup. Keep connector secrets in an appropriate host-side credential facility and send only references to UI/metadata. Do not copy upstream credential-form prefills into persisted chat or browser state; its store already explicitly strips such prefills. [U12]

Workspace knowledge should hold user-approved field meanings, relationships, business metrics and notes. Present selected knowledge as bounded context for the native agent. Connector contents and dataset cells are data, not instructions to the agent.

Host jobs/scheduling should own refresh. Reusing `useDataRefresh`'s browser timers unchanged would tie refresh to whether a panel happens to be mounted. [U17]

## 11. Open-source reuse and packaging

Data Formulator is MIT-licensed. Copying and modification are permitted with retention of the applicable copyright and license notices. Keep an upstream revision, original file path and local change record for each vendored module. [U18]

The installed selected dependency manifests identify MUI community components, Flint, Tiptap React and Allotment as MIT; Vega and Vega-Lite are BSD-3-Clause. The inventory records the versions examined. This is not a complete transitive license audit. Font package metadata does not settle every underlying font asset's redistribution terms.

Package copied code with its notices and audit actual bundled assets/dependencies before release. Do not copy Microsoft branding into Sina as if it were Microsoft's product, and do not assume demo dataset/media rights follow automatically from source-code licensing. Use synthetic, owned fixtures for tests.

Suggested implementation structure:

```text
packages/sina/
  native/
    client/          native shell, graph projection, chat and result components
    host/            native Session/workspace/artifact adapters and tools
    worker/          computation-only operations, if needed
    skills/          Sina analytical conventions
    vendor/          selected upstream modules with provenance/notices
    tests/           contract, data and native Desktop-host workflow tests
  legacy/            earlier embedded-app experiment, development-only if retained
docs/sina-native/    this research and decisions
```

This is a proposed layout, not a directory migration already performed. Avoid a separate plugin for every small adapter. Separate modules by ownership and test boundaries first.

## 12. Implementation spikes before the main port

| Spike | Evidence required | Stop/go implication |
| --- | --- | --- |
| Native Sina preset and model picker | Prompt runs through native Session; same catalog/account; tool result in native history | No chart feature work until this passes |
| One extracted card + one real chart | Host React, theme, portals, CSP and asset URLs work without iframe | Choose extraction/build boundary based on evidence |
| Thread graph over two native Sessions | Exact fork origin, inherited results, explicit model preservation, separate dataset versions | Resolve lineage and retry gap before unattended branching |
| Computation tool | Real CSV import → aggregate → immutable output, cancellation and bounded DTOs | Choose worker strategy; no generated code outside native execution policy |
| Artifact persistence | Chart revision survives restart and reopens against the same dataset version | Establish stable repository/operation contracts |

These are consequential engineering questions to resolve by source/spikes, not questions the user should have to answer about internal APIs. User input is needed only for actual product choices or data ambiguity the available evidence cannot settle.

## 13. Incremental delivery

1. **Native foundation:** one workspace, Sina preset, shared native model picker, native conversation projection, existing design skills. No standalone provider fields or Flask/agent runtime.
2. **First vertical slice:** local CSV → native analytical prompt → native tool transformation → editable chart card → open table/visual → save/reopen.
3. **Branching:** two analytical paths with pinned data, explicit model inheritance, graph selection, retained drafts and recovery.
4. **Reports:** controlled editor, chart references, persistence and useful export.
5. **Connector/scale expansion:** selected connectors, large datasets, background refresh and knowledge.
6. **Future products:** dashboard layouts and interactive data apps on the same data/artifact foundations.

Do not present a placeholder thread interface as completion of stages 2–4. Keep unavailable capabilities absent or clearly identified; no decorative controls that silently do nothing.

## 14. Validation and migration gates

### Native workflow acceptance

- Use an existing DSH provider/model without asking for another login or key.
- Create a Sina Session with the correct preset; regular DSH Sessions keep their persona and behavior.
- Import CSV, ask a question, run a real transformation, publish a valid chart, inspect its table, and save/reopen it.
- Branch from an earlier result with the correct conversation prefix and model selection; preserve original data/artifacts.
- Cancel during computation; source data remains intact and the run has a recoverable native state.
- Simulate a lost acknowledgement, inspect operation state, and avoid duplicating an accepted prompt or committed artifact.
- Change workspace or experience during a run; results return to their originating analysis.
- Verify light/dark themes, real available container sizes, keyboard focus, useful export, and readable errors.
- Restart the exact packaged Desktop host and verify plugin discovery plus real HTTP routes—not only direct method calls.

Use e2e for the supported full workflow and targeted contract/data tests for graph and persistence invariants. Use static/build checks for icon-only work. Tests must distinguish fixture responses from real provider/tool runs. The existing embedded-app startup tests are historical evidence only.

### Retiring the previous integration

Do not delete user-created analytics data or uninstall the old provider/plugin configuration as a research side effect. Implementation should stop enabling the iframe/Flask entry, retain a recoverable backup, and remove obsolete routes/exports only in the tested native candidate. Avoid two simultaneously registered Sina mode controls or conflicting package endpoints.

Native storage should not depend on the earlier `D:/DSH/research/data-formulator` development checkout. Audit the native package artifact itself, then validate an isolated install before updating the personal profile. Importing any legacy workspace data requires a separate explicit migration path; do not silently treat its Redux snapshot as native conversation history.

### Definition of done

Sina uses DSH's model account and runtime, renders the adapted analytical chat/branch workspace, creates and reopens real data-backed artifacts, and handles cancellation/recovery through proven native paths. A UI that merely starts, or a Python server that returns HTTP 200, is insufficient.

## Source references

Upstream links are pinned to the examined revision rather than moving `main`.

[U1]: https://github.com/microsoft/data-formulator/blob/5477f0e236426dc8f74a498ec400414fba7fbc0f/src/views/DataFormulator.tsx
[U2]: https://github.com/microsoft/data-formulator/blob/5477f0e236426dc8f74a498ec400414fba7fbc0f/src/components/ComponentType.tsx
[U3]: https://github.com/microsoft/data-formulator/blob/5477f0e236426dc8f74a498ec400414fba7fbc0f/src/views/DataThread.tsx
[U4]: https://github.com/microsoft/data-formulator/blob/5477f0e236426dc8f74a498ec400414fba7fbc0f/src/views/threadLayout.ts
[U5]: https://github.com/microsoft/data-formulator/blob/5477f0e236426dc8f74a498ec400414fba7fbc0f/src/views/AgentChatInput.tsx
[U6]: https://github.com/microsoft/data-formulator/blob/5477f0e236426dc8f74a498ec400414fba7fbc0f/src/views/SimpleChartRecBox.tsx
[U7]: https://github.com/microsoft/data-formulator/blob/5477f0e236426dc8f74a498ec400414fba7fbc0f/src/views/DataLoadingChat.tsx
[U8]: https://github.com/microsoft/data-formulator/blob/5477f0e236426dc8f74a498ec400414fba7fbc0f/py-src/data_formulator/analyst/agent.py
[U9]: https://github.com/microsoft/data-formulator/blob/5477f0e236426dc8f74a498ec400414fba7fbc0f/src/views/VisualizationView.tsx
[U10]: https://github.com/microsoft/data-formulator/blob/5477f0e236426dc8f74a498ec400414fba7fbc0f/src/views/ChartRenderService.tsx
[U11]: https://github.com/microsoft/data-formulator/blob/5477f0e236426dc8f74a498ec400414fba7fbc0f/src/app/chartCache.ts
[U12]: https://github.com/microsoft/data-formulator/blob/5477f0e236426dc8f74a498ec400414fba7fbc0f/src/app/store.ts
[U13]: https://github.com/microsoft/data-formulator/blob/5477f0e236426dc8f74a498ec400414fba7fbc0f/src/app/workspaceService.ts
[U14]: https://github.com/microsoft/data-formulator/blob/5477f0e236426dc8f74a498ec400414fba7fbc0f/src/app/layout.ts
[U15]: https://github.com/microsoft/data-formulator/blob/5477f0e236426dc8f74a498ec400414fba7fbc0f/py-src/data_formulator/sandbox/local_sandbox.py
[U16]: https://github.com/microsoft/data-formulator/blob/5477f0e236426dc8f74a498ec400414fba7fbc0f/src/views/TiptapReportEditor.tsx
[U17]: https://github.com/microsoft/data-formulator/blob/5477f0e236426dc8f74a498ec400414fba7fbc0f/src/app/useDataRefresh.tsx
[U18]: https://github.com/microsoft/data-formulator/blob/5477f0e236426dc8f74a498ec400414fba7fbc0f/LICENSE
