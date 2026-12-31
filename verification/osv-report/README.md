# Advisory npm OSV receipt for mirror upstream tooling

L3 scoped security-evidence integration. Exact base `d1212cb6724496ab25027d62e22e2fd36cf00c5f`, tree `ac4c63da718f4696ad8b460ad008074dbacb22e5`. Active owner-controlled public nonfork main and no open PR/duplicate SCA workflow observed at preparation. Shared verification snapshot matches immutable Agent Ops rule blob `06fae4a94d1b0ddbc283c118c0c4c504e635e9a5`; existing governance, mirror and publication rules remain unchanged. The prior ScanCode advisory caller is not a vulnerability SCA gate.

## Scope and provenance

Only `tools/upstream/package-lock.json` (regular tracked npm v3 lock, Git blob `5c5303b179aa9711e3a7a6946f03c84a48543fdd`, SHA256 `d2754995d9191b5a3805b97d2eb00c19475243a80bbc7b75a1abca8c32148dd2`). Independent known-answer exact current lock inventory: `playwright@1.66.0`, `playwright-core@1.66.0`; root project excluded. Native read-only replay of the canonical inventory exactly matched both pairs. No package install/browser launch/source downloader, live mirror, upstream payload, production or publication. Manifest-only changes without a committed lock update are outside this advisory lock report; no claim of runtime, browser binary, transitive-external, or full repository coverage.

The following files are unmodified copies from Agent Ops immutable main `85b3203ffbf9bc6225247e1ecbcdb8259645e8f8` under its MIT license, included here:

| Path | exact Git blob |
|---|---|
| report.py | f61ddab0f115d1a2c05613cc263405bc603d0248 |
| npm-coverage.py | 19fff6c876a217aaf1a893fc88dda81823b10305 |
| test-npm-coverage.py | 08bc8c0c65f0db2969ad74e067e51b6fde4dbb98 |
| LICENSE | 638b3203e975cb552b6924954dccd11078060878 |

The gate checks vendor blobs from the exact checkout and normalized working bytes. The original comparator independently computes affected tuple membership from strict supported npm SEMVER intervals and exact versions; missing/relevant opaque metadata, casefold/GIT-only ambiguity, malformed records, archive/receipt mismatch or incomplete scanner inventory cannot become a no-finding claim. Conservative archive/schema checks may HOLD for unrelated malformed metadata; no blanket relaxation, filtering, guessing or apparent clean status. Actual current database coverage has not been established.

## Operational boundary

- Same-repo main-target pull requests touching caller/verifier/lock paths run only synthetic fixture tests, no scanner, image, advisory archive or package acquisition. Checkout exact PR HEAD with credentials not persisted. Fork PR and unrelated paths do not enter the fixture job.
- Only path-relevant ordinary default-main push (no creation/deletion/forced push, exact before/after/checkout SHA with strict public/active/owner/nonfork payload, no dispatch/schedule) runs the future advisory report. Read-only permissions; repository code and downloader are not executed.
- Export exactly the tracked nested lock into private scratch under the canonical scanner filename. Validate it with exact npm registry inventory and byte-identical prepare; official HTTPS archive only, bounded time/size/freshness/ZIP/schema validation. Pin the exact existing reviewed OSV image digest, isolated Docker scan with network none, no pull at execution, dropped capabilities, read-only root and mounts, unprivileged uid, no credentials/config beyond explicit empty config. No actual scan or image acquisition during this preparation.
- Bind pre/post lock bytes, archive SHA256 and receipt SHA256, exact commit, source and image in independent same-run tuple agreement. Both scanner exit and canonical receipt verdict must agree; findings remain visible, mismatches/nonverification exit 2 and cannot claim no findings. Output only fixed scoped status, bounded aggregate counts and exact hashes; no raw reports, package IDs, credentials, artifact uploads or publication authority. The supplied archive digest is not a publisher signature. No global security/legal PASS.
- Existing CI still applies on PR/main; existing ScanCode main-push advisory caller remains unchanged and may run after an authorized merge. Mirror Pages schedule/manual-only stays untouched; no deployment/dispatch needed or authorized by this patch.

## Offline proof and controls

```sh
python -I -B verification/osv-report/check.py
python -I -B -O verification/osv-report/check.py
bash -n verification/osv-report/run.sh
```

Windows CPython 3.12.0 normal exit 0 and optimized exit 0; WSL Ubuntu-22.04 Bash syntax exit 0 (syntax only; runner never executed). Actual gate predicate compared against independent literal valid-axis tuple for report and fixture across 4,096 worlds, 2 reachable admissions, FP/FN 0, 61 reason-specific negative controls and seven actual source mutants. Nine exact wire-byte negative controls reject changed triggers, lock, permissions, credentials, network and runner identity. Each mode also runs all 12 unchanged canonical comparator tests, including 1,512 bounded interval comparisons against an independent literal set oracle, exact known-answer tuple agreement, false-clean/full-inventory, wrong advisory same cardinality, wrong exit, malformed/duplicate/archive identity and missing/opaque controls. Both modes exit 0. No assertion-based disabling. Scope is finite model and exact local source/fixture evidence, not GitHub expression/hosted runtime proof. No full mirror suite or actual security report executed; ordinary hosted checks, exact independent review and owner scope remain required before publication.

Exact workflow SHA256 `91a319fbc8f5e29ff81d6ed7d294c70eeb14d44a37675c21065cddbd0abfb639`; runner SHA256 `139274bdd78ad6afe05d39da61ae6fc4718a55f1435acf71e5baffce8016bb34`. Actual scanner/container/network/archive invocations = 0.

## V2 review correction: separate conservative advisory identity guard

V1 was blocked during independent L3 review: the canonical tuple comparator
alone can agree on zero matches while omitting a repository-only GIT affected
entry, malformed ecosystem spelling for a locked name, or contradictory
unlocked package name and PURL pointing at a locked name. The V1 receipt above
is retained as historical draft evidence, not acceptance of V1 or a security
result. V2 adds a separate conservative guard adapted from the exact
Manga Translator [identity-check source](https://github.com/altsun/manga-translator/blob/34d86dbf3c3f0f8698159ab6fed74021649adac8/verification/osv-report/identity-check.py),
blob `66842a195aeea482ff05d4602fb15828f2e4f3a6`. The original canonical Agent Ops
comparator, report and tests remain byte-identical. Guard scope is one exact
nested lock (same commit, tracked regular bytes, prebound staged lock digest
and archive SHA256); unclassified/unscoped, nonexact npm ecosystems/names,
casefold/PURL conflicts and malformed identities cannot imply irrelevance.
A known distinct foreign ecosystem with matching canonical foreign PURL is
a positive witness, not a broad whitelist for unknown data. Unresolved records
remain HOLD even if unrelated to known npm pairs; do not infer actual
database coverage or vulnerabilities from this conservative HOLD. No raw
advisory output: bounded 16 sample records, only validated GHSA/CVE IDs or
null, exact record SHA256 and fixed reason categories/counts; no paths,
provider data or raw records. Archive JSON rejects duplicate keys and
non-JSON constants.

Report pre-checkout repeats the same exact public event predicate before any
repository checkout; post-checkout binds exact source and vendor. Explicit
visibility contradictions and non-JSON event constants fail closed. The
same-repo fixture remains synthetic-only. In the runner, validated canonical
tuple agreement and conservative identity status are emitted separately.
Neither lane can masquerade as the other; an identity HOLD preserves scoped
tuple agreement but prevents a completed/no-finding conclusion. An observed
finding remains visible even with incomplete identity coverage. Both
exact commit/lock/archive/receipt identities and statuses must agree.

Actual V2 Windows CPython 3.12.0 normal/-O each exit0; WSL Bash syntax exit0.
All prior 4,096 event worlds/2 admissions/FPFN0/61 reason controls/7 source
mutants/9 wire-byte negatives, 12 frozen canonical comparator tests and
1,512 interval cases retained. Added 2,048 pre-checkout predicate worlds
with identical actual outcomes, 3 visibility negatives and 2 strict JSON
constant controls, four valid identity controls, eight invalid identity
controls and six source omission mutations (reason-specific, not all
independent false-clean mutants), three binding negatives and one positive,
and three actual synthetic counterexamples where canonical tuple agreement
alone admits zero yet guard returns HOLD. Bounded sample control verifies
20 unresolved records produce 16 sanitized samples with no unvalidated ID.
Five actual decision/printf-only shell suffix witnesses in WSL separately
exercise both-lane success, identity HOLD preserving tuple agreement,
tuple mismatch, observed findings with incomplete identity, and wrong
guard identity. No scanner, container, source downloader, network,
real archive acquisition, CI, upload or deploy. Synthetic ZIPs and records
only. Exact updated workflow SHA256
`6d1598f20833461a61510336f5da7cf6eff5c9d498502b446e9b418881764570`,
runner SHA256 `f330a012fb89a0ca0e4a76701519113c4ce9b21e6b1d020b3a3b05469c6a93e6`.
Actual host report remains NOT RUN; no security PASS inferred.

## V3 review correction: bounded diagnostic identifier and serialized bytes

V2 independent review found that a count cap alone did not bound the
serialized diagnostic: an oversized synthetic CVE serial could pass an
unbounded public-ID pattern. V2 evidence above remains historical draft
evidence, not merge approval. V3 checks a maximum 96-character identifier
before a strict public-ID pattern (CVE serial exactly 4–20 digits; GHSA
fixed canonical form). Any unknown or overlong identity is represented only
by null plus its exact SHA256 record digest and fixed reason categories.
At most 16 sample records, actual compact sample JSON UTF-8 <= 8,192 bytes
and complete diagnostic UTF-8 summary <= 12,288 bytes before final newline;
serialization over either cap is fail-closed. Count, HOLD, archive/lock/commit
binding, separate tuple lane and no-authority semantics remain unchanged.

Actual Windows CPython3.12.0 normal and optimized `check.py` each exit0 and
WSL `bash -n` exit0, with all V2 evidence retained. Eight independent literal
ID controls (valid GHSA/CVE, min/max serial, too short/long, oversized
100,000-digit synthetic CVE, unknown/case variant) and actual archive
diagnostic/summary witnesses confirm the oversized identifier is null,
record digest retained, both serialized limits met and no raw ID emitted.
Actual omission mutation reintroduces both unbounded ID matching and absent
length guard; the unsafe helper is detected, the sample cap independently
rejects the oversized diagnostic. A further actual sample-cap mutation
demonstrates the separate summary cap rejects output with its precise
reason. Two defense controls and the combined ID omission mutant pass.
No real scan, image/archive acquisition, CI, network, production or deploy;
only synthetic ZIPs, synthetic IDs and decision-only shell tests.
