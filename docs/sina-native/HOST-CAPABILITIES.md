# DSH capabilities and integration constraints

Evidence comes from the installed packaged JavaScript sampled on 2026-11-25, plus existing local extension source. The extracted files are reference copies, not edits to the installed harness. Exact public method availability must be verified again against the supported target build before implementation release.

## Native seams

| Capability | Source evidence | What Sina should do | Qualification |
| --- | --- | --- | --- |
| Session creation and preset | `dsh-api-session-controller/lib/index.js`, `SessionCommandController.create`, around line 724 | Create with `workspaceId` and `agentPreset`; do not invent a parallel conversation record | Request supports optional `sessionId`, and rejects specifying both workspaceId and cwd |
| Scoped Agent preset composition | Same file `composeAgent`, around 258; `dsh-agent-preset/lib/index.js` | Register Sina's character, skills and tools as a native preset | Preset registration and composition exist; exact tool-inheritance behavior needs a spike |
| Preset persistence | `dsh-agent-preset-registry/lib/index.js`, preset Session projection | Read actual selected preset from native projection | Creation header alone can be stale after a blank-session preset change |
| Model catalog | `SessionController.modelCatalog`; `dsh-client-ui-model-selection/lib/client.js` | Reuse the native catalog/provider availability | No provider credentials belong in Sina browser state |
| Model selection | `SessionCommandController.selectModel`, around 762 | Use native validation and `agent.model.select`; preserve reasoning selection | Native selection also saves default asynchronously; account for that effect when branching |
| Model-picker UI | Client model-selection module registers `conversation.input.model` | Evaluate reusing the session-scoped factory slot or ModelDirectory service in Sina composer | `ModelDirectory` and `ModelDirectoryResolver` are exported; copying its internals is unnecessary if the slot fits |
| Prompt admission | `SessionCommandController.prompt`, around 889 | Send structured native content and stable requestId | Checks duplicate request IDs, resolves attachment receipts, validates image modality, uses native inbox |
| Existing working consumer pattern | `packages/whiteboard/client.js`, around 2245–2280 | Learn create → selectModel → prompt → observe, not copy its whole UI/storage | Existing code unwraps RemoteResult and tracks uncertain acknowledgements |
| Queue/steer | Native prompt admission and updateQueue | Respect existing native semantics for concurrent prompts | Do not create independent browser queues that can resubmit accepted prompts |
| Cancel | Remote `session/cancel` declared near line 3553 of the Session controller | Use native cancellation | Worker must also honor the native tool execution cancellation signal |
| Live views/history | Native `observeEvent`, `observeProjections`, `observeState`, `follow`, `control` methods | Build analytical presentation from native observations and durable logs | Exact subscription scope/backfill/reconnect must be exercised with real Sessions |
| Fork | `SessionCommandController.fork`, around 814 | Fork at the card's captured source event boundary, then persist analytics graph edge | Omitted sequence chooses a completed-turn prefix; arbitrary visible-card boundaries are not automatic |
| Fork model initialization | Fork method around 846; `dsh-agent/lib/index.js`, `AgentModel.current`, around 190 | Verify effective child selection and reconcile the intended source route before first prompt if needed | Creation fallback uses the default; recorded Session selection takes precedence, so seeded history can preserve a route already |
| Fork ancestry | Native Session seed/inherited count + controller return | Persist Sina branch graph alongside native Session IDs | Do not conflate subagent parent metadata with an analysis graph; request-level fork idempotency is not established |
| Workspace create/attach | `dsh-api-workspace-controller/lib/index.js`; native Session create/fork attach | Use the native root and session membership | Dataset shelf is scoped inside that workspace, not a second workspace manager |
| Message projections | `dsh-session/lib/index.js`, `registerMessageProjection`, around 1804 | Investigate supported projection extension for typed analytical events | Definitions affect replay/restore/fork; unregistering can make derivation fail, so lifecycle/versioning matters |
| Storage domains | `dsh-storage-domain/lib/index.js` | Store analytics grouping/operation metadata with schemas and versions | Atomic cross-store commit is not implied; dataset/artifact transaction semantics need design |
| Native tools | `dsh-tools/lib/index.js`; local PBI tool registration | Register small typed analytics tools in Agent scope | Native schemas require JSON-safe values; tool registration alone is not the execution sandbox |
| System prompt sections | `dsh-system-prompt/lib/index.js` | Add scoped Sina persona/context contributions | There are named persona sections intended to shadow, not duplicate, deployment persona |
| Questions | Installed `dsh-tool-ask-user`, `dsh-user-questions`, client user-question modules | Ask/resolve within native chat | Do not recreate Data Formulator's own private clarification trajectory |
| Skills | Installed `dsh-skill`, `dsh-tool-skill`; local PBI `skills.js` | Register shared analytical/design skills with resource paths | Preserve references and license when extracting from the PBI package |
| UI extension | Native `main` keyed slot and sidebar slots; existing Sina/whiteboard prototypes | Add a native Sina view and one experience selector | Do not reuse the prototype's iframe/server architecture |
| Package discovery/RPC | Native profile loader, Typert loader/registry/gateway | Export and validate real host reflection where new RPC is necessary; reuse native Session RPC for conversation | Must test the actual Desktop host HTTP path; direct function tests are insufficient |

## Research reference files

The source copies used above are under:

`D:/DSH/sina-evidence/native-research/`

Examples:

- `dsh-api-session-controller-lib-index.js`
- `dsh-api-workspace-controller-lib-index.js`
- `dsh-session-lib-index.js`
- `dsh-agent-preset-lib-index.js`
- `dsh-agent-preset-registry-lib-index.js`
- `dsh-system-prompt-lib-index.js`
- `dsh-tools-lib-index.js`
- `dsh-storage-domain-lib-index.js`
- `dsh-client-ui-model-selection-lib-client.js`

These reference files are not a replacement SDK and must not be imported by the production plugin. Use supported package exports/services and record the compatible DSH version.

## Decisions that must not be assumed

1. **React compatibility:** upstream React 18 cannot justify bundling a second React instance. Verify actual host client React/DOM and retained UI peers in a component spike.
2. **Preset isolation:** the native preset mechanism exists, but inherited tool filtering and cross-mode effects need proof.
3. **Fork recovery:** native prompt receipt deduplication is visible in source; equivalent fork request deduplication is not. They are different guarantees.
4. **Artifact service:** existing artifact/render plugins may supply useful capabilities, but a stable cross-plugin artifact repository API was not established by this research. Do not couple Sina to private files in another extension.
5. **Worker privileges:** choosing a Python subprocess is not enough. Validate the tool executor and actual workspace/permission boundary.
6. **Data durability:** the storage-domain API does not automatically make Session logs, file outputs and artifact metadata one transaction.
7. **Provider parity:** shared catalog/account does not make all models support identical images/tools/structured outputs. Preserve native capability checks and supported parameter handling.
8. **No live inference evidence yet:** the native architecture has not been implemented; the older embedded-app tests do not test it.
