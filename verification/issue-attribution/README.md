# Shared issue attribution adoption (L1)

Exact issue section copied from [Agent Ops Git policy](https://github.com/altsun/agent-ops/blob/2415ba5ff57e52eb5e72416fa6374fae5c8cb8e7/catalog/rules/core/git.md#agent-created-issue-attribution),
excluding only the separator blank line. Its local relative checker link
is resolved by this file; the actual [canonical offline decision proof](https://github.com/altsun/agent-ops/blob/2415ba5ff57e52eb5e72416fa6374fae5c8cb8e7/verification/issue-attribution/README.md)
remains upstream.

Incremental base: `014182abebdc59747276268047aed3f9aff748e5`. Exact section SHA-256: `931e0f18532a6cef64c8c3fb85c104bf547258d819e3bcd93a5bade60f1c9b26`.
Existing PR attribution, historical evidence, runtime, workflows and locks
are unchanged.

Run `python -B verification/issue-attribution/check.py --index` (staged)
or `python -B verification/issue-attribution/check.py --head` (committed); also supports `-O`.
The independently pinned literal hashes and all-intact oracle exercise
16 combinations, FP/FN 0/0, including policy byte, canonical pin, prior PR
snapshot and original AGENTS mutations, plus two path-scope negatives.
Local Git objects only. No live label write, issue creation, historical
relabeling, authority or deployment evidence is claimed.
