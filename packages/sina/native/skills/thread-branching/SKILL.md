---
name: thread-branching
description: Create native DSH branches at exact eligible message or result boundaries and recover safely from uncertain fork outcomes.
---

# Thread branching

## Capability-aware use

Check the tools actually available in this Sina host before following this workflow. Thread tools are registered as typed capability-gated endpoints, but agent-scoped fork and operation-recovery services remain unverified and return `UNAVAILABLE`. Agent-driven branching is unavailable; do not simulate a fork, retry an uncertain operation, imply that the renderer's visual source link authorizes a native fork, or claim that a fork happened. The existing visible DSH branch action may be used only when the user initiates it and DSH exposes that exact action.

Use when the user asks to explore an alternative, branch from a result, split a conversation, or start a parallel approach sharing earlier context.

1. Resolve the source session with `sina_thread_list`/`sina_thread_read`; identify the exact public message/result anchor, event sequence and eligible boundary. A result anchor must include the completed result, not merely the tool invocation. If host cannot fork at requested boundary, explain the nearest eligible choice and obtain selection if it changes inherited context. Do not silently substitute.
2. Use `sina_thread_branch` with exact source, title if useful, request ID and expected graph revision. It must use authorized native DSH fork and preserve workspace, preset and effective model. No automatic prompt execution. Keep original history/artifacts unchanged; shared inherited history is rendered once.
3. If operation returns unknown/pending, use `sina_thread_operation` to reconcile; never repeat the fork automatically. A native child with failed graph link is a recoverable orphan, not a reason to create another child. If conflict, refresh state and reconcile; only repeat a metadata operation if proven safe.
4. If the user explicitly asks to run in the new thread, invoke supported native admission only with captured destination, references and stable request identity. Otherwise reveal or report the branch, then let the user choose what to do next.

Branching is not synthesis: use a new independently created session with selected reference context for multiple source threads. Never invent a native multi-parent fork. If native host access is missing, report the limitation and retain established user-initiated branch behavior. Do not bypass DSH policy, scrape logs or spawn a replacement agent.
