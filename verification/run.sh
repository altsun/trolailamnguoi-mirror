#!/usr/bin/env bash
set -euo pipefail

python3 verification/check.py
python3 verification/csp-prefix.py
node verification/download-budget.test.mjs
node verification/upstream.test.mjs
node verification/release.test.mjs
node verification/browser-profile.test.mjs
node verification/workflow-mode.test.mjs
node verification/publication.test.mjs
node verification/workflow-split.test.mjs
