"""Bounded path/atomic-publish proof and concrete ZIP regression cases."""
import hashlib
from itertools import product
from pathlib import Path
import stat
import sys
import tempfile
import zipfile
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from build import build, path_for

html = b'<!doctype html><html lang="vi"><head><meta charset="utf-8"></head><body>fixture</body></html>'
fixtures = {'static-site/index.html': html, 'static-site/posts/one.html': html,
            'static-site/style.css': b'p{margin:0}'}
valid = {'static-site/index.html', 'static-site/style.css',
         *('static-site/' + d + '/' + f for d in ('posts','categories','tags') for f in ('one.html','two.html'))}
ignored = {'static-site/.htaccess', 'static-site/robots.txt'}

def disposition(name):
    try:
        return 'ignore' if path_for(name) is None else 'serve'
    except ValueError:
        return 'reject'

roots = ('static-site', 'other', '', '.', '..')
folders = ('posts', 'categories', 'tags', 'private', '..', '')
files = ('one.html', 'two.html', 'index.html', 'style.css', 'one.js', '../one.html', 'one\\.html', '.htaccess', 'robots.txt')
names = {r + '/' + f for r,f in product(roots,files)}
names |= {r + '/' + d + '/' + f for r,d,f in product(roots,folders,files)}
names |= {'/static-site/index.html', 'static-site/posts/../one.html', 'static-site/posts/%2e.html',
          'static-site/posts/C:one.html', 'static-site/posts/.hidden.html'}
valid |= {'static-site/' + d + '/index.html' for d in ('posts','categories','tags')}
for n in names:
    assert disposition(n) == ('serve' if n in valid else 'ignore' if n in ignored else 'reject'), n

with tempfile.TemporaryDirectory() as td:
    root = Path(td)
    controls = (
        ('good', {'static-site/tags/one.html': html}, set(), False, False),
        ('traversal', {'static-site/../escaped.html': html}, set(), False, False),
        ('tag-executable', {'static-site/tags/one.js': b''}, set(), False, False),
        ('unexpected-executable', {'static-site/posts/a.js': b''}, set(), False, False),
        ('duplicate', {'static-site/posts/ONE.html': html}, set(), False, False),
        ('incomplete', {}, {'static-site/index.html'}, False, False),
        ('digest', {}, set(), True, False),
        ('symlink', {}, set(), False, True),
        ('unknown-script', {'static-site/posts/two.html': html.replace(b'</body>',b'<script>console.log(0)</script></body>')}, set(), False, False),
        ('missing-csp-anchor', {'static-site/posts/two.html': html.replace(b'<head>',b'<head data-fixture>')}, set(), False, False),
    )
    for label, extra, removed, corrupt, symlink in controls:
        archive, out = root / (label + '.zip'), root / label
        with zipfile.ZipFile(archive, 'w') as z:
            for name,data in (fixtures | extra).items():
                if name not in removed:
                    z.writestr(name,data)
            if symlink:
                info = zipfile.ZipInfo('static-site/posts/link.html')
                info.create_system = 3
                info.external_attr = (stat.S_IFLNK | 0o777) << 16
                z.writestr(info, 'index.html')
        digest = hashlib.sha256(archive.read_bytes()).hexdigest() if not corrupt else '0'*64
        completed = False
        try:
            build(archive, out, digest, 'a' * 40)
            completed = True
        except (ValueError, zipfile.BadZipFile):
            pass
        assert completed == out.exists() == (label == 'good'), label
        assert not (root / 'escaped.html').exists()
        if completed:
            assert 'Content-Security-Policy' in (out / 'index.html').read_text()
            assert (out / 'mirror-status.json').is_file()
            assert (out / 'tags/one.html').is_file()
print(f'PASS: {len(names)} bounded paths, {len(controls)-1} invalid archives; failed builds publish no output')
