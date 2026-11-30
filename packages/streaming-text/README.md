# DSH thinking and streaming answers — 0.3.2

Rebuilds both supplied UI references as dedicated React components. The reference controls the visual direction: compact 13px typography, 380px activity measure, sparkle header, trailing chevron, a fine timeline, muted checks, colored search dots, coding metadata, shimmer, grid disclosure and staggered rows. This replaces the 0.2 native-row styling approach.

The answer UI includes source-avatar stacks, inline source chips, a collapsible source list, native actions arranged beside the source count, and compact staggered follow-ups. Source names use actual answer link labels. Generic follow-ups append to the current composer; review and send normally. Existing copy, feedback and branch handlers remain native. No nonfunctional retry button is added.

Live appended words resolve through blur using temporary visual copies and CSS Highlights. React-owned Markdown text nodes remain intact. Reduced motion disables this effect, and overlays are removed after 240ms or on scroll/resize. Browsers without CSS Highlights keep ordinary native streaming.

## Host connection

The activity adapter reads native process rows, labels and states. Tool results use compact status disclosures, with native multiline output shown in a bounded terminal panel when expanded. Clicking an inspectable row invokes the original handler and exposes that row's native details beneath the custom trace. Existing file-link handlers remain delegated. Duplicate tool names have distinct node keys. Manual expansion survives activity updates; an untouched trace opens while working and settles closed when complete. No demo timing or invented progress is used. DSH supplies tool output when the command completes; the extension does not fabricate a streaming process feed or retry action.

Links and source counts come from the actual answer, not a hard-coded fixture. Colored globe avatars represent sources without fetching favicons or implying a source's brand logo. Tool output, edit counts and reasoning are shown only when the host exposes them. The native overall-turn duration and presentation settings remain host-owned.

The adapter targets verified BE0jCW/VJlF5q process markup and xMeOpW assistant markup. Unknown host surfaces retain their native presentation. Plugin disposal restores native process UI and removes highlights, overlays, custom attributes and React roots. No app.asar modifications.

## Build and verify

Run `npm run build`, `npm test`, then `node build-design-preview.mjs` and `node verify-design.mjs`. The focused browser check uses the existing workspace Playwright/Chrome installation and shipped host components, with synthetic session data and substituted shared primitives. Sample flavor copy in preview screenshots is reference fixture content, not a real DSH answer.

The existing Desktop installation links to this source directory. Restart DSH after building. Alternatively, run `npm pack --ignore-scripts` and install the archive through Plugins. See QA.md and design-verification.json for evidence and limitations.

0.3.1 fixes the production footer-wrapper mismatch shown in the user's screenshot. Verification now includes the shipped TurnTailNodeView with its own CSS and timestamp, nested provider-wrapper substitutes and an article-style answer. Follow-ups span the full width below the shared actions/sources row. Named external references also receive compact source-chip styling.
