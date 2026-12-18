# Evidence PR maintainer

Reusable Python standard-library control plane and two GitHub Actions workflows.
The initial deployment is audit-only. No PR will be automatically repaired or
merged with the supplied policy. This is deliberate until the owner validates
native DSH coverage and selects narrowly scoped eligible source paths.

## Setup

Review and merge the installation PR manually. In Settings > Secrets and
variables > Actions, set variables MAINTAINER_AI_PROVIDER (openai, anthropic,
or openai-compatible), MAINTAINER_AI_MODEL (a valid model for that provider),
and for compatible endpoints only MAINTAINER_AI_BASE_URL (trusted HTTPS URL).
Set secret MAINTAINER_AI_API_KEY. Changed source and PR text are sent to the
configured provider; obtain permission for this data transfer. Do not use
private or secret-bearing repositories without an appropriate data policy.

Keep MAINTAINER_MODE=audit initially. Run Evidence PR maintainer manually
from main, or let PR events and the twice-hourly scan trigger it. Inspect the
maintainer-report artifact. Missing credentials, incomplete patches, large
changes, unknown mergeability, unavailable checks and API failures are not
approval evidence. No open PRs means an empty report.

## Trust and verification

The pull_request verification workflow runs untrusted code on a fresh
GitHub-hosted runner with read-only permissions, no supplied credentials and
no persisted checkout token. The pull_request_target control plane checks
out only the trusted default branch and never executes PR source. Do not
add PR checkout, artifact execution, self-hosted runners or untrusted cache
reuse to the privileged workflow.

The verification workflow runs the documented locked installs, root tests
and control-plane unit tests on Windows. These are not native DSH certification,
browser fixture execution, production behavior checks, or proof of all features.
The policy feature map records these gaps. Treat the map and review instructions
as version-controlled memory; update through human-reviewed PRs.

## Enable writes only after validation

1. Confirm the verification workflow runs successfully on representative PRs.
2. Configure strict branch protection on main with required check
   maintainer-verification, admin enforcement, and human approval rules as
   appropriate. Restrict workflow/policy modifications to trusted maintainers.
   Never grant the bot a bypass. Ruleset-only configurations are not currently
   supported by the protection preflight.
3. Provision a separate non-bypass, least-privilege GitHub App installation
   token or appropriately scoped token as MAINTAINER_WRITE_TOKEN. A static
   installation token expires; use secure token minting in the workflow for
   persistent App deployment. Ordinary GITHUB_TOKEN writes may not trigger
   subsequent workflows, so the default token is read-only here.
4. Set mode to review to submit COMMENT reviews, not formal approvals.
   Review findings are in the workflow artifact.
5. For fix mode, first approve exact merge_paths and repair_paths and mark only
   genuinely fixture-verifiable features native_required=false. The supplied
   policy intentionally has empty allowlists; overlapping feature mappings must
   all qualify. Apply maintainer:merge or maintainer:repair labels only as a
   trusted maintainer. Do not give untrusted contributors label permissions.
6. Repairs are limited to one commit per PR, up to three exact replacements
   in already-changed ordinary source files on same-repository branches. The
   repaired head requires a fresh review and CI; conflicts, sensitive paths,
   dependencies, tests and native changes require human intervention.
7. The merge gate checks immutable head SHA, current base, required workflow
   success, strict branch protection, unresolved threads, review state and
   authorization. GitHub is the final enforcement point. Use squash merging.

## Reuse and limitations

Copy the two workflows and this directory into another repository, adapt the
verification commands and policy feature map, and configure its credentials and
branch protection. This is per-repository deployment, not a central org scanner.
The current AI review uses changed files, patches and curated feature context,
not full semantic repository indexing or an agent with CLI access. It does not
resolve conflicts, auto-approve, automatically update the feature map, execute
native DSH, certify production, or roll back merges. The initial bounded scan
processes at most ten PRs per run; very large inventories need a durable queue.
The policy unit tests are a starting point, not end-to-end certification.

Measure missed defects, incorrect findings, verification failures, intervention
rate and post-merge regressions before granting broader autonomy. Keep audit
artifacts and review the outcomes. Pause by setting MAINTAINER_MODE=audit or
disabling the workflow; revoke the write credential if necessary.
