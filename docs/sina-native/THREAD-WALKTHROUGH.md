# Sina Thread Canvas verification walkthrough

This document describes the synthetic renderer test path and the separate production host-qualification path. Use an isolated profile for the fixture; use a real authorized native session only for host qualification. Never seed synthetic events into a personal session or call a provider merely to advance the walkthrough.

## Mounted synthetic fixture (qualified 2026-11-30)

The test-only fixture mounts the actual approved Sina UI and Data Formulator renderer with deterministic synthetic events, artifacts, and parent/child relationships. It displays a persistent **SYNTHETIC FIXTURE** banner and uses an in-memory-only chart edit transport; it does not read or write DSH session logs. Run `packages/sina/Run-Sina-Canvas-Fixture.ps1` from PowerShell to prepare and open the isolated fixture. Keep that window open while testing and press Ctrl+C there to stop the host. This uses only `D:/DSH/sina-evidence/thread-canvas-fixture-20261130` and does not install into or modify the personal DSH profile.

The mounted E2E run verified legacy and v2 projection modes, the normal conversation view, unboxed spatial thread groups, pointer pan, semantic zoom, selection highlight, exact message-event ancestry, exact chart-event ancestry, child-only incomplete-history warning, artifact inspector, keyboard movement, disabled unavailable operations, all five walkthrough steps, and the existing report view. The existing message and artifact cards remain intact inside the unboxed groups. In legacy mode the spatial layout/cards remain available while v2-only exact-source controls and incomplete-history warnings remain absent. Screenshots are recorded in `packages/sina/.e2e/results/canvas-fixture-sina-mounted-synthetic-canvas-e556b8ee76bca482/attempt-1/screenshots/`.

## Current source behavior

1. Open Sina through the native DSH experience selector. The normal conversation-column view remains the default.
2. At a viewport at least 1024 CSS pixels wide, choose **Spatial view**. The same existing thread entries and Data Formulator cards move into a pannable canvas; the DSH composer remains outside the canvas. Positions are temporary and reset when leaving spatial mode.
3. Select a card to reveal its existing content and any available source details. Press **Enter** on a focused spatial card to open the details inspector. **Escape** closes the inspector before it clears selection. Navigation and layout changes must not submit a prompt or change the composer destination.
4. Choose **Conversation view** to return to the original columns. No transcript is copied and no native event is created by switching views.

The spatial canvas is opt-in and mounted-qualified against this synthetic fixture. It is not qualified against a real provider-backed session or native Agent service. Follow [THREAD-VALIDATION.md](./THREAD-VALIDATION.md) for the feature-by-feature boundary.

## Exact ancestry checks when v2 projection is explicitly qualified

The current production client deliberately does not enable v2. After a host and compatibility qualification explicitly enables the strict projection in an isolated test build, verify these cases against actual public DSH events:

1. Use a parent turn containing at least two independently sequenced messages. Select the existing card and confirm each anchor names its native session/event sequence and, for message text, its exact character range.
2. Branch at the earlier message boundary. Confirm the child points to that exact anchor, even though the visual parent card also contains later text. The display must not label the later text as inherited and must not duplicate a transcript.
3. Branch at a chart or report event. Confirm the edge targets the originating artifact card and displays artifact identity plus source session/event. Reference eligibility and native-fork eligibility must be shown separately; an unqualified fork remains unavailable.
4. Load an incomplete inherited prefix. Confirm the warning appears only on the affected child card, only while its details are selected, and that the older-history action is visible only when a real authorized loader exists. The warning must not appear in legacy mode or on sibling cards.
5. Replay the same session events and reorder parent/child arrival. Confirm stable anchors, one visual card per existing node, no duplicated inherited history, and a warning rather than a guessed boundary for missing/conflicting history.

No reference, fork, synthesis, continuation, or other mutating action should be invoked to complete these checks. The synthetic fixture qualifies renderer behavior for deterministic records only; source fixtures do not substitute for a qualified native host/provider capability.
