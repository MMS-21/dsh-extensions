# Required DSH host change: invocation-bound thread service

Checked 2026-11-30 against Sina `0.3.7-native-preview`, DSH `0.2.2-rc.5`, Electron `44.7.0`, and the installed `resources/app.asar` SHA-256 recorded in `THREAD-CAPABILITIES.md`.

## Finding

The supported extension mechanism is present: a DSH package can register a host module and a web client module, and the Sina preset can register scoped Agent tools. The current Agent tool callback carries cancellation but does not carry a verified DSH invocation principal or an invocation-bound authorization service. Injected `sessionController` methods are callable service methods, but calling them from an Agent tool is not equivalent to an authorized Typert remote invocation. `events` and `fork` are behind that remote authorization boundary; direct controller calls must not be used as a substitute.

The DSH source packages are not available in the checked-out workspace. `D:\DSH\dsh-checkout-v7` is the `dsh-extensions-source` repository at `af773f032c7c55727d2f872333beb990c8d820bc`; it contains extension packages and scripts, not the DSH Agent or session-controller implementation. The packaged module inventory confirms these exact runtime package IDs are installed: `dsh-agent`, `dsh-api-session-controller`, `dsh-api-remote-access`, `dsh-authorization`, `dsh-session-persistence`, `dsh-workspace`, `dsh-api-workspace-controller`, and `dsh-client-ui-conversation`. The installed host is packaged in `D:\DSH\resources\app.asar`; it provides runtime evidence but is not a maintainable source checkout. Consequently no host source file was edited and no native Agent capability is claimed.

## Required host package changes

The following are package-level file boundaries. The host source checkout was unavailable, so its internal repository-relative source filenames cannot be asserted without guessing.

1. **`@deepseek-ai/dsh-agent` — Agent tool execution context and scope assembly.** Extend the host-created tool execution context with an immutable, non-model-controlled invocation handle. The current context passes the Agent scope and `AbortSignal`; the new handle must bind at least:

   ```ts
   interface AgentInvocationHandle {
     invocationId: string;
     principal: string;
     workspaceId: string;
     sessionId: string;
     originViewId?: string;
     signal: AbortSignal;
     userIntent?: HostIssuedIntent;
   }
   ```

   Values must come from the live DSH invocation/session and workspace, never tool arguments. The handle must become invalid when the invocation or owning Agent scope is disposed.

2. **`@deepseek-ai/dsh-api-session-controller`, `@deepseek-ai/dsh-api-remote-access`, and `@deepseek-ai/dsh-authorization` — authorized Agent facade.** Add an Agent-scoped facade that accepts the invocation handle and checks the existing DSH policy on every operation. Do not expose the raw controller to the facade consumer. The facade contract should include:

   ```ts
   interface AuthorizedThreadService {
     capabilities(invocation: AgentInvocationHandle): Promise<ThreadCapabilityStates>;
     listAuthorized(invocation: AgentInvocationHandle, query: BoundedQuery): Promise<Page<SessionSummary>>;
     readPublic(invocation: AgentInvocationHandle, sessionId: string, page: EventPage): Promise<AuthorizedEventPage>;
     getStatus(invocation: AgentInvocationHandle, sessionId: string): Promise<AuthorizedSessionStatus>;
     resolveAnchor(invocation: AgentInvocationHandle, anchor: NativeAnchor): Promise<AuthorizedAnchor>;
     deliverViewIntent(invocation: AgentInvocationHandle, target: NativeAnchor | { action: 'clear' }): Promise<FocusReceipt>;
     createNative(invocation: AgentInvocationHandle, command: CreateCommand): Promise<OperationReceipt>;
     forkNative(invocation: AgentInvocationHandle, command: ForkCommand): Promise<OperationReceipt>;
     submitNative(invocation: AgentInvocationHandle, command: SubmitCommand): Promise<OperationReceipt>;
     lookupOperation(invocation: AgentInvocationHandle, requestId: string): Promise<OperationReceipt>;
   }
   ```

   Each method must enforce workspace membership and per-session authorization using the host principal. Event reads must be bounded and preserve native sequence numbers. Artifact reads must authorize the exact artifact version. `forkNative` may accept only a host-supported exact event boundary; a containing turn's end sequence is not an acceptable substitute. Unsupported operations return a typed unavailable result.

3. **`@deepseek-ai/dsh-session-persistence` and `@deepseek-ai/dsh-api-session-controller` — native operation receipts.** Create/fork/submit need a host-owned durable receipt keyed by principal, workspace, request ID, action and canonical input digest. Record accepted, completed, rejected, or unknown outcomes before reporting success. A restart or timeout after dispatch must reconcile by request ID and must never blindly replay an ambiguous native operation. Cancellation before dispatch prevents the call; cancellation after dispatch records an outcome requiring reconciliation.

4. **`@deepseek-ai/dsh-client-ui-conversation` and host view routing — originating UI focus.** `deliverViewIntent` must target the `originViewId` from the invocation handle, return an acknowledgement tied to that view, and report not-delivered if the view is gone. It must not focus a different active tab or infer the destination from whichever session is currently selected.

5. **`@deepseek-ai/dsh-client-ui-conversation` — explicit composer targeting.** Provide a supported action to change the native composer destination within the originating Sina view after the user explicitly selects a thread. A successful response must identify both the view and destination session. Preserve drafts by session and keep a prompt already admitted to session A bound to A when the user selects B. Canvas highlighting and Agent reveal must use a separate action that cannot change this destination. The existing conversation view switch is insufficient for an in-place composer change.

6. **Authorized artifact context and synthesis.** The session facade must expose a version-addressed artifact read and authorize the exact source session, event, artifact version, and destination. For references, return the admitted source digest and native context receipt. For synthesis, create a distinct native session with one attributed source pack and leave source sessions unchanged. Starting inference requires separate explicit intent. Recheck the selected source revisions at admission and reject an invalidated selection.

7. **`@deepseek-ai/dsh-workspace`, `@deepseek-ai/dsh-api-workspace-controller`, and `@deepseek-ai/dsh-client-connection` — writer/client activation proof.** Separately expose two verifiable host predicates to Sina's `openThreadStore`:

   - `assertLegacyWritersQuiesced(workspaceId, writerEpoch)`: all pre-v2 writers for that workspace have drained or have been fenced from writes; holding Sina's own file lock alone is not proof that older host processes or clients cannot write.
   - `assertCompatibleClient(workspaceId, requiredProtocol)`: every live Sina UI connection that can write has completed the revisioned-client handshake, or has been disconnected/fenced. A current package build or one fresh E2E client does not prove this for other live clients.

   Both predicates must be independent of Agent thread-operation availability. Keep migration in legacy mode until the relevant proofs pass. Old-client writes after activation must continue to fail closed on missing `base_revision`; the host must not silently downgrade to legacy writes.

## Sina integration after the host API exists

The plugin-side integration seams already exist and remain fail-closed:

- `packages/sina/native/agent.mjs`: inject the new authorized Agent service and pass its invocation resolver and adapter to `createThreadService`.
- `packages/sina/native/host.mjs` and `packages/sina/native/ui-rpc.mjs`: pass the host's workspace writer-fence, client-compatibility and intent-verification callbacks to the existing migration, activation and metadata routes.
- `packages/sina/native/thread-service.mjs`: retain capability gating, bounded schemas, membership checks and cancellation propagation; do not add raw `sessionController` access.
- `packages/sina/native/thread-capabilities.json`: promote a capability only after the corresponding host contract and tests pass.

These changes are intentionally not pre-implemented against guessed APIs. The browser `dsh.client` module is a supported UI extension point, but it does not provide Agent invocation identity or server authorization by itself.

## Required host regression matrix

- Authorized invocation can list/read only sessions in its workspace and current native policy scope; a different principal, workspace, session, or artifact version is denied before data is returned.
- Event pages are bounded, cancellable, ordered by native sequence, and preserve the distinction between a valid reference anchor and a supported fork boundary.
- A fork at an exact message/artifact event preserves that boundary; unsupported intra-turn boundaries return unavailable rather than rounding to turn end.
- Focus acknowledgement names the initiating view; a disposed view returns not-delivered without switching another view.
- Explicitly select B during an admitted prompt to A. Only the next submission targets B. A highlight or Latest work shortcut leaves the composer target and draft unchanged.
- Admit an exact reference and verify its version, digest, destination and receipt. Synthesize from two admitted sources into one distinct session, verify both source histories remain unchanged, and require a separate intent to begin inference.
- Create/fork/submit use stable request IDs and digests; same-input retries reconcile to one receipt, changed-input retries conflict, and restart after dispatch produces an unknown receipt without replay.
- Cancellation before dispatch prevents the operation; cancellation after dispatch leaves a reconciliable receipt.
- Migration commit refuses while legacy writers are live; activation independently refuses an incompatible or unregistered client. Legacy behavior remains available while `legacyMode` is true.

The existing Sina fixture suite tests the plugin-side gates and rollback behavior. Host-backed tests above are required before Agent capability promotion or production activation. No host behavior is simulated by this specification.
