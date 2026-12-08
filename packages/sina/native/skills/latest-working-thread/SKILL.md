---
name: latest-working-thread
description: Identify the latest actual working thread, distinguish it from the selected thread, and highlight, reference, inspect or continue it using verified native state.
---

# Latest working thread

## Capability-aware use

Check the tools actually available in this Sina host before following this workflow. Thread tools are registered as typed capability-gated endpoints, but this host has not qualified the required services; cross-session latest work, bounded thread reads and acknowledged focus return `UNAVAILABLE` without native access. Do not substitute selected thread, timestamps, layout or replay order, and never claim that a thread was highlighted. Ask the user to select the intended session through the established native DSH UI, or report that latest-work resolution is unavailable.

Use when the user says “last thread”, “what were we working on”, “show the latest working thread”, “use the last result”, “continue where we left off”, or similar.

## Resolve the intent

- Working now: `sina_thread_latest` with `kind: working`; prefer active native work, explicitly label fallback to latest work.
- Most recent meaningful work: `kind: latest_work`.
- Last successful result: `kind: latest_completed`. Exclude cancelled, failed and unknown turns.
- Currently selected/focused is not necessarily latest. Do not infer recency from title, layout, click, replay order or per-session sequence across sessions.

## Procedure

1. Call `sina_thread_latest` and examine evidence, status, completeness, freshness and candidates. If cross-session ordering is not known, say so; do not turn last-observed into latest actual work. If multiple sessions are working, identify the chosen one and other active candidates when useful.
2. For “show/highlight”, call `sina_thread_focus` with `highlight` or `reveal`; acknowledge only the actual UI receipt. Do not change the conversation destination or start work. No active view is not a success.
3. For “what did we do”, call `sina_thread_read` on the resolved handle and summarize the last public work with exact anchors. Be explicit about queued, awaiting-user, running, failed, or incomplete work.
4. For “use the last result”, inspect the exact anchor, use `sina_thread_reference` preview/attach for a pinned source if appropriate, and use existing Sina dataset/chart/report read tools for exact versions. For the current turn, consume the validated tool result as evidence. Do not copy full conversation logs or automatically refresh changed sources.
5. For “continue”, confirm a specific native destination from resolved evidence. If it is the current session, answer in the ordinary conversation; never self-prompt. For another session, only call `sina_thread_continue` for an explicit authorized user instruction with captured target, content and request ID; respect native queue/approval policy. If the request is only to reopen, reveal instead. If cross-thread prompt capability is unavailable, direct the user to the established native session UI.
6. For “compare the last threads”, list/read exact sources and use the context synthesis skill. Do not silently merge histories.

## Completion

State which thread was resolved, whether it is working or completed, which result or anchor was used, and what actually happened. If no reliable latest result is established, give the candidates or limitation. Never invent a highlight or launch work without user intent. Do not use raw session logs, hidden messages or credentials as evidence.
