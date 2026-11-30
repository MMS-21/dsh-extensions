# Component adaptation map

Read with [RESEARCH.md](./RESEARCH.md). Revision: `5477f0e236426dc8f74a498ec400414fba7fbc0f` of [Data Formulator](https://github.com/microsoft/data-formulator/tree/5477f0e236426dc8f74a498ec400414fba7fbc0f).

“Reuse” means copy with upstream notices or consume the independent library. It does not mean the unmodified file is guaranteed to run inside DSH. Effort bands describe coupling, not time estimates.

| Upstream source | Useful behavior | Current coupling | Native adaptation | Coupling/effort |
| --- | --- | --- | --- | --- |
| `src/views/DataFormulator.tsx` | Pane composition, selected canvas, dataset/thread/report arrangement | Redux, models, identity, workspace APIs, refresh hooks | Reference layout; build a native Sina root with DSH ports | High; do not copy the root wholesale |
| `src/views/DataThread.tsx` | Multi-column analytical history, selected-card navigation, branch placement | Tables/triggers, text turns, drafts, Redux actions, global focus | Extract graph/layout and rendering helpers; feed a native Session/artifact projection | High; central extraction |
| `src/views/DataThreadCards.tsx` | Chart/trigger/table cards and reference chips | MUI, tokens, chart/encoding children | Controlled cards receiving artifact references and callbacks | Medium |
| `src/views/threadLayout.ts` | Whole-column width and fitting helpers | `app/layout.ts` | Preserve math; drive with Sina content-container width | Low–medium |
| `src/app/layout.ts` + `LayoutProvider.tsx` | Density scales and container-aware layout | Upstream CSS/layout conventions | Scoped layout provider; reconcile with DSH sidebar and responsive view modes | Medium |
| `src/app/tokens.ts` | Consistent radius, border, spacing and motion vocabulary | MUI style types and light-theme-oriented values | Map to native DSH theme; preserve analytical visual hierarchy | Medium |
| `src/views/AgentChatInput.tsx` | Controlled analytical composer, attachments, stop/progress affordances | MUI, visual helper components, parent-owned state | Reuse presentation; send through native Session/attachment APIs; add native model-picker slot | Medium |
| `src/views/SimpleChartRecBox.tsx` | Contextual follow-up presentation, result selection | Native-to-upstream agent orchestration, network streams, model and Redux state | Extract view fragments only; replace orchestration with DSH Agent execution | High; do not retain the runtime |
| `src/views/DataLoadingChat.tsx` | Data discovery chat, attachment chips, clarifications/load-plan display | Separate data-loading API, stream controller, scratch uploads, identity | Reuse message/form presentation, mapping outcomes to the same Sina Session | High |
| `src/views/DataSourceSidebar.tsx` | Dataset/catalog tree, loaded state, preview affordances | Connector APIs, secrets forms, workspace identity and Redux | Native workspace-scoped data shelf backed by DatasetPort/ConnectorPort | High |
| `src/components/VirtualizedCatalogTree.tsx` | Large hierarchical source trees | Its own props and rendering dependencies | Evaluate as a controlled tree; replace callbacks and selection IDs | Medium; inspect full dependency graph during port |
| `src/views/VisualizationView.tsx` | Selected result canvas, tabs, code/table/chart views and chart editor | Redux, restyling API, exports, global configuration | Separate chart editor/view from command handlers; use ArtifactPort and DatasetPort | High |
| `src/views/EncodingBox.tsx` | Field-to-channel bindings and per-channel controls | Chart/table lookup, Redux dispatch and upstream types | Controlled encoding edits to a versioned native chart document | Medium–high |
| `src/views/EncodingShelfThread.tsx` + `EncodingShelfCard.tsx` | Compact visual previews and selection | Redux thumbnails, field concepts and chart/table identity | Read-only normalized projection and artifact-selection callbacks | Medium |
| `src/components/ChartTemplates.tsx` | Chart catalog, icons and semantic channels | Flint template exports and chart icon assets | Reuse with pinned Flint; retain notices for copied assets | Low–medium |
| `flint-chart` package | Semantic chart specifications and engine compilation | Data/field typing and backend-specific adapters | Prefer independent library API; initially ship the verified Vega-Lite path | Medium; grammar and compatibility validation required |
| `src/views/ChartRenderService.tsx` | Queued headless renders, thumbnail/full cache reuse | Redux selectors, upstream utilities and tables | Extract render/cache service accepting explicit data/spec/theme inputs | Medium–high |
| `src/app/chartCache.ts` | Deterministic cache key and image retrieval | Browser caches, chart/view semantics | Reuse key inputs; include native dataset/artifact revisions; clear only affected entries | Low–medium |
| `src/app/chartRecommendation.ts` | Semantic field/encoding recommendation logic | Upstream Chart/Field/Table shapes | Translate native schema to a small compatibility model or extract pure logic | Medium |
| `src/app/restyle.ts` | Chart style variants and embedded data preparation | Upstream chart/data types and rendering helpers | Retain manual style logic; native agent owns requested AI restyling | Medium–high |
| `src/app/utils.tsx` | Chart assembly, trigger traversal, data preparation | Also contains network URL, identity and other app helpers | Extract only the required pure functions with explicit dependencies | High if imported whole; do not import it wholesale |
| `src/views/SelectableDataGrid.tsx` | Virtual paging, column formatting, sample/table views | Native-to-upstream fetch/export calls, field semantics from Redux | Inject a paging/filter/export provider backed by dataset versions | Medium–high |
| `src/views/ReportView.tsx` | Report selection, read/edit state, chart embeds and download controls | Redux reports, active model, cache, generation/export logic | Native artifact container; reuse view pieces and export helpers separately | High |
| `src/views/TiptapReportEditor.tsx` | Controlled rich report editor and inline chart images | MUI/Tiptap, layout, i18n, visual helpers | Strong reuse candidate: `content`, `onUpdate`, `resolveChartImage`, generation status | Medium |
| `src/components/ComponentType.tsx` | Analytical artifact concepts and source references | Upstream legacy/current types mixed together | Use as mapping reference; define smaller native contracts rather than duplicating all types | Medium–high |
| `src/app/tableResolution.ts` + `inputTablePreviewCache.ts` | Metadata/full-data separation and bounded previews | Upstream table types | Adapt reference semantics and preview strategy | Medium |
| `src/data/utils.ts` and related type/coercion helpers | Type inference, parsing and normalization | Browser/format-specific libraries and upstream types | Reuse only validated format utilities; centralize host/worker normalization contracts | Medium |
| `src/app/dfSlice.tsx` | Many useful state transition cases | Conversation, identity, models, workspace, runs and artifacts in one slice | Reference cases/tests; native durable owners plus small ephemeral UI projection | High; not a second authoritative store |
| `src/app/store.ts` + `workspaceDB.ts` | Recovery and metadata lessons | Redux Persist, localForage/IndexedDB | Do not retain as independent native conversation/workspace persistence | Replace |
| `src/app/workspaceService.ts` | Save/list/load/import/export behavior to preserve | Flask API and upstream workspace format | Implement those capabilities on native data/artifact storage | Replace service; retain behavior and relevant tests |
| `src/app/useDataRefresh.tsx` | Refresh semantics and invalidation concerns | Browser timers, upstream APIs, Redux | Host-owned job/refresh scheduling; view subscribes to results | Replace ownership |
| `src/app/App.tsx`, identity/auth/OIDC modules, `ModelSelectionDialog.tsx` | Standalone app shell/login/model configuration | Upstream account and provider lifecycle | Omit; DSH owns these responsibilities | Remove from native dependency graph |
| `py-src/data_formulator/analyst/agent.py` | Analytical action/skill design reference | Python LLM loop, its own trajectory and pause/resume semantics | Translate relevant instructions/action schemas to native DSH skills/tools | Do not port the second loop |
| `analyst/skills/core`, `data-loading`, `report` | Analytical conventions and operation semantics | SkillContext, upstream runtime and action events | Adapt selected instructions and computation helpers; retain notices | Medium–high |
| `py-src/data_formulator/agents/client_utils.py` + model registry | Provider adaptation for standalone DF | LiteLLM, keys/endpoints and its parameter handling | Omit; native DSH adapters remain authoritative | Remove from native dependency graph |
| Flask `app.py`, agent/model/auth/session routes | Standalone web hosting and APIs | The entire upstream application | Omit; native services/tools own the replacement capabilities | Remove |
| `datalake/workspace.py`, parquet utilities and metadata helpers | Table files, schema summaries and content handling | Upstream paths, identity, workspace YAML, locking and lifecycle | Extract narrowly into computation/data helpers with native workspace references | High; avoid importing its workspace manager wholesale |
| `data_loader/*` | Source-specific connectors and guide material | Driver dependencies, workspace/cache and credential assumptions | Add selected adapters behind DSH-owned connector tools | High per connector; feature parity is staged |
| `sandbox/local_sandbox.py` and Docker implementation | Cancellation/pooling/execution design reference | Upstream execution boundary and assumptions | Select an execution approach compatible with native DSH policy; do not equate audit hooks with host sandboxing | Requires a proof spike |

## Suggested extraction order

1. Controlled input/card primitives and one chart template/render path.
2. Dataset preview, selected artifact canvas and native Session event projection.
3. Thread graph layout over actual native branches.
4. Controlled report editor and native artifact persistence.
5. Connectors, refresh, richer chart styles and large-data behavior.

The first runnable extraction must demonstrate the host React/module/theme boundary and one native provider-backed analytical action. Do not spend weeks porting every menu before proving that seam.

## Dependency boundaries to enforce

- Presentation must not import `App.tsx`, `store.ts`, `workspaceService.ts`, the upstream model dialog, auth modules, or network URL helpers transitively.
- Reusable pure logic must not obtain a global store or silently fetch data.
- The browser must not own model credentials, dataset files or agent job lifetime.
- Report/chart image references must resolve through the native artifact/data layer, not the previous Flask origin.
- Rendering libraries must use bounded data and explicit theme/version inputs.
- Standalone demos, media, sample sessions and all connector drivers are not necessary to prove the first vertical slice.

Preserve or adapt relevant upstream tests: layout, type inference, table resolution/preview caching, clarification behavior, safe cell rendering, data-operation/load-plan cards, and workspace behavior. Authentication tests remain upstream tests, not tests for a new Sina login screen.
