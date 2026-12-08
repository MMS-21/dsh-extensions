# Sina native adaptation research

The user wants Data Formulator's analytical workspace and branching chat **inside the existing DSH runtime**. Sina is the analytics experience; it does not get another provider/login/agent application.

Start here:

- [Binding approved UI](./APPROVED-UI.md): authoritative user-approved visual/interaction contract; supersedes older custom prototypes and simplification plans.

- [Research and architecture](./RESEARCH.md): source findings, ownership, UI adaptation, computation, licensing, risks and delivery gates.
- [Component adaptation map](./COMPONENT-MAP.md): what to copy, extract, replace and defer by upstream file.
- [Verified DSH capabilities](./HOST-CAPABILITIES.md): native API evidence and what still needs a spike.
- [Proposed adapter contracts](./ADAPTER-CONTRACTS.md): native conversation, graph, dataset, artifact, job and RPC boundaries.
- [Source inventory](./source-inventory.json): selected modules, imports, coupling and sampled dependency license metadata.
- [Tool migration and parity](./TOOL-PARITY.md): native analytical tools, source mappings and unimplemented upstream capabilities.
- [Thread Canvas revision 2 validation](./THREAD-VALIDATION.md): source/build evidence, native capability boundaries, persistence gates and remaining qualification.
- [Thread Canvas walkthrough](./THREAD-WALKTHROUGH.md): non-executing approved-view checks and exact-boundary cases for a qualified v2 fixture.
- [Thread implementation checkpoint](./THREAD-IMPLEMENTATION-CHECKPOINT.md) and [capability evidence](./THREAD-CAPABILITIES.md): current work and host-specific evidence.

Native implementation has started: see [Implementation tracker](./IMPLEMENTATION.md). The first source checkpoint contains a native session adapter, host-side operation journal, bounded dataset operations and editable chart contracts. No installed plugin changes have been made. The previous iframe/Flask integration and its validation results are historical; they do not test the architecture proposed here.

Primary conclusion: copy/adapt the valuable interaction and visualization code, make Sina a native DSH Agent preset and view, and replace upstream ownership of model execution, history and workspaces. **No second model bridge is required.**
