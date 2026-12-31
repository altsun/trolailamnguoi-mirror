"""Offline bounded event/wiring proof and frozen canonical comparator tests."""
import copy
import hashlib
import itertools
import json
from pathlib import Path
import subprocess
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import gate

A, B, C = "a"*40, "b"*40, "c"*40
WORKFLOW_SHA = "6d1598f20833461a61510336f5da7cf6eff5c9d498502b446e9b418881764570"
RUNNER_SHA = "f330a012fb89a0ca0e4a76701519113c4ce9b21e6b1d020b3a3b05469c6a93e6"


def require(ok, label):
    if not ok:
        raise AssertionError(label)


def meta():
    return {"full_name":gate.REPO,"default_branch":"main","owner":{"login":"altsun"},
            "private":False,"fork":False,"archived":False,"disabled":False}


def world(mode):
    env={"GITHUB_REPOSITORY":gate.REPO,"GITHUB_REPOSITORY_OWNER":"altsun",
         "GITHUB_EVENT_NAME":"push" if mode=="report" else "pull_request",
         "GITHUB_REF":"refs/heads/main" if mode=="report" else "refs/pull/7/merge",
         "GITHUB_SHA":A}
    p={"repository":meta()}
    if mode=="report":
        p.update(ref="refs/heads/main",before=B,after=A,forced=False,deleted=False,created=False)
    else:
        p.update(number=7, action="synchronize", pull_request={
            "head":{"repo":meta(),"sha":A},"base":{"repo":meta(),"sha":B,"ref":"main"}})
    return env,p,A


def perturb(mode, bits):
    e,p,h=world(mode)
    if not bits[0]: e["GITHUB_REPOSITORY"]="outside/repo"
    if not bits[1]: p["repository"]["private"]=0
    if not bits[2]: p["repository"]["fork"]=True
    if not bits[3]: p["repository"]["archived"]=None
    if not bits[4]: p["repository"]["disabled"]=True
    if not bits[5]: p["repository"]["default_branch"]="topic"
    if not bits[6]: e["GITHUB_EVENT_NAME"]="workflow_dispatch"
    if not bits[7]: e["GITHUB_REF"]="refs/heads/topic"
    if not bits[8]:
        if mode=="report": p["forced"]=True
        else: p["pull_request"]["head"]["repo"]["full_name"]="outside/repo"
    if not bits[9]:
        if mode=="report": p["deleted"]=True
        else: p["pull_request"]["base"]["ref"]="topic"
    if not bits[10]:
        if mode=="report": p["after"]=C
        else: p["pull_request"]["head"]["sha"]=C
    return e,p,h


def event_checks():
    count=admitted=fp=fn=0
    for mode,bits in itertools.product(("report","fixture"),itertools.product((False,True),repeat=11)):
        actual=gate.admitted(mode,*perturb(mode,bits))=="PASS"
        want=bits==(True,)*11
        count+=1;admitted+=actual;fp+=actual and not want;fn+=want and not actual
    require((count,admitted,fp,fn)==(4096,2,0,0),"event oracle")
    controls=[]
    for mode in ("report","fixture"):
        for flag in ("private","fork","archived","disabled"):
            for invalid in (True,0,"false",None):
                e,p,h=world(mode);p["repository"][flag]=invalid
                require(gate.admitted(mode,e,p,h)=="repository","typed flag")
                controls.append(flag)
            e,p,h=world(mode);del p["repository"][flag]
            require(gate.admitted(mode,e,p,h)=="repository","missing flag")
            controls.append(flag)
        e,p,h=world(mode);e["GITHUB_REPOSITORY_OWNER"]="outside"
        require(gate.admitted(mode,e,p,h)=="repository","owner");controls.append("owner")
        require(gate.admitted(mode,e,p,"0"*40)=="repository","precedence")
        e,p,h=world(mode);require(gate.admitted(mode,e,p,"0"*40)=="head","zero head")
        controls.append("zero head")
    for flag in ("forced","deleted","created"):
        for invalid in (True,0,None):
            e,p,h=world("report");p[flag]=invalid
            require(gate.admitted("report",e,p,h)=="transition","transition")
            controls.append(flag)
        e,p,h=world("report");del p[flag]
        require(gate.admitted("report",e,p,h)=="transition","missing transition");controls.append(flag)
    for value in ("0"*40,A,None):
        e,p,h=world("report");p["before"]=value
        require(gate.admitted("report",e,p,h)=="transition","before")
        controls.append("before")
    e,p,h=world("report");e["GITHUB_SHA"]=C
    require(gate.admitted("report",e,p,h)=="head","SHA mismatch");controls.append("SHA")
    e,p,h=world("fixture");p["number"]=True
    require(gate.admitted("fixture",e,p,h)=="pr","bool PR number");controls.append("PR number")
    # Exercise actual source predicate mutations and independent counterexamples.
    source=(HERE/"gate.py").read_text(encoding="utf-8")
    mutations=[
        ('meta.get(k) is False','meta.get(k) is not True',"report",1),
        ('all(payload.get(k) is False for k in ("forced", "deleted", "created"))',
         'all(payload.get(k) is False for k in ("deleted", "created"))',"report",8),
        ('all(payload.get(k) is False for k in ("forced", "deleted", "created"))',
         'all(payload.get(k) is False for k in ("forced", "created"))',"report",9),
        ('payload.get("after") != head','False',"report",10),
        ('not identity(left.get("repo"))','False',"fixture",8),
        ('right.get("ref") != "main"','False',"fixture",9),
        ('left.get("sha") != head','False',"fixture",10),
    ]
    for old,new,mode,axis in mutations:
        require(source.count(old)==1,"mutant source")
        bits=[True]*11;bits[axis]=False
        args=perturb(mode,bits)
        require(gate.admitted(mode,*args)!="PASS","original mutant control")
        ns={"__name__":"mutant","__file__":str(HERE/"gate.py")}
        exec(compile(source.replace(old,new),str(HERE/"gate.py"),"exec"),ns)
        require(ns["admitted"](mode,*args)=="PASS","surviving mutant")
    return {"worlds":count,"admitted":admitted,"fp":fp,"fn":fn,
            "reason_controls":len(controls),"source_mutants":len(mutations)}


def identity_checks():
    import importlib.util
    import tempfile
    import zipfile
    import runpy
    spec=importlib.util.spec_from_file_location("identity_check",HERE/"identity-check.py")
    identity=importlib.util.module_from_spec(spec);spec.loader.exec_module(identity)
    canonical=runpy.run_path(str(HERE/"test-npm-coverage.py"))
    module=canonical["module"];lock=canonical["LOCK"];pins=canonical["PIN"]
    make_record=canonical["record"];entry=canonical["entry"];receipt=canonical["receipt"];enc=canonical["enc"]
    name=canonical["NAME"];version=canonical["VERSION"]
    known={"nested":pins}
    unrelated=make_record("SYNTH-BASE",entry("dot-fixture-unlocked",versions=[version]))
    bad=[
        {"ranges":[{"type":"GIT","repo":"https://example.invalid/synthetic","events":[{"introduced":"0"}]}]},
        {"package":{"ecosystem":"npm ","name":name},"versions":[version]},
        {"package":{"ecosystem":"npm","name":"unlocked-name","purl":"pkg:npm/"+name},"versions":[version]},
        {"package":{"ecosystem":"PyPI","name":name,"purl":"pkg:npm/"+name},"versions":[version]},
        {"package":{"ecosystem":"npm","name":name.upper()},"versions":[version]},
        {"package":{"ecosystem":"npm","name":name,"purl":"pkg:npm/%GG"},"versions":[version]},
    ]
    reasons=("unscoped-affected-entry","nonexact-npm-ecosystem","name-purl-conflict",
             "contradictory-ecosystem-purl","casefold-alias","unclassifiable-npm-purl")
    valid=[
        entry("dot-fixture-unlocked",versions=[version]),
        {"package":{"ecosystem":"PyPI","name":name,"purl":"pkg:pypi/"+name},"versions":[version]},
        {"package":{"ecosystem":"npm","name":name,"purl":"pkg:npm/"+name},"versions":[version]},
    ]
    for row in valid:
        result,withdrawn=identity.classify_identity(make_record("SYNTH-POS",row),known)
        require(not result and not withdrawn,"distinct valid identity")
    for row,reason in zip(bad,reasons):
        result,_=identity.classify_identity(make_record("SYNTH-NEG",row),known)
        require(("nested",reason) in result,"specific identity reason "+reason)
    # Demonstrate three actual canonical false-clean counterexamples, with a
    # separately constructed conservative guard rejecting each in the same archive.
    with tempfile.TemporaryDirectory(prefix="synthetic-npm-identity-") as tmp:
        path=Path(tmp)/"all.zip"
        counterexamples=0
        for row,reason in zip(bad[:3],reasons[:3]):
            record=make_record("GHSA-2345-6789-cfgh",row)
            with zipfile.ZipFile(path,"w") as z:
                z.writestr("base.json",enc(unrelated));z.writestr("candidate.json",enc(record))
            raw=path.read_bytes();digest=hashlib.sha256(raw).hexdigest()
            result,code=module.verify(lock,path,digest,enc(receipt(set())),0)
            require(code==0 and not result["expected_tuples"],"canonical counterexample")
            counts,findings,samples=identity.evaluate(path,known)
            require(counts["unresolved_records"]==1 and findings["nested:"+reason]==1
                    and samples[0]["public_id"]=="GHSA-2345-6789-cfgh"
                    and samples[0]["record_sha256"]==hashlib.sha256(enc(record)).hexdigest(),"guard counterexample")
            counterexamples+=1
        with zipfile.ZipFile(path,"w") as z:
            z.writestr("base.json",enc(unrelated))
            z.writestr("foreign.json",enc(make_record("SYNTH-FOREIGN",valid[1])))
        counts,findings,samples=identity.evaluate(path,known)
        require(counts["records"]==2 and not findings and not samples,"foreign positive")
        from unittest.mock import patch
        digest=hashlib.sha256(path.read_bytes()).hexdigest()
        lock_digest=hashlib.sha256(lock).hexdigest()
        binding_controls=0
        with patch.object(gate,"git",return_value=(A+"\n").encode()), patch.object(gate,"tracked_lock",return_value=lock):
            summary,code=identity.run(A,path,digest,lock_digest)
            require(code==0 and "nested-lock-sha256="+lock_digest in summary,"bound positive")
            for args in ((C,path,digest,lock_digest),(A,path,"0"*64,lock_digest),(A,path,digest,"0"*64)):
                try: identity.run(*args)
                except ValueError: pass
                else: raise AssertionError("identity binding negative")
                binding_controls+=1

        with zipfile.ZipFile(path,"w") as z:
            for i in range(20):
                z.writestr(str(i)+".json",enc(make_record("SYNTH-"+str(i),bad[0])))
        counts,findings,samples=identity.evaluate(path,known)
        require(counts["unresolved_records"]==20 and len(samples)==16
                and all(s["public_id"] is None for s in samples),"bounded diagnostic")
        # Literal independent public-ID contract: standard GHSA, minimum and
        # maximum admitted CVE serial lengths. Oversize/unknown are null.
        oversized="CVE-2026-"+"7"*100000
        literal_ids=[
            ("GHSA-2345-6789-cfgh","GHSA-2345-6789-cfgh"),
            ("CVE-2026-1234","CVE-2026-1234"),
            ("CVE-2026-"+"7"*20,"CVE-2026-"+"7"*20),
            ("CVE-2026-123",None),("CVE-2026-"+"7"*21,None),
            (oversized,None),("SYNTH-UNKNOWN",None),("ghsa-2345-6789-cfgh",None),
        ]
        for value,expected in literal_ids:
            require(identity.safe_public_id(value)==expected,"literal public ID")
        with zipfile.ZipFile(path,"w") as z:
            for i,(value,_) in enumerate(literal_ids):
                z.writestr(str(i)+".json",enc(make_record(value,bad[0])))
        counts,findings,samples=identity.evaluate(path,known)
        require(counts["unresolved_records"]==len(literal_ids) and
                [item["public_id"] for item in samples]==[expected for _,expected in literal_ids],
                "actual bounded ID diagnostics")
        require(samples[5]["record_sha256"]==hashlib.sha256(enc(make_record(oversized,bad[0]))).hexdigest(),
                "oversize record digest")
        serialized=json.dumps(samples,sort_keys=True,separators=(",",":")).encode()
        require(len(serialized)<=8192 and oversized.encode() not in serialized,"sample byte bound")
        digest=hashlib.sha256(path.read_bytes()).hexdigest()
        with patch.object(gate,"git",return_value=(A+"\n").encode()), patch.object(gate,"tracked_lock",return_value=lock):
            message,code=identity.run(A,path,digest,lock_digest)
            require(code==2 and message.startswith("IDENTITY GUARD HOLD;") and
                    len(message.encode())<=12288 and oversized not in message,"actual summary byte bound")
        # Reintroduce both ID-bound omissions in actual guard source. The
        # helper then wrongly emits the oversized literal, while the separate
        # serialization cap still rejects the actual archive diagnostic.
        src=(HERE/"identity-check.py").read_text(encoding="utf-8")
        old_pattern="CVE-[0-9]{4}-[0-9]{4,20}"
        require(src.count(old_pattern)==1 and src.count("len(value)<=MAX_PUBLIC_ID_LENGTH")==1,"ID mutant source")
        weak=src.replace(old_pattern,"CVE-[0-9]{4}-[0-9]{4,}").replace("len(value)<=MAX_PUBLIC_ID_LENGTH","True")
        ns={"__name__":"id_mutant","__file__":str(HERE/"identity-check.py")}
        exec(compile(weak,str(HERE/"identity-check.py"),"exec"),ns)
        require(ns["safe_public_id"](oversized)==oversized,"ID omission mutant")
        try:ns["evaluate"](path,known)
        except ValueError as exc: require(str(exc)=="diagnostic sample byte bound","sample cap exact reason")
        else:raise AssertionError("sample byte cap omitted")
        # A separate source mutation removes the sample-byte cap in the
        # weakened guard; the independent summary cap still blocks output.
        cap='<=MAX_SAMPLE_BYTES'
        require(weak.count(cap)==1,"sample mutant source")
        weak=weak.replace(cap,"<=10**9")
        ns={"__name__":"cap_mutant","__file__":str(HERE/"identity-check.py")}
        exec(compile(weak,str(HERE/"identity-check.py"),"exec"),ns)
        _,_,large_samples=ns["evaluate"](path,known)
        require(len(json.dumps(large_samples).encode())>8192,"sample cap mutation witness")
        with patch.object(gate,"git",return_value=(A+"\n").encode()), patch.object(gate,"tracked_lock",return_value=lock):
            try:ns["run"](A,path,digest,lock_digest)
            except ValueError as exc:require(str(exc)=="diagnostic summary byte bound","summary cap exact reason")
            else:raise AssertionError("summary cap omitted")

        for raw in (b'{"id":"SYNTH","modified":NaN,"affected":[]}',
                    b'{"id":"X","id":"Y","modified":"2026-01-01T00:00:00Z","affected":[]}'):
            with zipfile.ZipFile(path,"w") as z:z.writestr("bad.json",raw)
            try: identity.evaluate(path,known)
            except ValueError: pass
            else: raise AssertionError("non-strict JSON admitted")
    source=(HERE/"identity-check.py").read_text(encoding="utf-8")
    mutants=[
        ("findings.add(('nested','unscoped-affected-entry'))","pass",0),
        ("findings.add(('nested','nonexact-npm-ecosystem'))","pass",1),
        ("for scope in target_scopes|purl_scopes or {'nested'}:","for scope in ():",2),
        ("if not valid:findings.add(('nested','contradictory-ecosystem-purl'))","if not valid:pass",3),
        ("if name not in names[scope]:findings.add((scope,'casefold-alias'))","if name not in names[scope]:pass",4),
        ("findings.add(('nested','unclassifiable-npm-purl'))","pass",5),
    ]
    for old,new,index in mutants:
        require(source.count(old)==1,"identity mutation token")
        ns={"__name__":"mutant","__file__":str(HERE/"identity-check.py")}
        exec(compile(source.replace(old,new),str(HERE/"identity-check.py"),"exec"),ns)
        result,_=ns["classify_identity"](make_record("SYNTH-MUTANT",bad[index]),known)
        require(("nested",reasons[index]) not in result,"identity omission mutant")
    return {"identity_positive":len(valid)+1,"identity_negative":len(bad)+2,
            "canonical_false_clean_counterexamples":counterexamples,
            "identity_omission_mutants":len(mutants),"diagnostic_bound":16,"identity_binding_negative":binding_controls,"public_id_literal_controls":len(literal_ids),
            "public_id_omission_mutant":1,"summary_defense_controls":2,"sample_byte_bound":8192,"summary_byte_bound":12288}


def preflight_checks(wf):
    import textwrap
    source=textwrap.dedent(wf.decode().split("# BEGIN_PRECHECKOUT\n",1)[1].split("          # END_PRECHECKOUT",1)[0])
    ns={"__name__":"preflight_syn"}
    exec(compile(source,"precheckout", "exec"),ns)
    checks=0
    for bits in itertools.product((False,True),repeat=11):
        args=perturb("report",bits)
        require(ns["admitted"]("report",*args)==gate.admitted("report",*args),"precheckout parity")
        checks+=1
    for meta_visibility in ("private","internal",None):
        e,p,h=world("report");p["repository"]["visibility"]=meta_visibility
        require(gate.admitted("report",e,p,h)==ns["admitted"]("report",e,p,h)=="repository","visibility")
    for reject in (gate.reject_constant,ns["reject_constant"]):
        try:json.loads('{"unused":NaN}',parse_constant=reject)
        except ValueError:pass
        else:raise AssertionError("non-JSON constant")
    return {"precheckout_worlds":checks,"visibility_negative":3,"strict_json_negative":2}


def lane_checks(runner):
    # Execute only the actual decision/printf suffix with synthetic strings:
    # no checkout, container, scanner, network, archive, or real provider data.
    import shutil
    import shlex
    marker="# These are distinct evidence lanes."
    text=runner.decode()
    require(text.count(marker)==1,"lane source")
    suffix=text[text.index(marker):]
    command=["bash","-s"] if sys.platform!="win32" and shutil.which("bash") else (
        ["wsl.exe","-d","Ubuntu-22.04","bash","-s"] if sys.platform=="win32" and shutil.which("wsl.exe") else None)
    if command is None:
        return {"lane_cli_cases":0,"lane_cli_not_run":"bash unavailable"}
    commit,image,lock,db,receipt=A,"synthetic-image","1"*64,"2"*64,"3"*64
    cov=f"TUPLE AGREEMENT FOR SUPPLIED SNAPSHOT; commit={commit}; image={image}; lock-sha256={lock}; archive-sha256={db}; receipt-sha256={receipt};"
    ident=f"IDENTITY GUARD PASS; commit={commit}; archive-sha256={db}; nested-lock-sha256={lock};"
    cases=[
        (0,cov,0,ident,2,0,"NO MATCHES (ADVISORY MATCH COVERAGE UNVERIFIED)",0,True,True),
        (0,cov,2,"IDENTITY GUARD HOLD",2,0,"NO MATCHES (ADVISORY MATCH COVERAGE UNVERIFIED)",2,True,False),
        (2,"NOT VERIFIED",0,ident,2,0,"NO MATCHES (ADVISORY MATCH COVERAGE UNVERIFIED)",2,False,False),
        (0,cov,2,"IDENTITY GUARD HOLD",0,1,"FINDINGS",2,True,False),
        (0,cov,0,ident.replace(lock,"0"*64),2,0,"NO MATCHES (ADVISORY MATCH COVERAGE UNVERIFIED)",2,True,False),
    ]
    for crc,coverage,identity_rc,identity,vrc,code,verdict,exitcode,tuple_ok,clear in cases:
        variables={"commit":commit,"image":image,"lock_sha":lock,"db_sha":db,"receipt_sha":receipt,
                   "crc":crc,"coverage":coverage,"identity_rc":identity_rc,"identity":identity,
                   "vrc":vrc,"code":code,"verdict":verdict}
        script="set -euo pipefail\nhold(){ printf '%s\\n' 'NOT SCANNED'; exit 2; }\n"
        script+="\n".join(key+"="+shlex.quote(str(value)) for key,value in variables.items())+"\n"+suffix
        p=subprocess.run(command,input=script.encode(),capture_output=True,timeout=20)
        require(p.returncode==exitcode and not p.stderr,"actual lane exit")
        require((b"Tuple coverage: TUPLE AGREEMENT" in p.stdout)==tuple_ok,"tuple evidence preservation")
        require((b"NO KNOWN FINDINGS" in p.stdout)==clear,"guard clearance")
        if verdict=="FINDINGS":
            require(b"FINDINGS (advisory match coverage unverified)" in p.stdout,"observed finding preserved")
    return {"lane_cli_cases":len(cases)}


def wiring(workflow, runner):
    # Known literal route/identity contract; exact wire bytes prevent extra
    # triggers/steps/options. Mutation controls test changed actual text.
    return (hashlib.sha256(workflow).hexdigest()==WORKFLOW_SHA
            and hashlib.sha256(runner).hexdigest()==RUNNER_SHA)


def main():
    # No assertions disabled by -O: explicit require and canonical unittest.
    for path,expected in gate.VENDOR.items():
        raw=(HERE/path).read_bytes().replace(b"\r\n",b"\n")
        require(gate.oid(raw)==expected,"canonical vendor bytes")
    wf=(gate.ROOT/".github/workflows/osv-dependency-report.yml").read_bytes().replace(b"\r\n",b"\n")
    runner=(HERE/"run.sh").read_bytes().replace(b"\r\n",b"\n")
    require(wiring(wf,runner),"exact wiring")
    cases=[(wf.replace(b"'tools/upstream/package-lock.json'",b"'README.md'"),runner),
           (wf.replace(b"contents: read",b"contents: write"),runner),
           (wf+b"  workflow_dispatch:\n",runner),
           (wf.replace(b"persist-credentials: false",b"persist-credentials: true"),runner),
           (wf,runner.replace(b"--network=none",b"--network=host")),
           (wf,runner.replace(b"--pull=never",b"--pull=always")),
           (wf,runner.replace(b"git show HEAD:tools/upstream/package-lock.json",b"cat README.md")),
           (wf,runner.replace(b"[[ \"$receipt_before\" == \"$receipt_after\" ]] || hold",b"true")),
           (wf,runner.replace(b"coverage_status",b"unused") if b"coverage_status" in runner else runner+b"\ntrue")]
    require(all((w,r)!=(wf,runner) and not wiring(w,r) for w,r in cases),"wire negatives")
    argv=[sys.executable,"-I","-B"]
    if sys.flags.optimize: argv.append("-O")
    # Explicit module path for the frozen sibling report in isolated mode.
    argv.extend(["-c","import sys,runpy; sys.path.insert(0,sys.argv.pop(1)); runpy.run_path(sys.argv.pop(1),run_name='__main__')",str(HERE),str(HERE/"test-npm-coverage.py")])
    p=subprocess.run(argv,check=False,capture_output=True,text=True,timeout=30)
    require(p.returncode==0,"canonical comparator tests")
    print(p.stderr.strip())
    print(json.dumps({**event_checks(),**identity_checks(),**preflight_checks(wf),**lane_checks(runner),"wiring_negative":len(cases),"canonical_tests_exit":p.returncode,
                      "scanner_invocations":0,"scope":"synthetic offline only"},sort_keys=True))


if __name__=="__main__":
    main()
