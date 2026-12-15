"""Build a Pages artifact from a reviewed TroLaiLamNguoi snapshot, never execute it."""
import argparse
import base64
import hashlib
import html
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import shutil
import stat
import tempfile
import zipfile

MAX_ZIP = 64 * (1 << 20)
MAX_HTML = 12 * (1 << 20)
MAX_EXPANDED = 192 * (1 << 20)
MAX_FILES = 5000
# Reviewed inline scripts in the initial official snapshot. Updates that add
# or alter script blocks require review before they can replace the live site.
SCRIPTS = frozenset({
    # Reviewed local archive index/filter; DOM-only, no network or storage.
    '61031e125a1f38f57641a9fc31fede0fc1f6c3df5772f5e6d61d3dafe0edbd3f',
    'd52c554ead74cafbb7200e1c7e7c095b07ef0c33e632dec8df5c3ec8741ee521',
    '4e7c4b8e4affe34987fc5f2f9bd3c5a13046ae2bc11dc4031a7cc339c99218ae',
    'dc0fc2525f42176650f50cc144a288c59e648754525cbf6cedf3dc9dc93e4640',
    'd68ebc8ec56d77343825306b38574b9766206f568dc4bd193b476a4a1fbb4c98',
    'c4db2414300b0344e8e91bee18be0f0d729762712ec3764b93d173188e749e40',
})
ORIGIN = 'https://trolailamnguoi.com/files/sao-luu-trolailamnguoi.html'
# Small, deliberately closed prefix grammar. Archive input cannot put the
# injected policy in an attribute, comment, or a raw text element.
PREFIX = re.compile(
    r'\A[ \t\n]*<!doctype html>[ \t\n]*<html(?: lang="[a-zA-Z0-9-]{1,35}")?>'
    r'[ \t\n]*<head>[ \t\n]*<meta charset="utf-8"[ \t\n]*/?>',
    re.I | re.ASCII,
)
SAFE_SEGMENT = re.compile(r'[a-z0-9][a-z0-9._-]{0,179}', re.I | re.ASCII)
CSP = (
    "default-src 'none'; script-src "
    + ' '.join("'sha256-" + base64.b64encode(bytes.fromhex(h)).decode('ascii') + "'" for h in sorted(SCRIPTS))
    + "; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com"
      "; font-src https://fonts.gstatic.com; img-src 'self' data: https:"
      "; media-src https://filedn.eu; connect-src https://filedn.eu"
      "; frame-src https://www.youtube.com https://www.youtube-nocookie.com https://rumble.com"
      "; base-uri 'none'; form-action 'none'; object-src 'none'; worker-src 'none'"
)
META = '<meta http-equiv="Content-Security-Policy" content="' + html.escape(CSP, quote=True) + '">'

def path_for(name):
    parts = name.split('/')
    if len(parts) < 2 or parts[0] != 'static-site':
        raise ValueError('archive path outside static-site')
    relative = parts[1:]
    if relative in [['.htaccess'], ['robots.txt']]:
        return None
    if any(not SAFE_SEGMENT.fullmatch(p) or p.endswith('.') for p in relative):
        raise ValueError('unapproved path')
    if len(relative) == 1 and relative[0] in {'index.html', 'style.css'}:
        return relative[0]
    if len(relative) == 2 and relative[0] in {'posts', 'categories', 'tags'} and relative[1].endswith('.html'):
        return '/'.join(relative)
    raise ValueError('unexpected archive layout')

class ScriptAudit(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.script = None

    def handle_starttag(self, name, attrs):
        if name == 'script':
            if self.script is not None:
                raise ValueError('nested script')
            src = dict(attrs).get('src')
            if src and src != 'https://platform.x.com/widgets.js':
                raise ValueError('new external script needs review')
            self.script = []

    def handle_data(self, data):
        if self.script is not None:
            self.script.append(data)

    def handle_endtag(self, name):
        if name == 'script' and self.script is not None:
            raw = ''.join(self.script)
            if raw.strip() and hashlib.sha256(raw.encode()).hexdigest() not in SCRIPTS:
                raise ValueError('new inline script needs review')
            self.script = None

def prepare_html(raw, homepage):
    source = raw.decode('utf-8').replace('\r\n','\n').replace('\r','\n')
    prefix = PREFIX.match(source)
    if prefix is None:
        raise ValueError('unexpected HTML head; cannot place CSP reliably')
    audit = ScriptAudit()
    audit.feed(source)
    audit.close()
    if audit.script is not None:
        raise ValueError('unclosed script')
    source = source[:prefix.end()] + META + source[prefix.end():]
    if homepage:
        body = re.search(r'<body(?:\s[^<>]*)?>', source, re.I)
        if body is None:
            raise ValueError('missing homepage body')
        note = '<p style="padding:.6rem 1rem;font:14px sans-serif">Bản sao lưu không chính thức · <a href="' + ORIGIN + '">Nguồn và hướng dẫn gốc</a></p>'
        source = source[:body.end()] + note + source[body.end():]
    return source

def build(archive, out, expected, revision):
    if not re.fullmatch(r'[0-9a-f]{40}', revision):
        raise ValueError('missing immutable build revision')
    if not re.fullmatch(r'[0-9a-f]{64}', expected):
        raise ValueError('missing trusted ZIP SHA-256')
    if not 0 < archive.stat().st_size <= MAX_ZIP or out.exists():
        raise ValueError('oversized ZIP or destination already exists')
    sha = hashlib.sha256()
    with archive.open('rb') as data:
        for block in iter(lambda: data.read(1 << 20), b''):
            sha.update(block)
    digest = sha.hexdigest()
    if digest != expected:
        raise ValueError('ZIP SHA-256 mismatch')
    out.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(archive) as z, tempfile.TemporaryDirectory(dir=out.parent) as tmp:
        stage = Path(tmp) / 'site'
        stage.mkdir()
        entries = z.infolist()
        if not 1 <= len(entries) <= MAX_FILES or sum(i.file_size for i in entries) > MAX_EXPANDED:
            raise ValueError('archive exceeds expansion limits')
        seen = set()
        count = 0
        for item in entries:
            rawpath = item.orig_filename
            kind = stat.S_IFMT(item.external_attr >> 16)
            if item.flag_bits & 1 or kind not in {0, stat.S_IFREG, stat.S_IFDIR} or '\x00' in rawpath:
                raise ValueError('unsafe or encrypted archive member')
            if kind == stat.S_IFDIR and not item.is_dir():
                raise ValueError('inconsistent ZIP directory')
            if item.is_dir():
                if rawpath not in {'static-site/', 'static-site/posts/', 'static-site/categories/', 'static-site/tags/'}:
                    raise ValueError('unapproved ZIP directory')
                continue
            target = path_for(rawpath)
            if target is None:
                continue
            if target.casefold() in seen or item.file_size > MAX_HTML:
                raise ValueError('duplicate or oversized file')
            seen.add(target.casefold())
            dest = stage / target
            dest.parent.mkdir(exist_ok=True)
            raw = z.read(item)
            if target.endswith('.html'):
                dest.write_text(prepare_html(raw, target == 'index.html'), encoding='utf-8')
                count += 1
            else:
                dest.write_bytes(raw)
        if not (stage / 'index.html').is_file() or not (stage / 'style.css').is_file() or not (stage / 'posts').is_dir():
            raise ValueError('incomplete archive')
        (stage / '.nojekyll').touch()
        (stage / 'mirror-status.json').write_text(json.dumps({'sha256': digest, 'build_revision': revision, 'html_files': count, 'source': ORIGIN}) + '\n')
        stage.rename(out)
    return count

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('archive', type=Path)
    parser.add_argument('out', type=Path)
    parser.add_argument('sha256')
    parser.add_argument('revision')
    args = parser.parse_args()
    print(f'Validated and staged {build(args.archive, args.out, args.sha256, args.revision)} HTML files')
