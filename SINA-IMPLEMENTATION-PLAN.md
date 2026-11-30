# Sina implementation plan

> Historical embedded-app plan, superseded by the user's native-experience direction. The current research and proposed implementation architecture are in [docs/sina-native/RESEARCH.md](docs/sina-native/RESEARCH.md). Do not continue the iframe/Flask/model-bridge approach described below.

## Agreed scope

Sina is the analytics experience inside DSH, not a rename of DSH. Reuse Microsoft Data Formulator's actual frontend and Python backend, preserving its design and existing functionality. Apply Sina branding and targeted UI improvements. Dashboard building and data apps are future work, not first-release claims.

## Delivery sequence

1. **Runtime foundation (in progress):** separate `packages/sina` package; loopback-only managed service; explicit Python executable; readiness checks; one process per controller; persistent data and diagnostic logs. Pin upstream source to `5477f0e236426dc8f74a498ec400414fba7fbc0f` (0.8.0 beta1). Do not install a moving main branch.
2. **Vertical slice:** reproducibly build upstream frontend/backend in an isolated environment; start the service; load a sample table and create a chart. Confirm the host's supported view registration before selecting an embedding mechanism.
3. **DSH integration:** DSH/Sina experience menu; independent view and workspace state; preserve analysis on mode switches; loading/retry/error states. Do not rewrite installed app.asar. Scope shell theme styles away from Sina.
4. **Branding and UI:** change user-facing product branding to Sina, retain upstream license/copyright/attribution, preserve Data Formulator's chart editor, data threads, report editor, connectors and workspace UI. No blanket string replacement of internal API/storage identifiers.
5. **Model bridge:** verify DSH provider streaming, tool calls, structured outputs, images, cancellation and supported parameters. Keep credentials server-side. ChatGPT subscription compatibility is an acceptance test, not an assumption. Unsupported capability must produce an actionable error.
6. **Parity validation and packaging:** exercise import, transformation, chart editing, branching, report editing, exports, persistence and recovery. Use project-required checks and e2e for the supported integrated workflow; no e2e animation checks. Install only after the working slice is verified.

## Architecture

```mermaid
flowchart LR
  Switch[DSH / Sina switcher] --> Regular[Existing DSH experience]
  Switch --> View[Isolated Sina frontend]
  View --> Runtime[Managed local Data Formulator service]
  Runtime --> Storage[Persistent Sina workspaces]
  Runtime --> Models[Server-side DSH model adapter]
  Runtime --> Data[Files and data connectors]
```

## Acceptance criteria

- Selecting Sina opens the real application, not a mocked analytics page or external hosted demo.
- Switching modes preserves current chat and Sina analysis; it does not restart the backend.
- A launch timeout reports unknown/readiness failure, stops its owned child, and permits a clean retry without parallel instances.
- Failure and process exit are visible in status and a bounded log; secrets and request payloads are not logged by the controller.
- Persistent workspace storage survives process restarts.
- Import, derive, chart, report, save/reopen and export work before declaring feature parity.
- Startup, shutdown and model errors remain recoverable without editing harness installation files.

## Current limits

Qualification update: candidate 0.1.2 passed the real packaged Desktop-host HTTP startup and draft-preservation tests in an isolated profile. The ready-state selector defect was fixed there. No new desktop installation was performed. See `packages/sina/VALIDATION.md` for exact coverage and remaining release gates, including the unfinished model bridge.

The pinned upstream source and isolated Python environment are available at `D:/DSH/research/data-formulator`. The Sina-branded production build passed, as did all 391 upstream frontend tests, real CSV import/readback, and packaged DSH service registration/disposal. e2e inspection confirmed the actual first-run and model setup screens. DSH view/switcher code is implemented but full host UI behavior remains unverified. The current model picker requires its own supported provider; the DSH/ChatGPT model bridge is still pending. Hosted-site pixel parity has not been claimed.
