"""Bounded prefix invariant, with an independent token-language oracle."""
from itertools import product
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from build import META, prepare_html

# Expected validity is assigned to each token in the independent grammar.
prolog = [('<!DOCTYPE html>', True), ('<!doctype html>', True), ('<!-- prefix -->', False), ('', False)]
roots = [('<html>', True), ('<html lang="en-US">', True), ('<HTML LANG="vi">', True),
         ('<html lang="bad value">', False), ('<html lang="vi" data-fixture="okay">', False),
         ('<html lang="vi>', False), ('<html lang=vi>', False)]
heads = [('<head>', True), ('<HEAD>', True), ('<head id="fixture">', False), ('<template>', False)]
charsets = [('<meta charset="utf-8">', True), ('<meta charset="utf-8" />', True),
            ('<meta charset="latin1">', False), ('<title>fixture</title>', False)]
count = rejected = 0
for parts in product(prolog, roots, heads, charsets, [(' ', True), ('\n\t', True), ('\u00a0', False)]):
    *tags, (space, whitespace_ok) = parts
    prefix = space + space.join(tag for tag, _ in tags)
    allowed = whitespace_ok and all(flag for _, flag in tags)
    source = prefix + '<title>fixture</title></head><body>test</body></html>'
    try:
        output = prepare_html(source.encode(), False)
    except ValueError:
        assert not allowed, parts
        rejected += 1
    else:
        assert allowed and output == prefix + META + source[len(prefix):], parts
    count += 1
assert rejected and rejected < count
print(f'PASS: {count} CSP prefix states; {rejected} outside the closed grammar rejected')
