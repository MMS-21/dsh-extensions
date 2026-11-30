# Verification — 2026-11-25

Build and JavaScript syntax checks passed. Three Node tests cover draft append/focus, busy/missing composers, source deduplication, exclusion of code/image/credential URLs and balanced URL parentheses.

The e2e MCP server exercised the actual Footer component and motion helper in an isolated React browser fixture. Service boundaries and the visible answer's Markdown parser are substitutes. Nine final assertions passed: sources present, disclosure opens, correct target link appears, follow-up preserves existing draft, controls disappear while streaming, and sources disappear for answers without links. The 390px screenshot showed no clipped controls; a 1280px desktop fixture was also exercised. The mechanical UI detector reported no findings.

Reduced motion is implemented but was not exercised with an emulated browser preference. Blur timing under a real token stream, native copy/feedback/branch handlers, host slot registration and a live account remain to be checked in DSH after restart. The fixture does not validate these host boundaries.

Installed as a separate bundle in the desktop profile; installer created a manifest backup. No app.asar changes. `client.js` is generated; edit `src/client.js`, then build and reload/restart DSH. The source-linked installation uses this directory.

## Activity trace — 0.2

The existing source-linked bundle now includes scoped process-group styling. No additional plugin registration or profile modification is required. Build and the three existing tests passed. The UI detector reported no findings.

A focused Playwright check mounted the shipped ProcessGroupHeader, ReasoningRow and GenericCommandCard with fixture session data and substitute shared primitives. It verified live thinking/search/coding titles, keyboard expansion, manual collapse surviving activity changes, source-link visibility, settled running indicators, expandable failure details, expanded reasoning, a 390px layout without page overflow, and reduced-motion spinner behavior. Browser errors: zero. Desktop and narrow screenshots were inspected. The report is activity-verification.json.

Native session hooks, the shared disclosure primitive and activation in a real running DSH session were not exercised by this fixture. No actual model requests or account data were used. Live behavior remains to be confirmed after restarting DSH; grouping and collapse follow existing DSH presentation settings rather than the reference's timed auto-expansion.

## Reference-faithful rebuild — 0.3 (supersedes 0.2)

Dedicated ThinkingTrace and AnswerFooter components now replace the previous visual treatment. An adapter supplies native labels/rows and delegates detail clicks; the answer keeps original Markdown and action handlers. The working-label gradient shimmer intentionally follows the supplied reference despite the detector's generic gradient-text warning.

The focused browser check verifies the actual custom components and DOM adapter against shipped native ProcessGroupHeader, ReasoningRow, GenericCommandCard and MessageIconActions in a fixture. Session data, clipboard callback and shared primitives are substitutes. It covers disclosure, live updates, tool-detail delegation, source expansion, draft append, copy delegation, action/source alignment, native Text-node identity during word reveal, overlay cleanup, reduced motion, 390px layout, completion summaries and disposal restoring the original UI. Desktop/mobile screenshots were inspected and a clean reference-data preview exported.

No real model calls or account data were used. Live DSH activation remains unverified; restart DSH to load the rebuilt source-linked bundle. Earlier 0.2 screenshots/reports describe the superseded design.

## Native footer regression — 0.3.1

The user's real DSH screenshot exposed a gap in the 0.3 fixture: it rendered the answer footer directly in an unstyled div instead of the shipped TurnTailNodeView and omitted the slot-provider wrappers. As a result, the prior alignment check did not cover the production layout. Live activation had not been verified.

The footer now flattens only its ancestor path through provider wrappers to the native turn tail, restores those wrapper classes on unmount, and explicitly overrides the native tail's flex layout and gap. Actions and sources occupy one row; the source disclosure and follow-ups each occupy the full width below. Short named HTTP links, including Full report, Announcement and Coverage, receive source-chip treatment while retaining their original handlers; redundant native globe SVGs are hidden inside chips.

The updated fixture uses the shipped TurnTailNodeView (including native CSS, action class and timestamp), nested substitute slot-provider wrappers, and a structured article based on the supplied screenshot. Assertions cover actual full-width follow-up geometry below controls, source/action alignment, nested wrapper handling, named chips, opened-source panel height and desktop/mobile overflow. Screenshots wait for entrance/disclosure animations to finish. The complete focused browser check and three existing tests passed. Current article images use reserved example-domain URLs and sample data; they are regression fixtures, not screenshots of a running DSH session.

## 0.3.2 tool-result treatment

Native command rows now render as compact status disclosures with a bounded 150px terminal output area when DSH supplies expandable multiline output. The failure fixture verifies expansion, native output visibility and the height cap; the three draft/source tests remain unchanged. DSH supplies completed output as a whole, so this integration does not invent a streaming subprocess feed, retry, duration or copy action. Live DSH activation remains unverified.
