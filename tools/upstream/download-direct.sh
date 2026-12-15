#!/usr/bin/env bash
set -euo pipefail

# Exact public ZIP URL declared by the publisher's backup guide.
readonly source='https://filedn.eu/l8YQKjW7UtQJD51KYcdgvzR/trolailamnguoihtml/giainen.zip'
readonly limit=67108864
[[ $# == 1 && -n "$1" ]] || exit 2
out=$1
[[ ! -e "$out" && ! -L "$out" ]] || exit 2
tmp=$(mktemp -- "${out}.part.XXXXXXXX")
trap 'rm -f -- "$tmp"' EXIT
# Ignore curlrc, follow no redirects, and never make partial bytes eligible.
code=$(
    # Set a kernel file-size limit before curl opens the file, even if the
    # response has no Content-Length. Non-POSIX Bash uses 1 KiB units here.
    set +o posix
    ulimit -f "$((limit / 1024))" || exit 1
    exec curl -q --fail --silent --show-error --proto '=https' --max-redirs 0 \
    --connect-timeout 15 --max-time 90 --max-filesize "$limit" \
    --output "$tmp" --write-out '%{http_code}' -- "$source"
)
[[ "$code" == 200 ]] || exit 1
size=$(wc -c < "$tmp")
(( size > 0 && size <= limit )) || exit 1
# Archive contents still have to pass the independent production build gate.
mv -T -- "$tmp" "$out"
