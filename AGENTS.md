# Mirror agent guidance

Read and follow [the shared verification and independent reviewer policy](.agents/rules/shared/verification.md).

Pinned source: [Agent Ops canonical rule](https://github.com/altsun/agent-ops/blob/28ce57b54b022b04572abd018be936395418f13a/catalog/rules/core/verification.md).

Preserve verified archive identity, fail-closed ZIP/HTML admission, and the publication/rollback controls documented in `README.md` and `verification/`. Offline CI and a scoped review do not authorize publication, rollback, workflow dispatch or deployment. Preserve historical receipts.

## Shared agent-created pull request attribution rule

Read and follow [the shared PR attribution rule](.agents/rules/shared/pr-attribution.md).
Pinned source: [Agent Ops core Git rule, attribution section](https://github.com/altsun/agent-ops/blob/375b4d6ef149fd72670e6fec854d3d3aefab9951/catalog/rules/core/git.md#agent-created-pull-request-attribution).

This adopts only that section for the `main` branch, preserving the existing verification pin and other guidance. See the [local provenance and adoption checks](verification/pr-attribution/README.md). Label presence is a declaration, not review, release, deployment or security authority; no historical relabeling or new write permission.
