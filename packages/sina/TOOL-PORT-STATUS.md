# Data Formulator tool port status

## Scope and architecture

The audit covers all 43 `tools.json` schemas and matching `skill.py` handlers in approved Microsoft Data Formulator revision `8fbe65f3e0111d94d70a0955ce0104dd3bef5ed5`. Sina remains within the native DSH chat shell and uses the active DSH session Agent, workspace identity, model route, composer, session events, and DSH executor. MIT attribution is in `UPSTREAM-LICENSE.txt`.

The available scoped agent services are `tools.get(name, agent)`, `tools.execute({calls, agent, signal})`, and `workspaceRegistry.list()` (workspace identity, path and session membership). The native UI scope adds the session event connection and workspace registry. Missing in this plugin scope are: a DSH workspace mutation service (`create/edit/move/delete` with revision and ownership checks), connector catalog/forms/credential vault/query/proposal service, session history/configuration/workflow APIs, MCP registry mutation/approval service, browser-control service, safe map/app artifact persistence and render events, and model-facing screenshot/visual inspection service. Implementing those capabilities requires host API additions or explicit scope injection; Sina does not emulate them with unrestricted filesystem, shell, browser or network access.

Python and terminal adapters dispatch only through `ctx.tools.execute` with the original live Agent and `exec.signal`. The DSH executor remains responsible for tool visibility, sandbox, approvals, permission failures and cancellation. Sina never spawns Python or a shell. Python result tables are size bounded, validated as JSON-safe rows, persisted as immutable workspace-scoped datasets with exact input-version provenance, and can be charted in the same `visualize` call. Synthetic tests verify the executor contract, immutable dataset persistence and same-session chart/table projection with a fixture executor response. A live DSH session executor was not available to this isolated test run, so real desktop Python execution and rendered live-session reopen remain unverified.

All file reads are rooted in the active DSH workspace. Dataset storage is workspace scoped; imported datasets are read-only to `sina_update_data`. Charts and reports are emitted through native session tool-result events and are displayed in Data Formulator's bundled chart/table views. No GTD data was opened or used. No upstream app replaced the DSH chat shell.

## Tool-by-tool audit

| Upstream tool | Sina/DSH disposition | Verified behavior and remaining gap |
| --- | --- | --- |
| `api_fetch` | Not registered | Needs DSH credential-aware outbound API proxy, account scope and response/file policy. |
| `propose_signin` | Not registered | Needs DSH account/OAuth vault plus native consent and sign-in continuation UI. |
| `execute_python_script` | `sina_execute_python_script` | Calls DSH `execute_python_script` through the session executor. Optional exact `inputVersions` and declared workspace CSV/TSV/JSON `inputSources` become pandas DataFrames in `sina_inputs`; exact source versions are returned and recorded on persisted derived data. Input transfer is capped at 500 KB and executor output at 1 MB. Cancellation and tool availability are forwarded by the DSH executor contract. No Data Formulator `files/`, `data/`, helpers or scratch environment is mounted. Live sandbox execution is not verified here. |
| `browser_open` | Not registered | Needs DSH browser service, tab ownership and per-site approval state. |
| `browser_read` | Not registered | Same missing browser service; no browser content is exposed to Sina. |
| `browser_eval` | Not registered | Same missing browser service; no page JavaScript execution is exposed. |
| `browser_tabs` | Not registered | Same missing browser service and session tab registry. |
| `list_connectors` | Not registered | Needs DSH connector catalog and session-visible connection registry. |
| `read_connector_form` | Not registered | Needs DSH connector form state API. |
| `list_sessions` | Not registered | DSH owns sessions, but Sina has no session search/list API in its scoped host context. |
| `propose_connection` | Not registered | Needs connector discovery, credential vault and DSH consent flow. |
| `update_connector_form` | Not registered | Needs native connector draft/revision API and credential handling. |
| `propose_workflow` | Not registered | Needs persistent workflow store, scheduler and approval lifecycle. |
| `propose_session_changes` | Not registered | Needs DSH session configuration/list mutation API and user review continuation. Native DSH session controls remain available outside Sina tools. |
| `list_mcp_servers` | Not registered | Needs DSH MCP registry access within the session permission scope. |
| `propose_mcp_changes` | Not registered | Needs MCP configuration mutation, secret protection, validation and approval continuation. |
| `write_app` | Not registered | Needs the upstream React app validation/compiler, safe workspace artifact write API and native DSH app card/view event. |
| `write_html_app` | Not registered | Needs upstream HTML validation/sanitization, safe artifact write API and native DSH app card/view event. |
| `write_map` | Not registered | Needs upstream map schema/compiler/validator and geo assets, workspace persistence and native DSH map view/card. |
| `long_response` | Native DSH assistant answer | DSH answer events carry long responses; no redundant Sina tool is registered. Upstream-specific formatting/action semantics are not identical. |
| `ask_user` | Native DSH chat interaction | Questions stay in the DSH composer/session interaction flow; upstream clarification schemas and resumable trajectories are not adapted. |
| `past_sessions` | Not registered | Needs DSH session-history search/copy API and its access policy. |
| `write_report` | `sina_write_report` | Persists Markdown with validated chart references and projects a report result in the native session. Upstream plan/replacement and richer report formats are not implemented. |
| `run_terminal` | `sina_run_terminal` | Dispatches to DSH `run_terminal` through the session executor with the live Agent and abort signal; sandbox and approvals remain DSH-owned. Depends on that tool being available in the session. |
| `start_task` | `sina_start_task` | Dispatches to DSH `start_task`; DSH task IDs and policy are preserved. Depends on that tool being available in the session. |
| `wait_tasks` | `sina_wait_tasks` | Dispatches to DSH `wait_tasks` with the supplied DSH task IDs. Depends on that tool being available in the session. |
| `stop_task` | `sina_stop_task` | Dispatches to DSH `stop_task`; cancellation is requested through DSH. Depends on that tool being available in the session. |
| `list_themes` | `sina_list_themes` | Lists the pinned Data Formulator built-in chart themes. DSH exposes no saved workspace theme registry, so user-saved theme discovery is unavailable. |
| `save_theme` | Not registered | No Data Formulator theme persistence API is exposed to Sina. |
| `visualize` | `sina_visualize` | Uses the pinned upstream chart catalog and native editable chart/table projection. Supports all 39 catalog chart types with validated chartSpec channels, aggregate/sort/scheme controls, per-chart config and built-in theme. Accepts an exact dataset version or runs Python through the DSH executor, persists a derived table, then charts that exact version. Rows, chart spec, input versions and results are workspace persisted and projected into the originating native session. Field display names are validated and saved in the artifact but are not yet applied to the bundled chart/table field labels. Charts are capped at 200 rows; Python transform is code-driven rather than upstream generated specification; connector_inputs and replace semantics are unavailable; live renderer/session reopen is not verified. |
| `create_data` | `sina_create_data` | Literal rows or Python code via DSH executor; Python receives exact versions and declared workspace file inputs in `sina_inputs`, returns a bounded DataFrame envelope, and Sina persists immutable rows with exact input versions, semantic field metadata, acquisition metadata and a stable workspace/name table identity. Workspace file inputs are limited to CSV/TSV/JSON. Upstream session scratch paths and arbitrary file formats are unavailable. |
| `update_data` | `sina_update_data` | Literal rows or Python code via DSH executor; only Sina-created derived datasets can be revised, creating a new immutable version under the same stable table identity. Imported inputs remain read-only; arbitrary upstream session table objects and scratch-backed file inputs are unavailable. |
| `create_file` | Not registered | Needs a DSH workspace write API with confined paths and session file-node events. |
| `edit_file` | Not registered | Needs DSH atomic edit/revision conflict API, file ownership and native file-node replacement events. |
| `list_files` | `sina_list_files` | Lists one directory level in the active workspace; excludes protected/internal content and external paths. |
| `read_file` | `sina_read_file` | Bounded text line reads in the active workspace. PDF/Excel decoding and session-object readers are unavailable. |
| `search` | `sina_search` | Bounded text file search in the active workspace. Does not search all table rows, session artifacts or connector catalogs. |
| `move_file` | Not registered | Needs a DSH workspace move/rename API with path confinement and file-node identity updates. |
| `delete_items` | Not registered | Needs DSH dependency graph, ownership checks, revision rules, confirmation and reversible delete API. |
| `probe_data` | Not registered | Needs connector-specific read-only query services and query capability metadata. |
| `refresh_catalog` | Not registered | Needs a DSH connector catalog refresh service. |
| `propose_data_operation` | Not registered | Needs connector materialization, review/resume events and operation persistence. |
| `view` | Not registered | No model-facing DSH visual inspection/screenshot API is exposed. Created charts and tables themselves render in the native analytical view. |

Additional native Sina tools (not upstream names): `sina_import_dataset` imports workspace CSV/TSV/JSON (100,000 rows / 32 MiB); `sina_list_datasets`, `sina_inspect_dataset`, `sina_aggregate_dataset` (sum/mean/count, up to 200 groups), and chart/report list/read tools operate on persisted workspace-scoped artifacts.

## Thread Canvas revision 2 tools and services

The scoped Sina Agent registers ten `sina_thread_*` tools with strict bounded schemas. `native/thread-service.mjs` is the fail-closed adapter boundary: it requires host-resolved workspace/analysis/principal scope, rechecks capability state per call, forwards cancellation, and never receives a raw session controller. The current agent scope has no qualified native adapter or trusted invocation-scope resolver, so the tools return typed `UNAVAILABLE` before reading or mutating a DSH session. The schema/registration tests do not claim live native access.

| Operation | Current verified behavior | Capability needed to enable it |
| --- | --- | --- |
| List/read/status/latest | Bounded reducers, response limits and replay-safe source projection are fixture-tested; tool calls stay gated | Invocation-bound membership authorization, public history/status and authoritative cross-session ordering for any global latest claim |
| Focus/reveal | Pure intent policy and acknowledgement states are fixture-tested; no UI acknowledgement is claimed | Trusted originating-view route and acknowledged, non-executing view intent |
| Branch/create/continue | Operation journal, authorization policy, and uncertain-outcome recovery are fixture-tested; no native action is dispatched | Host-issued user intent, native membership/policy, idempotency receipts, and unique recovery lookup; prompt also requires captured destination/admission receipt |
| Reference/synthesis/context | Bounded untrusted-evidence packer and digest validation are fixture-tested; no artifact is read or native context submitted | Authenticated version-addressed artifact access, native context admission and receipt; creation/fork gates for synthesis |
| Organize/view | Local spatial movement works in memory; store contract has principal-scoped CAS | Trusted user/view principal plus activated canonical compatibility writer; without it, positions remain temporary |

The approved Data Formulator renderer source keeps legacy projection enabled by default. Exact message/artifact anchors and localized history warnings exist in the explicit v2 projection, but the production client does not enable v2 while host capabilities and migration activation remain unqualified. Current test/build and mounted-host limitations are recorded in [THREAD-VALIDATION.md](../../docs/sina-native/THREAD-VALIDATION.md).

## Verification

- Focused synthetic tests (`node --test tests/native-tools.test.mjs tests/dsh-formulator-projection.test.mjs tests/dsh-thread-projection.test.mjs tests/approved-artifacts.test.mjs`): **25 passed, 0 failed**. The executor response is a fixture; live DSH sandbox execution and a live rendered/reopened DSH session were not invoked. Verified path is the executor contract → immutable derived dataset → catalog chart specification → native session thread projection with table preview, using synthetic fixture output. Additional tests cover exact input version snapshots, error forwarding, active abort forwarding, 500 KB input and 1 MB result limits, and persisted chart reopen.
- Required `npm run build`: **passed** against approved revision `8fbe65f3e0111d94d70a0955ce0104dd3bef5ed5`. Upstream warnings remain: direct `eval` in `src/app/utils.tsx` and CommonJS output with `import.meta` in `WorkspacePdfPreview.tsx`.
- Full suite, e2e, computer-use and installed-profile tests were not run for this task.
- No DSH installation files or install scripts were touched.

