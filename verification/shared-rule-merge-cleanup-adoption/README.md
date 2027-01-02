# Phase 1 merge and cleanup governance adoption

Risk L2: immutable policy-text identity and a strict no-operational-authority
boundary; a change to the main Git revision can affect the existing scheduled
publisher's freshness decision. Only this owner-controlled Mirror main
branch and five additive guidance/proof paths are in scope. Preserve all old
instructions, attribution/verification pins, archive identity, rollback and
publication controls, and historical receipts. No workflow, runtime, scanner,
archive, dependencies, provider configuration or real cleanup changes.
Adopt only "Merge commits (required)" and "Post-merge cleanup" through the
final content-line LF, excluding the single inter-section blank line before
"Source code provenance".

Exact base `4f492cab93f03011d72e83a6297aed060a558877`,
tree `a978c6bb22ac4666aa8acb0ffa4e5e5384f2ad8a`, old AGENTS blob
`459a77320535a03f8faccc67eecec9eb6f1b3ea7`.
Immutable Agent Ops canonical merge `320b1385ca3cde6140c07b17b60bebab3d491efb`,
tree `94807cef25676eba5d5a0988a5def1d8804041d7`, Git blob
`d7c3cc5ebf3db68f9d466c8846d085e8c331758b`, SHA-256
`ad552438bec7f1661040a639dfbf916ac9dcbb29dc763d37a4eb8e6f9c490212`.
The full 14,635-byte public canonical-git.md is verification input only,
not an additional adopted rule. Its exact 4,446-byte section excerpt has
SHA-256 `d854889acd1f950a5a92544c06860fb3f37f5723a807c17528c554b3b6b932ed`
and Git blob `3d56cd44ffcb3ba3b1b69d471dfd4b238d7f5049`.
Relative links in the byte-exact excerpt refer to canonical repo paths;
follow the immutable canonical links in AGENTS.md for canonical evidence.
Canonical merge and main ordinary CI 4/4 / CodeQL 3/3 were accepted.

## Verification

Reuses the accepted Retry Policy Core V2 adoption checker, adapted to this
exact base, prior AGENTS blob, main scope and append text. Independent V1
review there reproduced exact-content wrong index mode and first-parent-only
merge commit false accepts; V2 requires all five ordinary 100644 stage-0
blobs and precisely one ordered parent equal to BASE. Old policy pins and
all prior evidence are preserved.

Replay after staging the five paths:

    python -I -B verification/shared-rule-merge-cleanup-adoption/check.py --staged
    python -I -B -O verification/shared-rule-merge-cleanup-adoption/check.py --staged

For an exact single-parent candidate commit replace --staged with its full
SHA. BASE and its first parent must be available; shallow/missing history
fails closed. Explicit failures survive optimized mode. Independent finite
identity oracle checks 64 worlds, one reachable valid admission, seven
literal safety witnesses, 15 reason-specific negatives and six actual content
predicate omission mutants. Private index and unreferenced synthetic commit
objects in a unique disposable Git repository with a read-only alternate
object store validate real staged/committed mode and parent metadata: two
positive cases, 25 negative witnesses and four metadata omission mutants.
No actual symlink checkout, real ref mutation/deletion, user data,
provider action or authority. The proof verifies bounded policy-text identity,
not actual production scheduling, live GitHub enforcement or safe deletion.

## Current deployment and protection preflight, 2027-01-02

Owner-controlled active public nonfork, protected main with no open PRs at
observation. Exact ruleset 30976219 requires PR and retains deletion/
non-fast-forward restrictions, strict quality gate 31047196 requires
agent-ops / quality-gate integration 15368; current merge/squash/rebase and
automatic branch deletion enabled, automerge disabled. Separately authorized
native settings action must keep merge true, disable squash/rebase/automatic
deletion and narrow only baseline PR allowed methods, preserving all other
protections and bypass scope with complete readback.

Exact GitHub Pages configuration has build type workflow, not branch-push.
Current Publish verified mirror workflow .github/workflows/pages.yml blob
`1b7a7736741a21ae487b8f61ccfd81aacb0af519` triggers only workflow_dispatch or
the existing Monday 10:23 Asia/Ho_Chi_Minh schedule, not PR or push. Its
publish gate requires approved mode and complete snapshot. Importantly,
tools/workflow-mode.mjs blob `27b578049c429abd0e9b17fe449f570941923340`
requires both identical upstream ZIP digest and current GITHUB_SHA equal to
the served marker's build_revision for the scheduled no-op. Thus a guidance
merge could cause the next ordinarily scheduled publication even when the
same ZIP is served; a push does not directly dispatch it. The owner
separately approved existing automatic CD for this Phase 1 rollout. No manual
dispatch, publication, rollback, new deployment or schedule change is
authorized. Existing source capability does not imply current eligibility;
targeted pause metadata was unavailable, no inference that it is paused.
The existing publisher is not invoked, and neither live payload nor served
user data is read during this verification.

Existing CI runs offline archive/routing fixtures on PR and main push.
Review gate is PR/check-only; existing advisory ScanCode on main push
may run normally; OSV exact tooling lock/workflow paths are disjoint.
No workflow path or reusable-workflow pin changes. Native metadata showed
five exact workflow files plus dynamic CodeQL; current checks Actions only.
Read-only provider scoped lookup found no Cloudflare Pages link for this
repo and zero Vercel repository-ID matches in authorized default and sole
listed team; those observations cannot prove absence of unknown systems.
Existing Snyk webhook metadata alone is not additional deployment authority.
Revalidate exact base/no conflicting PR, current workflows/Pages schedule,
owner existing-CD scope and no drift before publication or merge.

Phase 1 only. Retain all real candidate refs and worktrees even if dry-run
is ELIGIBLE and post-merge CI succeeds. Phase 2 (#309) remains HOLD; overall
#288 remains open. No manual scanner, paid call, deployment, source retrieval
of actual mirror payload or operational cleanup during preparation.

## Actual staged receipt and existing schedule witness

Native Windows CPython 3.12.0 / Git 2.45.2.windows.1 and existing WSL
Ubuntu-22.04 CPython 3.10.12 / Git 2.34.1 (unshare -Urn) replayed both
adoption commands, all four exited 0. Each reported 64 worlds / 1 admission /
FP 0 / FN 0, seven safety witnesses, 15 negatives, six content omission
mutants killed, two positives / 25 actual Git metadata negatives and four
metadata omissions killed, authority NONE. Resulting AGENTS blob
`bbd83c18800fdd1069b96f24f2097a0a706df870`, exact same canonical/excerpt
blobs as accepted RPC V2. Final staged diff check exits 0. Canonical main
acceptance references: ordinary run 53246810536 and CodeQL 53246809964.

A separate literal read-only-in-scope synthetic preflight of the existing
routing module (no workflow execution, ZIP, publication, provider or network)
was run on native Windows Node v26.13.0, exit 0. To replay, supply the
following script to `node --input-type=module -` from the repository root:

```js
import { alreadyCurrent, mode } from "./tools/workflow-mode.mjs";
const z = "a".repeat(64), y = "b".repeat(64);
const old = "c".repeat(40), newer = "d".repeat(40);
const marker = { sha256: z, build_revision: old };
const base = { repository: "altsun/trolailamnguoi-mirror", ref: "refs/heads/main" };
const controls = [
  [alreadyCurrent(marker, z, old), true],
  [alreadyCurrent(marker, z, newer), false],
  [alreadyCurrent(marker, y, old), false],
  [mode({ ...base, event: "push" }), "verify-only"],
  [mode({ ...base, event: "schedule", paused: true }), "verify-only"],
  [mode({ ...base, event: "schedule", paused: false }), "upstream"]
];
for (const [got, want] of controls)
  if (got !== want) throw new Error("synthetic routing control mismatch");
console.log("existing-schedule-controls=6 PASS");
```

Actual six control results PASS, including a valid same-digest/same-revision
positive and changed-revision negative. The WSL Node witness is NOT RUN
(Node unavailable in checked existing toolchain); no acquisition was
attempted. This corroborates the unchanged existing schedule routing
semantics, not actual provider state or a future publication guarantee.
Existing archive/routing and hosted CI remain distinct mandatory gates.
No live mirror payload, scheduled or manual publication, branch deletion or
remote write performed during preparation.
