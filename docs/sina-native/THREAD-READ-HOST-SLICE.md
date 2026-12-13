# DSH host contribution: authorized Agent thread reads

Refs #66. This is the read-only first slice of [THREAD-HOST-CHANGE.md](THREAD-HOST-CHANGE.md), not an implemented capability. Reviewed upstream at `bb6cdc38265d7e445b9ae6e18ff025cc918a9b87`; installed DSH `0.2.2-rc.5` still fails the invocation-facade probe.

## Bind the caller before tool dispatch

1. **Prompt admission:** in [`session-controller/src/index.ts`](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/packages/api/session-controller/src/index.ts#L287-L305), distinguish an authenticated owner from missing invocation before `principalOf()` normalizes them. Bind trusted admission to the accepted request. Do not infer owner from an absent `principal` in stored message provenance. Do not add credentials to a transcript or model arguments.
2. **Model step:** at the [`agent-loop` inbox claim](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/packages/core/agent-loop/src/agent.ts#L290-L311), associate the actual claimed input with its session, turn and step, before synthetic context is added. Carry that binding across direct continuation steps only while it remains unambiguous. A new or mixed-principal steering batch invalidates it; the latest stored message is not an authorization source. Missing provenance after process restart fails closed in this slice.
3. **Tool lifetime:** the [`tools` pipeline](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/packages/core/tools/src/pipeline.ts#L234-L245) already creates an opaque execution token. Bind the admitted step to the exact active `ToolRunContext`; reject tokens that are unknown, expired, cancelled, or presented from a different scope. Retire the binding on settlement, disposal, or cancellation. The existing `ToolStep` declaration snapshot is not authorization.

## Host interface

Inject a narrow Agent-scoped service the Sina preset can optionally consume. Bind its methods server-side to the live execution; return typed `UNAVAILABLE` when no qualifying binding exists. The first release exposes only:

- **List:** bounded paginated summaries for permitted sessions in the origin workspace.
- **Read:** bounded public conversation events for a requested target with native sequence IDs. Filter internal messages, reasoning and raw tool records host-side, before returning data.

Derive source session and workspace from the host-issued calling context, never from model arguments. Check current workspace membership and target authorization at every request and page boundary. Bind cursors to the invocation, target and read cut; reject replay against another target or invocation. Check cancellation and authorization again before releasing results after a pending read. Agent tools must not get a raw `sessionController` or reuse the owner-only browser Fetch route as a substitute.

First slice: explicitly authenticated desktop owner, same workspace, direct model tools only. No remote viewers, replay, retry, background jobs, subagents, nested program dispatch, or mutations. Focus and latest remain independent capabilities. Do not enable the Sina manifest until a packaged host passes the qualification matrix.

## Qualification matrix

| Case | Required result |
|---|---|
| Direct owner prompt queues behind another prompt | Each tool call gets the matching claimed step; never the latest submitted identity |
| No RPC identity, replay, retry, nested tool, or subagent | No usable binding; `UNAVAILABLE` |
| Foreign workspace or duplicate origin membership | Denied without returning data |
| Mixed or unqualified steering into active work | No usable binding for the affected step |
| Public history with private events | Stable sequence order and cursors; private events excluded |
| Membership revoked between pages or during read | Denied; no stale page returned |
| Cancellation, tool settlement, or wrong-scope token | No read or result release |

Host tests should cover admission and step-to-call propagation as well as negative cases; Sina then verifies same-workspace allowed and cross-workspace denied in an isolated packaged DSH run. A source review or fixture alone does not qualify the installed host.

## Local implementation checkpoint

Host branch `sina/owner-prompt-provenance`, commit `cec973e7ee5d4b9e4954b14d05ea1495ced1ad70` (not published upstream), implements admission and initial step association only. The controller checks the live RPC peer for an explicit owner before recording an in-process admission. The admission is scoped to the exact Session and message ID, single-use, time-limited, and not serialized. The model loop associates it with the initial tool declaration snapshot only when the accepted decision still starts with the claimed message and carries no further user or retry inputs. This association is **not an access grant**.

Verification on Node 24.14.0: `node --disable-warning=ExperimentalWarning --test packages/core/agent/tests/owner-prompt-provenance.spec.ts` passed 2/2 (distinct queued messages, single use, wrong session, mixed claims and dropped admission). Changed host sources parsed and `git diff --check` passed. Full host typecheck/build and packaged integration are not yet qualified; the sparse checkout lacks workspace dependencies and the local Node version is below the upstream engine requirement. No installed host was modified.

Second host commit `e802efaa260ef186654dbb228359e235bde0cd89` binds the proven model step to a lease for the exact tool execution object and token. The pipeline starts the lease immediately before a qualifying direct tool body and clears it on exit. Expiry and cancellation invalidate lookups before the body settles; nested executions and missing step provenance are excluded. The two lease tests and the two initial provenance tests passed together on Node 24.14.0. `node --check` and `git diff --check` passed. This tests the local lease logic, not the full host dispatch path or cross-workspace authorization.

Third host commit `17f21bb7311fd1c572aaedd92a8e830350fce703` adds the public event projection for the read service. It accepts append events only, returns attributed user text and settled assistant text with native sequence IDs, and drops internal prompts, reasoning, raw tool records and explicitly private content. Each message is bounded and indicates truncation. All six focused tests passed on the host-pinned Node 24.22.3. This projection is not yet exposed by a service.

Host qualification setup: Node 24.22.3 and pnpm 11.28.5 were verified via npm-provided executables, without modifying the installed runtime. A separate full-source qualification checkout for `e802efaa` was started for the frozen workspace install and DSH inbox tests.

Host commits `ff905867435bc97afb73fff6041186a918dc58aa` and `a51db81d2b4924c57c1d30814e47f375a169ad51` add the first host-only `listAuthorizedThreads` and `readPublicThread` methods. They derive origin from the leased tool body, enforce unique workspace membership, exclude archived sessions, bind opaque cursors to the call and target, and recheck membership and cancellation after I/O. No Remote endpoint or Sina capability was enabled.

Eight focused tests passed on pinned Node, including foreign reads, copied/wrong-target cursors, revocation and cancellation. The four affected host projects passed targeted `tsc-compat -b` on `a51db81d`. Frozen dependency installation and both DSH inbox suites passed after explicitly including the Typert generator in the filtered install (15 Vitest tests on `a51db81d`). Both earlier Vitest attempts stopped before running tests because `@jridgewell/gen-mapping` was missing; changing the config loader alone did not fix it. These are not a packaged DSH qualification. Next: verify the combined host and Sina changes in a packaged run.

Host commit `a1eed02174c15290ebabd5463a5e15645c11475d` publishes the frozen `ownerThreadReadsV1` facade only when the Session Controller's `ownerThreadReads` setting is enabled (default off). The Sina integration in #77 passes the original execution object to that facade. Neither operation is a Remote endpoint; other capabilities remain gated. V1 returns only the first bounded page and a `hasMore` flag: a cursor attached to a tool body's lifetime is not valid in a later model call. The host Session Controller typecheck passed and Sina's suite passed 189 tests. Host commit `bce4eddc` adds a source integration test through the real Agent loop, inbox, native tool registry and dispatch pipeline with a mock model and seeded owner admission. The initiator suite passed 7/7: the admitted message produced a live owner proof, the unqualified message did not, and neither completed call retained proof. A packaged run must still verify facade discovery, authenticated RPC admission and allowed/denied Sina reads before installing or enabling this option.
