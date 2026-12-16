# Release/rollback archive disk-budget verification (L3)

## Scope and risk

Baseline: `altsun/trolailamnguoi-mirror@c868c6210120770151c18d7ed14038abd68bf468`
(PR #4, merged 2026-12-15); source tree `3fea533a2806ad3ca6ad6cece771f9193c83de60`
was reconstructed from the pinned GitHub blobs, each blob hash verified, and
the complete tree hash reproduced. Policy: Agent Ops
`4f6957050757cabefcaa8bbd474034783169bade`, `catalog/rules/core/verification.md`.

L3: untrusted external archive acquisition and the publication gate; a disk
exhaustion or integrity regression can deny mirror refreshes. No irreversible
database migration, financial transaction or production mutation is involved.
The two manually selected stable Release tags (snapshot and rollback) share
the same workflow step. Ordinary upstream acquisition and existing routing,
builder, CSP and Release selection logic are unchanged.

## Specification and proof

Let B = 64 × 1024 × 1024 = 67,108,864 bytes. Let S be the logical extent
of the new regular staging file and P mean that the staged ZIP has been
promoted to the builder's input. Intended invariants:

1. Before any archive write the downloader has an effective soft and hard
   RLIMIT_FSIZE of B. Failure to set it stops before curl. At every reachable
   write state, 0 ≤ S ≤ B, including a crossing write without Content-Length.
2. P implies successful transfer, final HTTP 200, 1 ≤ S ≤ B, and the actual
   file hash equals both the operator's independent reviewed hash and the
   exact stable Release's reported SHA-256. No failed transfer or failed gate
   promotes a file. Existing destination files and dangling symlinks are
   refused rather than overwritten; normal error exits clean staging.
3. The selected URL is the exact requested tag's uploaded asset, not Latest.
   Initial protocol and every redirect must be HTTPS, with at most four
   redirects; curl configuration cannot change this. PR/push cannot publish.

**Assumptions:** Ubuntu/Linux Bash with non-POSIX 1 KiB file-size units
(explicitly selected before setting the limit); kernel RLIMIT_FSIZE semantics
for writes/truncation to regular files; fresh trusted runner and no concurrent
local actor modifying the staging or destination path; shell, curl, jq,
sha256sum and Release selector behave as specified. The independently reviewed
hash is supplied by the operator and SHA-256 resistance is assumed. No claim
about a malicious local privileged process, SHA collisions, or publisher
authenticity beyond HTTPS and the reviewed hash.

**General invariant argument (induction):** initially S=0 because mktemp opens
an empty regular file. Limit installation must succeed before exec curl.
Assume S≤B before a file operation. An attempted extension to extent E≤B is
permitted; an extension to E>B is rejected or clipped at B by the kernel.
Thus S'≤B in either case. Non-extending writes and truncation downward also
preserve the bound. No subsequent step grows the staged ZIP. By induction
the bound holds for any number of such operations, irrespective of curl's
Content-Length knowledge. The process limit stays confined to the command
substitution. Bash's explicit errexit/pipefail and sequential guards ensure
that only success reaches mv: the transfer exit status, HTTP status, size,
and sha256sum must all pass. The selector binds the exact tag, explicit
operator digest and reported asset digest before transfer, so the later
sha256sum gate checks the independent reviewed digest. No failed job can
reach the existing build/upload stages. This is a conditional proof using the
kernel contract and shell control-flow assumptions, not a proof of Linux,
curl, GitHub Actions, or SHA-256 implementations.

**Finite formal model:** `node verification/release.test.mjs` explores the
reachable-state fixpoint of a staging protocol at B=4, with arbitrary
sequences of append requests 1..5, setup success/failure, transfer errors,
HTTP 200/206/302 and hash match/mismatch. A crossing write can leave B bytes
before terminal failure; failed/promotion states are terminal. Check every
reachable state for extent bound, setup prerequisite and promotion safety.
Result: 51 states, 70 transitions, no invariant violation. Non-vacuity:
valid promotion, exact-boundary promotion, failed cap setup, crossing failure
at the ceiling, partial HTTP, digest mismatch and empty-body failure are all
reachable under the same bounds. Four deliberately weakened models reach
counterexamples (extent 5, entering write without setup, promoting wrong
digest, promoting zero bytes). This is an exhaustive model check of the
specified abstraction, **not** exhaustive verification of the 64 MiB shell
or a proof of kernel behavior. The induction above addresses arbitrary B
under its assumptions; the OS witness below checks the real configured B.

## Implementation evidence and independent oracle

| ID | Claim | Reproducible evidence |
| --- | --- | --- |
| E1 | In-flight bound and failure cleanup | Actual workflow step executed for both exact tags with synthetic curl ignoring advertised size; real Linux writes at offsets B-1 and B; EFBIG at B+1; no promoted or partial file. Both inherited Bash modes; real low-hard-limit setup refusal. |
| E2 | Eligibility and integrity | Same step with real selector, jq, GNU sha256sum and synthetic GitHub metadata. Known valid small and exact-B hashes; reject empty even with matching digest, partial / unfinished HTTP, curl error after correct bytes, wrong bytes/API digest/tag, oversized metadata, preexisting file/symlink. |
| E3 | Exact protocol and routing | Curl argument contract, exact gh API tag request, existing 48 digest-binding states and 13 invalid metadata controls; existing routing/publication/split suites. |
| E4 | Formal bound and non-vacuity | General inductive argument and finite model described above; four model negative controls. |
| E5 | Direct-source and remaining regression | Unmodified direct-source tests (96 states, five weakened variants, exact OS ceiling); complete nine-command verification runner. |

The acceptance oracle is a separately authored table of named known valid and
invalid fixtures; it is not calculated by the implementation or selector.
Expected extent comes from 64 × 2^20, not from curl's reported size. Expected
synthetic digests are computed via Node crypto from independently constructed
bytes (small string, 64 MiB all-zero sequence, empty sequence), then checked
by the actual GNU sha256sum gate. The two hash implementations share the
SHA-256 specification and system assumptions; this is not proof of collision
resistance. The real OS supplies an independent write witness: the test stub
ignores curl's size option, writes the last allowed byte, attempts the next
offset, and reports EFBIG and fstat extent. No genuine archive is used.

Positive controls accept both tag types, small and exact-B bodies, in normal
and inherited POSIX mode. Negative controls expect the intended rejection or
counterexample, never just a crash. 54 executed fixture cases (including two
hard-limit setup failures), 10 targeted mutated shell variants per tag (20
executions; no surviving tested mutants): absent/widened kernel cap, narrowed
cap, missing digest, missing size, missing HTTP status, weakened redirect
protocol, missing curlrc protection, incorrect POSIX units, ignored setup
failure. The first two allow a write to B+1 even though the size gate later
rejects it, reproducing the original in-flight defect. The real workflow's
existing digest-wiring verifier detects two broken links. The model and
implementation tests are complementary rather than independent repetitions
of the same method.

## Verification record (2026-12-16 ICT)

Tested locally against the exact baseline tree plus the proposed workflow and
test changes. No remote commit/PR exists yet; the evidence bundle includes
the exact unified patch, and its checksum identifies the proposed revision.
Re-run on final PR HEAD if approved or if content changes.

- PASS: `bash verification/run.sh` (exit 0, all nine commands; no skips):
  314 archive paths/9 invalid ZIPs; 1,344 CSP states; 49 size/24 lifecycle/8
  completion schedules; 480 upstream combinations; 2 valid/13 invalid
  Release metadata fixtures, 48 digest states, 54 executed Release shell
  fixtures, 20 targeted shell mutant executions, 51 reachable model states
  and 4 model counterexamples; 96 direct-source states; 420 routing/18
  freshness/14 shell cases; 2,916 publication/10,100 queue states; 160
  workflow-separation states.
- PASS: `git diff --check`, local YAML parse and Bash syntax check of Release
  step. Raw verification output is in the accompanying evidence bundle.
- Security/failure-mode coverage: bounds, exact tag, redirect argument policy,
  independently reviewed digest, error propagation, cleanup and build
  gating. Performance: one hard per-file limit, existing 90-second curl
  timeout, no new service or dependencies; no production load benchmark
  required. Exact-B fixture hashes actual bytes.
- NOT RUN: live GitHub runner/TLS/redirect behavior, authentic Release
  downloads, actual publication, CI and independent PR review. Stubs verify
  curl/gh argument contracts, not real network semantics. GitHub Actions
  additionally controls workflow step and job success; local execution does
  not establish runner availability. Native Linux kernel witness ran on the
  local Linux executor, not the GitHub-hosted Ubuntu 22.04 image.
- Limit is per-process, per-file logical extent, not cumulative disk usage,
  bandwidth, total file allocation, a cap on API metadata/logs, or protection
  when an unrelated actor writes the file. A hard kill may leave a staging
  file; it does not promote it. No real archive, dispatch, push, merge or
  deploy was performed. Merge readiness remains gated on final HEAD/CI/review
  and the material environment limitations above.
