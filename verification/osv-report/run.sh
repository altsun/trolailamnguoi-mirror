#!/usr/bin/env bash
set -euo pipefail
umask 077
hold() { printf '%s\n' 'NOT SCANNED (incomplete or unverified npm evidence)'; exit 2; }
python3 -I -B verification/osv-report/gate.py report || hold
image='ghcr.io/google/osv-scanner:v2.8.0@sha256:50fc3820dc8119bb4475c8d2ae4a0c9483b66335595a9e0efa4dad230faa5b90'
scratch=$(mktemp -d "$RUNNER_TEMP/osv-mirror.XXXXXX") || hold
trap 'rm -rf -- "$scratch"' EXIT
locks="$scratch/locks"
cache="$scratch/cache"
mkdir -p "$locks" "$cache/osv-scalibr/npm" "$scratch/tracked"
lock="$locks/package-lock.json"
db="$cache/osv-scalibr/npm/all.zip"
headers="$scratch/npm.headers"
receipt="$scratch/report.json"
diagnostics="$scratch/scanner.log"
# Export only the exact tracked nested lock. Never execute upstream tools.
git show HEAD:tools/upstream/package-lock.json >"$scratch/tracked/package-lock.json" || hold
python3 -B verification/osv-report/report.py prepare "$scratch/tracked/package-lock.json" "$lock" >/dev/null 2>&1 || hold
cmp -s "$scratch/tracked/package-lock.json" "$lock" || hold
printf '\n' >"$locks/osv-scanner.toml"
# Bound, validate and hash the official archive prior to the isolated run.
status=$(curl -q --silent --fail --proto '=https' --max-time 180 --max-filesize 536870912 \
  --dump-header "$headers" --output "$db" --write-out '%{http_code}' \
  'https://osv-vulnerabilities.storage.googleapis.com/npm/all.zip') || hold
[[ "$status" == 200 && -s "$db" ]] || hold
timeout 120s python3 -B verification/osv-report/report.py db "$headers" "$db" npm >/dev/null 2>&1 || hold
chmod -R a+rX "$locks" "$cache"
chmod a-w -- "$lock" "$db" "$locks/osv-scanner.toml"
lock_sum=$(sha256sum -- "$lock") || hold
db_sum=$(sha256sum -- "$db") || hold
lock_sha=${lock_sum%% *}
db_sha=${db_sum%% *}
commit=$(git rev-parse HEAD) || hold
[[ "$commit" == "$GITHUB_SHA" ]] || hold
docker pull --platform=linux/amd64 "$image" >"$scratch/pull.log" 2>&1 || hold
code=0
timeout --kill-after=5s 180s docker run --rm --pull=never --platform=linux/amd64 \
  --network=none --cap-drop=ALL --read-only --security-opt=no-new-privileges \
  --user 65534:65534 --tmpfs /tmp:rw,nosuid,nodev \
  --env HOME=/tmp --env OSV_SCANNER_LOCAL_DB_CACHE_DIRECTORY=/db \
  --mount "type=bind,src=$locks,dst=/locks,readonly" \
  --mount "type=bind,src=$cache,dst=/db,readonly" \
  --workdir /locks "$image" scan source --offline --all-packages --format=json --verbosity=warn \
  --config /locks/osv-scanner.toml --lockfile /locks/package-lock.json >"$receipt" 2>"$diagnostics" || code=$?
git show HEAD:tools/upstream/package-lock.json | cmp -s - "$lock" || hold
receipt_before=$(sha256sum -- "$receipt") || hold
vrc=0
verdict=$(python3 -B verification/osv-report/report.py package-lock.json "$code" "$receipt" "$diagnostics" "$lock") || vrc=$?
crc=0
coverage=$(timeout 45s python3 -B verification/osv-report/npm-coverage.py \
  --lock "$lock" --archive "$db" --archive-sha256 "$db_sha" --receipt "$receipt" --engine-exit "$code" \
  --runner-summary --lock-sha256 "$lock_sha" --headers "$headers" --stderr-file "$diagnostics" \
  --commit "$commit" --image "$image" 2>/dev/null) || crc=$?
receipt_after=$(sha256sum -- "$receipt") || hold
[[ "$receipt_before" == "$receipt_after" ]] || hold
receipt_sha=${receipt_after%% *}
identity_rc=0
identity=$(timeout 120s python3 -B verification/osv-report/identity-check.py \
  --commit "$commit" --archive "$db" --archive-sha256 "$db_sha" --lock-sha256 "$lock_sha" 2>/dev/null) || identity_rc=$?
# These are distinct evidence lanes. Never erase agreed tuple evidence when
# the conservative identity guard is HOLD.
cov_prefix="TUPLE AGREEMENT FOR SUPPLIED SNAPSHOT; commit=$commit; image=$image; lock-sha256=$lock_sha; archive-sha256=$db_sha; receipt-sha256=$receipt_sha;"
id_prefix="IDENTITY GUARD PASS; commit=$commit; archive-sha256=$db_sha; nested-lock-sha256=$lock_sha;"
if [[ "$crc" == 0 && "$coverage" == "$cov_prefix"* ]]; then
  printf 'Tuple coverage: %s\n' "$coverage"
else
  printf '%s\n' 'Tuple coverage: NOT VERIFIED (missing, invalid or inconsistent receipt)'
fi
if [[ "$identity_rc" == 0 && "$identity" == "$id_prefix"* || "$identity_rc" != 0 && "$identity" == 'IDENTITY GUARD HOLD'* ]]; then
  printf '%s\n' "$identity"
else
  printf '%s\n' 'IDENTITY GUARD HOLD (unavailable)'
fi
if [[ "$crc" == 0 && "$coverage" == "$cov_prefix"* && "$identity_rc" == 0 && "$identity" == "$id_prefix"* ]]; then
  case "$vrc:$code:$verdict" in
    '2:0:NO MATCHES (ADVISORY MATCH COVERAGE UNVERIFIED)') printf '%s\n' 'NO KNOWN FINDINGS (same-run npm advisory tuple agreement)';;
    '0:1:FINDINGS') printf '%s\n' 'FINDINGS';;
    *) hold;;
  esac
else
  if [[ "$verdict" == FINDINGS ]]; then printf '%s\n' 'FINDINGS (advisory match coverage unverified)'; fi
  hold
fi
