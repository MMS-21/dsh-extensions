# Binding approved Sina UI

The user explicitly approved the current Data Formulator interface demonstrated at `D:/DSH/prototypes/sina-formulator`. This is the **approved UI to implement**, not a reference, inspiration or permission to simplify/rebuild the presentation. Earlier custom native message columns are not an acceptable final substitute.

## Approved changes only

- Sina in the header and homepage heading.
- Remove the small introductory flame/logo beside the tagline.
- Preserve the homepage, prompts, composer, uploads, examples, saved sessions, thread graph, chart/report cards and editing/canvas interactions.
- Remove the separately identified Home icon, model selector, EN language selector, GitHub and Exit header actions.
- Remove the independent theme toggle. Native Sina follows DSH's resolved theme, including live System/light/dark changes.
- Use the existing DSH model/session/account/question/policy system; retain the user's dashboard/report design skills.

Discuss any implementation constraint requiring a different visual or interaction design with the user **before** introducing that difference. Do not deploy a reduced view and call it equivalent.

## Source and current progress

Published `main` is the older build. Published `dev` at `8fbe65f3e0111d94d70a0955ce0104dd3bef5ed5` contains the matching newer thread and homepage components. Separate editable checkout: `D:/DSH/research/data-formulator-approved`. Original source notices are retained. Its full build and visual equivalence still require qualification.

Approved homepage edits were applied to the running standalone preview: both headings say Sina; the tagline icon is hidden; the independent theme toggle is gone; examples/composer remain. Six focused browser assertions passed. A standalone page cannot read a separate DSH process's chosen theme; it follows system preference until the native host supplies the theme. Do not claim that standalone OS following is already a DSH connection.

Native integration work added:

- `native/theme-bridge.mjs`: real DSH `theme.getTheme().active.colorScheme` and `theme/change` forwarding; tested with resolved System mode and live changes. Not yet mounted into the approved source UI.
- `native/approved-transport.mjs`: per-view native model metadata and native prompt/follow routing. It ignores browser provider credentials, journals request identities, filters replay, and isolates the request's native turn. Unknown routes fail explicitly rather than falling back to Flask/OIDC. Fixture-tested; not yet installed or live-provider-qualified.
- `native/approved-answer-events.mjs`: public assistant text/completion projection; system/developer context, tool content and reasoning are excluded from answer text. Tested. Does not replace the separately needed artifact/question adapters.
- Approved source `src/app/sinaTransport.ts` and a hook in `fetchWithIdentity` provide the injection boundary without replacing presentation components. The source tool name and introductory logo have the approved edits.

## Remaining release gates

1. Build/mount the approved source using the host React/theme and preserve the demonstrated visual behavior.
2. Map native dataset/version references to the approved table/field contracts, including example data.
3. Map native chart/report/tool/question events to the existing approved UI event handlers; use native branch identities and dataset context.
4. Replace standalone conversation persistence/trajectory ownership with native session bindings and durable view projections.
5. Run an actual signed-in DSH model through CSV → analysis → chart card → branch → report, including cancellation/recovery.
6. Compare the connected UI to the approved visual before replacing the installed simplified MVP.

The installed DSH app was not modified during this source-port checkpoint. The standalone preview still blocks model generation. Do not remove that block until the native path is real and verified.
