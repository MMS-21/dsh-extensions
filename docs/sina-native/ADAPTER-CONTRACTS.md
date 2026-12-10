# Proposed native adapter contracts

These are design boundaries, not methods that already exist in DSH. The native APIs established by source are listed separately in [HOST-CAPABILITIES.md](./HOST-CAPABILITIES.md).

Revision 2 adds `packages/sina/native/thread-service.mjs` as an internal fail-closed facade matching these boundaries. It is not a host service and it does not wrap raw `sessionController` methods. In the current verified Agent scope, the host provides no trusted invocation resolver or authorized thread adapter, so each dependent operation remains unavailable. The exact host extension and source evidence are in [THREAD-CAPABILITIES.md](./THREAD-CAPABILITIES.md).

## 1. Conversation adapter

The browser presentation needs capabilities to list/create/resume a Sina analysis, submit native content, subscribe to a Session's public state/events, fork at a known event boundary, select a model, and cancel/steer/queue.

Implement these by consuming existing `session/*`, native workspace and Agent-preset services. Do not introduce another `sina/chat` endpoint that runs its own LLM loop. The composer can be visually adapted from Data Formulator while remaining a client of ordinary DSH Sessions.

Every Agent-facing read must receive immutable host-resolved workspace, analysis, session membership, authenticated principal and cancellation scope. Recheck per-session/artifact authorization inside the host adapter on every request. Visibility of an injected controller method does not confer its Typert authorization; Sina must not call raw controller methods directly. Mutations additionally require host-issued user intent and durable native receipts/recovery lookup. Until that host contract exists, the strict tool schemas are unavailable stubs, not a simulated thread API.

| Data Formulator concept | Native replacement |
| --- | --- |
| Conversation/interaction entry | Native user/assistant/tool events projected into a thread item |
| Backend trajectory and clarification continuation | Native Agent state plus native question/answer flow |
| Active model with endpoint/key | Native Session selection and model catalog; no secret fields |
| Agent synthesis stream | Native event/projection observations |
| Stop generation | Native `session/cancel`, with tool/worker cancellation propagated |
| Upstream chat attachments and scratch URLs | Native attachment receipts and workspace/data references |
| Ask from a focused chart | Prompt associated with captured Session ID, artifact revision and dataset versions |

Submission must capture the destination before awaiting uploads or model checks. The user moving to another chart/workspace cannot redirect an in-flight message. Use one native prompt request ID through retries. An accepted-but-unacknowledged request is reconciled, not submitted as a different message.

## 2. Analytical graph projection

The visible graph is built from:

1. Native Session events and inherited-prefix boundaries.
2. Sina's grouping and fork-edge metadata.
3. Dataset derivation links.
4. Artifact origins and revision links.

Suggested view items are `user-message`, `assistant-message`, `tool-progress`, `question`, `table-reference`, `chart-reference`, `report-reference`, and `failure`. These are presentation categories, not new competing chat events.

Each artifact card needs a stable key, originating Session/event, artifact revision, and any dataset versions it uses. Its label or thumbnail is not its identity. A conversation fork should not copy chart files merely because the inherited event appears again.

Distinguish the event that initiated an operation from the completed result boundary used for branching. At tool execution time the eventual result event sequence may not exist yet. Commit with the known Session/tool-call identity, then resolve its result boundary from the native log/projection. A running provisional card must not pretend to be a completed fork point. A branch from a chart must include or explicitly supply the chart result context, not cut the history before its tool result.

The upstream graph contains useful layout/rendering logic, but its table IDs and `parentNodeId` chains must be translated to this model. Do not recreate parenthood by matching message text, card titles, creation time alone, or array positions that change after replay.

Before any table exists, the user still talks to the same native Sina Session. Importing the first dataset adds a dataset artifact/reference to that conversation. Preserve the landing/data-discovery chat as the analysis thread develops; do not silently start a second conversation when moving from discovery to charting.

## 3. Dataset adapter

Presentation-facing functions should cover:

- List dataset descriptors for the active analysis/workspace.
- Import from a native file/source reference.
- Inspect schema, units, samples, row count, quality summaries and content hash.
- Read bounded pages or a bounded aggregate with explicit sort/filter semantics.
- Start a transformation that produces a new dataset version.
- Read/cancel a job and resolve resulting references.

The storage key is a dataset/version identity, not a browser URL or mutable file display name. Content hash can support caching, but identical bytes with different parsing options may have different meaning; include parse/schema options in import identity.

Table rows are not embedded in the analytics branch record. DSH's model context gets concise schema/statistics/sample evidence and stable references. JSON DTOs must have deliberately normalized null, date/time, decimal, large-integer and non-finite-number behavior.

The first import/transformation implementation should be deterministic and small. Adopt selected upstream file/parquet helpers only after replacing implicit workspace/global access with explicit references.

## 4. Chart and report adapter

Persist an editable semantic chart document, not only rendered pixels or a Vega screenshot. A compatible subset of Data Formulator's `chartType`, `encodingMap`, `config`, style variants and semantic metadata can reduce editor adaptation effort. Store native dataset versions and artifact origin separately.

The upstream model-facing `visualize` schema uses a `chart_type`/`encodings` intent, while its frontend uses a `Chart`/`encodingMap` representation. Select one native canonical document and implement a tested conversion seam. Do not treat these two shapes, or a compiled Vega-Lite spec, as interchangeable JSON.

The render pipeline accepts that document plus bounded data and a theme, and returns image/vector outputs and a validated diagnostic. Model calls are unnecessary for manual encoding/axis/style edits. A requested AI restyle is an ordinary native Sina prompt/tool run.

Report content references chart revisions rather than only ephemeral `blob:` images. Adapt Tiptap's controlled `content`/`onUpdate` interface and `resolveChartImage` callback to native artifact access. Persist generated narrative and user edits according to a revision policy so a late generation event cannot overwrite a newer manual edit.

Prefer useful export actions: data as CSV/Excel where supported, charts as SVG/PNG, and reader-ready report formats. Developer JSON remains an advanced option; it is not the required path for ordinary users.

## 5. Job and operation adapter

Long operations need a durable operation ID, originating workspace/analysis/Session, input versions, current phase, bounded diagnostics and output references. Suggested phases are `queued`, `running`, `awaiting-user`, `succeeded`, `failed`, `cancelled` and `unknown`.

- Native tools own the execution and policy boundary.
- Worker execution has no provider credentials or hidden agent loop.
- Output is staged, validated, then committed as a new revision.
- The UI observes state; closing its panel does not delete or restart the job.
- A timeout is an observation failure until job state is reconciled.
- Background computation should not require an enormous tool call or repeated model-generated polling prose. Use job references/native events and completion handling appropriate to the native runtime.

The operation journal does not by itself make writes across Session logs, metadata and dataset files atomic. Prove each recovery boundary and document the remaining unknown states. The branch-creation transaction is an explicit spike, not an exactly-once promise.

## 6. Questions, credentials and connectors

Adapt the visual clarification card to DSH's native ask-user mechanism. Store the answer once in the native conversation. Do not keep a second Python `pendingClarification.trajectory` that has to be resumed separately.

Model credentials are already owned by DSH. Connector credentials, if required for a particular database/service, use host-side credential references and the appropriate secure input flow. Do not introduce an upstream model settings screen merely to use Sina, and do not persist connector form secrets in graph state.

## 7. UI and persistence adapter

Keep UI state scoped by workspace/analysis and retain unsent drafts through view changes. A small view store may contain selection, panel geometry, scroll positions and normalized render items. It must not become an alternate model conversation log or a full browser copy of dataset files.

Every asynchronous update carries its original identity. Out-of-order results, cancelled requests and changed focus must be distinguishable. Renderer cache keys include artifact/data revisions and theme; changing a chart label alone should not trigger a dataset re-import or a new model run.

## 8. New RPC only where needed

Data/artifact/job capabilities may need new host services. Prefer generated native Typert metadata when the supported SDK toolchain provides it. Otherwise use shared, explicitly tested factory-based codecs, with JSON-safe outputs, exported host reflection and real profile discovery tests. Do not repeat the unsupported `schema.parse`-only strict result descriptor.

The conversation/model path should remain native DSH API consumption. Removing the old application means there should be no generic `start Flask` endpoint or separately configured analytics origin to recover before a user can talk to Sina.

## 9. Required dependency-direction checks

Before shipping, verify that the native browser graph does not pull in upstream standalone auth, model settings, persisted app store or agent API URL modules. Verify that computation-only Python code does not transitively import the Flask app, LiteLLM client or AnalystAgent loop. Keep compatibility adapters explicit and small enough to audit.

These checks supplement, but do not replace, the native provider-backed workflow acceptance tests.
