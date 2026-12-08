# Sina — native DSH analytics

Sina is a scoped analytics preset inside the native DSH chat shell. DSH keeps its composer, session controls, workspace identity, model route and session events. Sina does not mount Data Formulator's full application over the chat.

Sina imports workspace CSV, TSV and JSON files; inspects and aggregates versioned datasets; runs Python through DSH's session-scoped executor; persists derived tables; and projects editable charts, data tables and Markdown reports into the active DSH session. Python and terminal work are dispatched through DSH's canonical executor with the live Agent and cancellation signal, so DSH retains its sandbox and approval policy. Sina does not launch a Python or shell process from the plugin host.

The revision 2 Thread Canvas source now reuses the existing Data Formulator cards for exact native message/artifact anchors and an opt-in spatial layout. Legacy projection stays the default. Thread agent operations remain capability-gated and return `UNAVAILABLE` until DSH supplies an invocation-bound authorized service; spatial positions are temporary until a trusted per-user view identity is available. See [thread validation](../../docs/sina-native/THREAD-VALIDATION.md), [walkthrough](../../docs/sina-native/THREAD-WALKTHROUGH.md), and [current capability evidence](../../docs/sina-native/THREAD-CAPABILITIES.md).

Python transformations can receive up to 20 exact dataset versions or declared workspace CSV/TSV/JSON inputs in pandas DataFrames in `sina_inputs`. `sina_visualize` can execute a transform, persist its immutable derived dataset, and attach a catalog-backed editable chart to the same session result. Sina ships the pinned upstream chart catalog and built-in themes; charts currently use at most 200 rows. Input transfer is capped at 500 KB and executor output at 1 MB. Dataset versions are immutable and workspace scoped; imported source datasets cannot be revised by Sina. See [TOOL-PORT-STATUS.md](./TOOL-PORT-STATUS.md) for the upstream tool-by-tool coverage and limitations.

## Build

Use Microsoft Data Formulator revision `8fbe65f3e0111d94d70a0955ce0104dd3bef5ed5` with its locked dependencies already installed. Set `SINA_UPSTREAM_SOURCE` to that checkout, then run:

```powershell
npm run build
```

This creates a source candidate with the approved upstream interface and scoped assets. It does not install or update DSH. The current build has two upstream warnings: direct `eval` in `src/app/utils.tsx`, and CommonJS output with `import.meta` in `WorkspacePdfPreview.tsx`.

## Focused verification

```powershell
node --test tests/native-tools.test.mjs
```

The focused tool tests use temporary synthetic fixtures. The Python bridge test verifies DSH executor dispatch, persistence, and same-session chart/table projection using a synthetic executor response; it does not invoke a live desktop Python sandbox or verify a live rendered DSH session. Full coverage and unimplemented dependencies are listed in [TOOL-PORT-STATUS.md](./TOOL-PORT-STATUS.md).

Microsoft's upstream MIT license is included in `UPSTREAM-LICENSE.txt`.
