"""Strict event/source admission for mirror's npm-only advisory receipt."""
import json
import hashlib
import os
from pathlib import Path
import re
import subprocess
import sys

REPO = "altsun/trolailamnguoi-mirror"
LOCK = "tools/upstream/package-lock.json"
SHA = re.compile(r"[0-9a-f]{40}\Z")
ROOT = Path(__file__).resolve().parents[2]
VENDOR = {
    "report.py": "f61ddab0f115d1a2c05613cc263405bc603d0248",
    "npm-coverage.py": "19fff6c876a217aaf1a893fc88dda81823b10305",
    "test-npm-coverage.py": "08bc8c0c65f0db2969ad74e067e51b6fde4dbb98",
    "LICENSE": "638b3203e975cb552b6924954dccd11078060878",
}


def valid_sha(value):
    return type(value) is str and SHA.fullmatch(value) is not None and value != "0"*40


def identity(meta):
    return (type(meta) is dict and meta.get("full_name") == REPO
            and meta.get("default_branch") == "main"
            and meta.get("visibility", "public") == "public"
            and type(meta.get("owner")) is dict and meta["owner"].get("login") == "altsun"
            and all(meta.get(k) is False for k in ("private", "fork", "archived", "disabled")))


def admitted(mode, env, payload, head):
    if type(payload) is not dict or not identity(payload.get("repository")):
        return "repository"
    if env.get("GITHUB_REPOSITORY") != REPO or env.get("GITHUB_REPOSITORY_OWNER") != "altsun":
        return "repository"
    if not valid_sha(head):
        return "head"
    if mode == "report":
        if env.get("GITHUB_EVENT_NAME") != "push":
            return "event"
        if env.get("GITHUB_REF") != "refs/heads/main" or payload.get("ref") != "refs/heads/main":
            return "ref"
        if not all(payload.get(k) is False for k in ("forced", "deleted", "created")):
            return "transition"
        if not valid_sha(payload.get("before")) or payload["before"] == head:
            return "transition"
        if env.get("GITHUB_SHA") != head or payload.get("after") != head:
            return "head"
    elif mode == "fixture":
        if env.get("GITHUB_EVENT_NAME") != "pull_request" or payload.get("action") not in (
                "opened", "synchronize", "reopened"):
            return "event"
        pr = payload.get("pull_request")
        if type(pr) is not dict or type(payload.get("number")) is not int or payload["number"] <= 0:
            return "pr"
        if env.get("GITHUB_REF") != f"refs/pull/{payload['number']}/merge":
            return "ref"
        left, right = pr.get("head"), pr.get("base")
        if type(left) is not dict or type(right) is not dict:
            return "pr"
        if not identity(left.get("repo")) or not identity(right.get("repo")) or right.get("ref") != "main":
            return "pr"
        if left.get("sha") != head or not valid_sha(right.get("sha")):
            return "head"
    else:
        return "event"
    return "PASS"


def unique(pairs):
    obj = {}
    for key, value in pairs:
        if key in obj:
            raise ValueError("duplicate")
        obj[key] = value
    return obj


def reject_constant(value):
    raise ValueError("non-JSON constant")


def git(*args):
    return subprocess.check_output(["git", "-C", str(ROOT), *args], stderr=subprocess.DEVNULL, timeout=10)


def oid(raw):
    return hashlib.sha1(f"blob {len(raw)}\0".encode()+raw, usedforsecurity=False).hexdigest()


def vendor_ok():
    for path, expected in VENDOR.items():
        raw = (Path(__file__).parent/path).read_bytes()
        # Git checkout can normalize LF to CRLF on native Windows. Check Git
        # canonical content and the normalized working bytes; no other drift.
        tracked = git("show", "HEAD:verification/osv-report/"+path)
        if oid(tracked) != expected or raw.replace(b"\r\n", b"\n") != tracked:
            return False
    return True


def tracked_lock():
    meta = git("ls-tree", "-z", "HEAD", "--", LOCK)
    m = re.fullmatch(rb"100644 blob ([0-9a-f]{40})\t"+LOCK.encode()+rb"\0", meta)
    if not m:
        raise ValueError("lock is not one regular tracked file")
    raw = git("show", "HEAD:"+LOCK)
    if oid(raw).encode() != m.group(1) or not 0 < len(raw) <= 16*1024*1024:
        raise ValueError("lock identity")
    return raw


def main():
    try:
        if len(sys.argv) != 2:
            raise ValueError("mode")
        path = Path(os.environ["GITHUB_EVENT_PATH"])
        with path.open("rb") as fd:
            raw = fd.read(16*1024*1024+1)
        if len(raw) > 16*1024*1024:
            raise ValueError("event size")
        payload = json.loads(raw.decode('utf-8'), object_pairs_hook=unique, parse_constant=reject_constant)
        head = git("rev-parse", "HEAD").decode("ascii").strip()
        if admitted(sys.argv[1], os.environ, payload, head) != "PASS" or not vendor_ok():
            raise ValueError("context")
        if sys.argv[1] == "report":
            tracked_lock()
        print("OSV exact context admitted")
        return 0
    except (OSError, ValueError, KeyError, RecursionError, subprocess.SubprocessError):
        print("NOT SCANNED (context/source identity unavailable)")
        return 2


if __name__ == "__main__":
    sys.exit(main())
