"""Fail-closed npm name/PURL identity guard; no matching or scanner execution."""
import argparse
import datetime as dt
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import unquote
import zipfile

import report
import gate

LOCKS={'nested':'tools/upstream/package-lock.json'}
SAMPLE_LIMIT=16
MAX_PUBLIC_ID_LENGTH=96
MAX_SAMPLE_BYTES=8192
MAX_SUMMARY_BYTES=12288
PUBLIC_ID=re.compile(r'(?:GHSA-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4}|CVE-[0-9]{4}-[0-9]{4,20})\Z')
MAX_ZIP=512*1024*1024
HEX=re.compile(r'[0-9a-f]{64}')
# Fixed, deliberately incomplete list of distinct OSV ecosystems. Unknown
# spellings are not evidence of irrelevance to npm.
FOREIGN_PURL_TYPES={'Maven':'maven','PyPI':'pypi','Go':'golang','NuGet':'nuget',
                    'RubyGems':'gem','crates.io':'cargo','Packagist':'composer'}
def require(ok,reason):
    if not ok:raise ValueError(reason)
def sha(data):return hashlib.sha256(data).hexdigest()

def safe_public_id(value):
    # Bound the identifier before matching: count caps alone do not bound
    # diagnostic bytes. Unknown or oversized IDs remain unprinted.
    return value if (isinstance(value,str) and len(value)<=MAX_PUBLIC_ID_LENGTH
                     and PUBLIC_ID.fullmatch(value)) else None

def decode_purl(value):
    require(isinstance(value,str) and value.startswith('pkg:npm/'),'not an exact npm PURL')
    raw=value[len('pkg:npm/'):]
    require(not re.search(r'%(?![0-9a-fA-F]{2})',raw) and not any(x in raw for x in '?#'),'PURL escape or qualifier')
    name=unquote(raw,encoding='utf-8',errors='strict')
    require(report.NPM_NAME.fullmatch(name) is not None,'noncanonical decoded PURL')
    return name

def classify_identity(record,by_scope):
    require(isinstance(record,dict),'malformed record')
    aid=record.get('id')
    require(isinstance(aid,str) and bool(aid.strip()) and report._osv_timestamp(record.get('modified')),'malformed advisory identity')
    now=dt.datetime.now(dt.timezone.utc)
    require(dt.datetime.fromisoformat(record['modified'])<=now,'future advisory modification')
    if 'withdrawn' in record:
        require(report._osv_timestamp(record['withdrawn']) and
                dt.datetime.fromisoformat(record['withdrawn'])<=now,'malformed or future withdrawal')
    affected=record.get('affected')
    require(isinstance(affected,list) and bool(affected),'unclassifiable affected entries')
    if 'withdrawn' in record:
        return set(),True
    names={scope:{n for n,v in pins} for scope,pins in by_scope.items()}
    folded={scope:{n.casefold() for n in values} for scope,values in names.items()}
    findings=set()
    for entry in affected:
        require(isinstance(entry,dict),'malformed affected entry')
        pkg=entry.get('package')
        if pkg is None:
            # A repository-only entry cannot be mapped to an npm lock. Never
            # infer irrelevance merely because another affected entry has a name.
            findings.add(('nested','unscoped-affected-entry'))
            continue
        require(isinstance(pkg,dict),'malformed package')
        eco=pkg.get('ecosystem');name=pkg.get('name')
        require(isinstance(eco,str) and bool(eco) and isinstance(name,str) and 0<len(name)<=512 and not any(c.isspace() or ord(c)<32 for c in name),'unclassifiable package identity')
        purl=pkg.get('purl')
        if eco!='npm':
            if eco not in FOREIGN_PURL_TYPES:
                findings.add(('nested','nonexact-npm-ecosystem'))
            if 'purl' in pkg:
                # Only a canonical matching foreign type and name can exclude
                # the entry; unknown type, npm, malformed escapes, qualifiers
                # or conflicting names are not silently dropped.
                kind=FOREIGN_PURL_TYPES.get(eco)
                prefix='pkg:'+kind+'/' if kind else ''
                foreign_name=name.replace(':','/',1) if eco=='Maven' else name
                try:
                    valid=(bool(prefix) and isinstance(purl,str) and purl.startswith(prefix)
                           and not re.search(r'%(?![0-9a-fA-F]{2})',purl)
                           and not any(c in purl for c in '?#')
                           and unquote(purl[len(prefix):],encoding='utf-8',errors='strict')==foreign_name)
                except UnicodeError:
                    valid=False
                if not valid:findings.add(('nested','contradictory-ecosystem-purl'))
            continue
        target_scopes={scope for scope,values in folded.items() if name.casefold() in values}
        if report.NPM_NAME.fullmatch(name) is None:
            if target_scopes:
                for scope in target_scopes:findings.add((scope,'nonexact-npm-name'))
            else:
                findings.add(('nested','unclassifiable-npm-name'))
        for scope in target_scopes:
            if name not in names[scope]:findings.add((scope,'casefold-alias'))
        if 'purl' in pkg:
            try:decoded=decode_purl(purl)
            except (ValueError,UnicodeError):
                findings.add(('nested','unclassifiable-npm-purl'))
                continue
            purl_scopes={scope for scope,values in folded.items() if decoded.casefold() in values}
            if decoded!=name:
                # With conflicting identities, do not guess which is authoritative.
                for scope in target_scopes|purl_scopes or {'nested'}:
                    findings.add((scope,'name-purl-conflict'))
    return findings,False

def evaluate(archive,by_scope):
    require(set(by_scope)==set(LOCKS) and all(by_scope.values()),'nonempty nested lock inventory required')
    counts={'records':0,'withdrawn':0,'unresolved_records':0,'members':0}
    samples=[]
    ids=set();reasons={}
    with zipfile.ZipFile(archive) as z:
        infos=z.infolist()
        require(0<len(infos)<=report.MAX_DB_MEMBERS and
                sum(i.file_size for i in infos)<=report.MAX_DB_EXPANDED and
                len({i.filename for i in infos})==len(infos),'invalid archive inventory')
        counts['members']=len(infos)
        for info in infos:
            name=info.filename
            require(not name.startswith(('/', '\\')) and '\\' not in name and ':' not in name
                    and all(x not in ('','.', '..') for x in name.rstrip('/').split('/')),
                    'unsafe archive member identity')
            if info.is_dir():continue
            require(info.filename.endswith('.json') and 0<info.file_size<=report.MAX_ADVISORY,
                    'unclassifiable archive member')
            with z.open(info) as f:raw=f.read(report.MAX_ADVISORY+1)
            require(len(raw)==info.file_size,'advisory byte count mismatch')
            record=json.loads(raw.decode('utf-8'),object_pairs_hook=report._unique_object,parse_constant=report._reject_constant)
            findings,withdrawn=classify_identity(record,by_scope)
            aid=record['id']
            require(aid not in ids,'duplicate advisory identity')
            ids.add(aid);counts['records']+=1
            counts['withdrawn']+=int(withdrawn)
            if findings:
                counts['unresolved_records']+=1
                if len(samples)<SAMPLE_LIMIT:
                    samples.append({'public_id':safe_public_id(aid),
                                    'record_sha256':sha(raw),'reasons':sorted(reason for _,reason in findings)})
                for scope,reason in findings:
                    key=scope+':'+reason
                    reasons[key]=reasons.get(key,0)+1
    require(counts['records']>0,'empty archive records')
    require(len(json.dumps(samples,sort_keys=True,separators=(',',':')).encode('utf-8'))<=MAX_SAMPLE_BYTES,
            'diagnostic sample byte bound')
    return counts,dict(sorted(reasons.items())),samples
def run(commit,archive,expected,expected_lock):
    require(re.fullmatch(r'[0-9a-f]{40}',commit) is not None and HEX.fullmatch(expected) and HEX.fullmatch(expected_lock),'invalid identity input')
    require(gate.git('rev-parse','HEAD').decode().strip()==commit,'checkout mismatch')
    pins={};lock_hashes={}
    for scope,path in LOCKS.items():
        require(path==gate.LOCK,'scope mismatch')
        raw=gate.tracked_lock()
        require(0<len(raw)<=report.MAX_RECEIPT,'invalid lock byte count')
        pins[scope]=report.expected_inventory('package-lock.json',raw)
        lock_hashes[scope]=sha(raw)
        require(lock_hashes[scope]==expected_lock,'staged lock digest mismatch')
    with Path(archive).open('rb') as f:
        f.seek(0,2);require(0<f.tell()<=MAX_ZIP,'archive byte cap')
        f.seek(0);require(hashlib.file_digest(f,'sha256').hexdigest()==expected,'archive digest mismatch')
        f.seek(0);counts,reasons,samples=evaluate(f,pins)
    state='IDENTITY GUARD HOLD' if reasons else 'IDENTITY GUARD PASS'
    message=(f"{state}; commit={commit}; archive-sha256={expected}; nested-lock-sha256={lock_hashes['nested']}; "
            f"nested-pairs={len(pins['nested'])}; records={counts['records']}; "
            f"unresolved={counts['unresolved_records']}; reasons={json.dumps(reasons,sort_keys=True,separators=(',',':'))}; "
            f"samples={json.dumps(samples,sort_keys=True,separators=(',',':'))}")
    require(len(message.encode('utf-8'))<=MAX_SUMMARY_BYTES,'diagnostic summary byte bound')
    return message,2 if reasons else 0
def main():
    p=argparse.ArgumentParser()
    p.add_argument('--commit',required=True);p.add_argument('--archive',required=True);p.add_argument('--archive-sha256',required=True);p.add_argument('--lock-sha256',required=True)
    a=p.parse_args()
    try:message,code=run(a.commit,a.archive,a.archive_sha256,a.lock_sha256)
    except (OSError,ValueError,UnicodeError,RuntimeError,RecursionError,zipfile.BadZipFile,subprocess.CalledProcessError):
        message,code='IDENTITY GUARD HOLD (invalid or incomplete input)',2
    print(message)
    return code
if __name__=='__main__':sys.exit(main())
