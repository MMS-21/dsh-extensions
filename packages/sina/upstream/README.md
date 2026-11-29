# Approved upstream source

Repository: https://github.com/microsoft/data-formulator

Pinned revision: `8fbe65f3e0111d94d70a0955ce0104dd3bef5ed5` (MIT; license retained at the package root).

`overrides/src` contains the exact source files adapted for the native DSH mount. These preserve the upstream application, workspace graph, chart/editor and session components. Changes provide a host transport seam, host theme, memory routing, scoped portals, approved branding/header removals and DOM references that work inside a scoped host panel. They are copied over the pinned source before building, so the integration does not depend on unrecorded changes in a research checkout.

Prepare the pinned source and locked dependencies, then run `npm run build` with `SINA_UPSTREAM_SOURCE` pointing to it. Public example archives are converted to native JSON tables by `prepare-approved-examples.py` at build preparation time; Python is not required by the installed plugin. Archive hashes must continue matching the native prepared tables (covered by `tests/approved-data.test.mjs`).
