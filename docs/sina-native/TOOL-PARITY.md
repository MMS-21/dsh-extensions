# Analytical tool migration

Upstream reference: Microsoft Data Formulator commit `5477f0e236426dc8f74a498ec400414fba7fbc0f`, particularly `py-src/data_formulator/analyst/skills/core/tools.json` and `skill.py`. Preserve Microsoft MIT notices when copying implementation. Existing copied dashboard skills preserve their original authorship and resources.

| Upstream capability | Native owner / current state | Remaining work |
| --- | --- | --- |
| `inspect_source_data` | `sina_inspect_dataset`: native workspace/session lookup, immutable version, schema/null counts and bounded samples | Detailed descriptive statistics and broader source types; this is a behavioral adaptation, not a direct copy of the Python handler |
| Source import | `sina_import_dataset`: workspace JSON table with `columns` and `rows`; host file reference rather than model-repeated content | Reuse upstream parsers/connectors behind native references; CSV/Excel/Parquet/database parity not yet implemented |
| Deterministic transformations | `sina_aggregate_dataset`: grouped sum/mean/count into a new persisted version with input provenance | Filters, joins and broader transformations |
| `execute_python_script` | Native execution tools remain authoritative; no new Python loop | Extract upstream computation helpers behind a verified native worker boundary before claiming its scientific-library parity |
| `visualize` | `sina_visualize` persists an editable chart document and returns bounded chart data; initial native SVG renderer supports one X/Y pair | Adapt upstream semantic chart intent/Flint rendering, richer channels and chart catalog; live provider invocation still needs qualification |
| `ask_user` | Existing DSH question tool | Adapt its presentation in the branching analytical view; no second clarification trajectory |
| Report skill | Original `analysis-report-workflow` registered in Sina | Adapt upstream report editor/export and native versioned report artifacts |

The first data store is deliberately bounded: 10,000 rows, 200 columns, 8 MiB input/stored JSON and 200 aggregate groups. These are initial adapter limits, not the intended final product limits. Larger data will need the worker/query implementation before it is supported.

The native dataset tools register only in the Sina preset. Workspace identity is resolved from the executing native Session's membership, never from a model-supplied workspace ID. The current tools are exercised with fixture execution contexts; actual provider-selected tool invocation still needs the live workflow gate.

Do not import upstream Flask, provider settings, agent trajectory or workspace manager simply to call one handler. Copy reusable implementations with their necessary dependencies, replace those ownership boundaries, and verify each migrated operation against its upstream behavior.

## Native thread operations (revision 2)

The additive `sina_thread_*` tool family covers discovery, bounded public reads, latest-work resolution, focus, exact-anchor branch, reference, independent synthesis, continuation, organization and operation receipts. It is intentionally not marked as upstream parity: DSH is the authority for session history and execution, and the current Agent scope has no qualified authorized thread service. Schemas and fail-closed behavior are verified; each native capability remains gated until the host supplies trusted invocation scope, resource authorization, cancellation, user intent, and any operation-specific receipt/recovery service. The detailed operation matrix is in [TOOL-PORT-STATUS.md](../../packages/sina/TOOL-PORT-STATUS.md).

The Thread Canvas renderer reuses the pinned Data Formulator cards and graph rules. Strict native event anchors, exact branch-source links, bounded partial-history warnings, and an opt-in spatial layout are source-implemented. Legacy projection stays enabled in the shipped client until v2 migration/client qualification passes. This implementation does not add another conversation engine or imply that metadata references become future prompt context.
