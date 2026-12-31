# Offline exact delivery proof. No GitHub/network requests.
import hashlib
import itertools
import subprocess
import sys
from pathlib import Path

BASE = '014182abebdc59747276268047aed3f9aff748e5'
PIN = '2415ba5ff57e52eb5e72416fa6374fae5c8cb8e7'
SECTION_SHA = '931e0f18532a6cef64c8c3fb85c104bf547258d819e3bcd93a5bade60f1c9b26'
AGENTS_SHA = '70d3cf313f0dc1d6ce0e9ddeefe5010c5550fec040d4885912b8367dff10d757'
PR_SHA = 'd7ef607a3a6c2beb9bc796bde6f1cd4955af2d78d2edb129b1f94a2661ba66c9'
SUFFIX = b'\n## Shared agent-created issue attribution\n\nRead and follow [the shared issue attribution rule](.agents/rules/shared/issue-attribution.md) when creating an issue. This adopts only the issue-specific section; existing PR attribution, verification, and other governance remain unchanged.\n\nPinned source: [Agent Ops canonical issue attribution](https://github.com/altsun/agent-ops/blob/2415ba5ff57e52eb5e72416fa6374fae5c8cb8e7/catalog/rules/core/git.md#agent-created-issue-attribution). See the [local adoption check](verification/issue-attribution/README.md).\n'
RULE = '.agents/rules/shared/issue-attribution.md'
OLD_PR = '.agents/rules/shared/pr-attribution.md'
PROOF = 'verification/issue-attribution'
ROOT = Path(__file__).resolve().parents[2]

def require(condition, message):
    if not condition:
        raise RuntimeError(message)

def git(*args):
    return subprocess.check_output(['git', '-C', str(ROOT), *args])

def sha(value):
    return hashlib.sha256(value).hexdigest()

def entries(ref):
    return dict((row.split(b'\t',1)[1], row.split(b'\t',1)[0]) for row in git('ls-tree','-rz',ref).split(b'\0') if row)

def scope(before,after):
    new = {RULE.encode(), (PROOF+'/check.py').encode(),(PROOF+'/README.md').encode()}
    return (set(before) <= set(after) and set(after)-set(before)==new
        and {p for p in before if before[p]!=after[p]}=={b'AGENTS.md'}
        and before[b'AGENTS.md'].split()[0]==after[b'AGENTS.md'].split()[0]
        and all(after[p].split()[0]==b'100644' for p in new))

def accepts(section,agents,old_pr,base_agents):
    return (sha(section)==SECTION_SHA and sha(base_agents)==AGENTS_SHA
        and agents==base_agents+SUFFIX and sha(old_pr)==PR_SHA)

def main():
    require(len(sys.argv)==2 and sys.argv[1] in ('--index','--head'),'choose --index or --head')
    tree=git('write-tree').strip().decode() if sys.argv[1]=='--index' else 'HEAD'
    before,after=entries(BASE),entries(tree)
    require(scope(before,after),'scope drift')
    old=git('show',BASE+':AGENTS.md')
    section=git('show',tree+':'+RULE)
    ag=git('show',tree+':AGENTS.md')
    pr=git('show',tree+':'+OLD_PR)
    require(accepts(section,ag,pr,old),'policy, pin or prior scope drift')
    fp=fn=0
    for bits in itertools.product((False,True),repeat=4):
        inputs=(section if bits[0] else section.replace(b'HOLD',b'PASS',1),
            ag if bits[1] else ag.replace(PIN.encode(),b'0'*40,1),
            pr if bits[2] else pr+b'changed',
            old if bits[3] else old+b'changed')
        actual=accepts(*inputs)
        expected=all(bits)
        fp+=actual and not expected
        fn+=expected and not actual
    require((fp,fn)==(0,0),'literal oracle mismatch')
    drift=dict(after); drift[b'README.md']=b'100644 changed'
    missing=dict(after); missing.pop((PROOF+'/check.py').encode())
    require(not scope(before,drift) and not scope(before,missing),'scope mutation survived')
    print('PASS 16 worlds FP/FN 0/0; 2 path mutation controls; unchanged existing entries',len(before)-1)

if __name__ == '__main__':
    main()
