"""Isolated public release smoke test. No credentials, no private farm data.
Use the FAO-endorsed KU Leuven AquaCrop Fortran release v7.3_typofix.
It is distinct from the FAO Python v7.3 distribution.
"""
import hashlib,json,pathlib,re,shutil,subprocess,tempfile,urllib.request,zipfile
BASE="https://api.github.com/repos/KUL-RSDA/AquaCrop/releases/tags/v7.3_typofix"
def get(url,limit):
    req=urllib.request.Request(url,headers={"User-Agent":"Capsicum-Academy-public-research-smoke","Accept":"application/vnd.github+json"})
    with urllib.request.urlopen(req,timeout=90) as r:
        data=r.read(limit+1)
    if len(data)>limit:raise RuntimeError("Download exceeded limit")
    return data
def unpack(data,target):
    import io
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        if sum(i.file_size for i in z.infolist())>500_000_000:raise RuntimeError("Archive too large")
        for i in z.infolist():
            if not (target/i.filename).resolve().is_relative_to(target.resolve()):
                raise RuntimeError("Unsafe ZIP path")
        z.extractall(target)
def main():
    j=json.loads(get(BASE,3_000_000))
    assets=j["assets"]
    print("Official release",j["tag_name"],"assets", [a["name"] for a in assets])
    def choose(fn):
        matches=[a for a in assets if a["name"].endswith(".zip") and fn(a["name"].lower())]
        if len(matches)!=1:raise RuntimeError("Expected one release asset, found "+str([a["name"] for a in matches]))
        return matches[0]
    binary=choose(lambda n:"linux" in n and ("x86_64" in n or "x64" in n))
    cases=[a for a in assets if a["name"].endswith(".zip") and ("test" in a["name"].lower() or "case" in a["name"].lower())]
    if len(cases)>1:raise RuntimeError("Multiple ambiguous test-case assets")
    case=cases[0] if cases else None
    with tempfile.TemporaryDirectory() as tmp:
        root=pathlib.Path(tmp)
        for a,target in [(binary,root/"bin")]+([(case,root/"case")] if case else []):
            data=get(a["browser_download_url"],200_000_000)
            digest=hashlib.sha256(data).hexdigest()
            if a.get("digest") and a["digest"]!="sha256:"+digest:raise RuntimeError("Release digest mismatch")
            print(a["name"],"sha256",digest)
            target.mkdir();unpack(data,target)
        bins=[x for x in (root/"bin").rglob("*") if x.is_file() and x.name.lower() in ("aquacrop","aquacrop.exe")]
        if len(bins)!=1:raise RuntimeError("Unexpected binary archive structure")
        lists=list((root/"case" if case else root/"bin").rglob("ListProjects.txt"))
        if len(lists)!=1:raise RuntimeError("Official project list absent or ambiguous; no native simulation claimed. Archive entries: "+str([str(p.relative_to(root)) for p in root.rglob("*")][:60]))
        case_dir=lists[0].parent.parent
        exe=case_dir/"aquacrop"
        if bins[0].resolve()!=exe.resolve():shutil.copyfile(bins[0],exe)
        exe.chmod(0o700)
        print("Example projects:",lists[0].read_text(errors="replace")[:1500])
        proc=subprocess.run([str(exe)],cwd=case_dir,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=480,check=False)
        print(proc.stdout.decode(errors="replace")[-6000:])
        if proc.returncode!=0:raise RuntimeError("Native AquaCrop process failed")
        ref=case_dir/"OUTP_REF";out=case_dir/"OUTP"
        if not ref.is_dir() or not out.is_dir():raise RuntimeError("Expected reference/output directory absent")
        refs=[p for p in ref.rglob("*") if p.is_file() and p.stat().st_size>0]
        matched=[]
        for p in refs:
            q=out/p.relative_to(ref)
            if q.is_file() and q.stat().st_size>0:
                matched.append((str(p.relative_to(ref)),p.read_bytes()==q.read_bytes()))
        if not matched:raise RuntimeError("No matching nonempty reference outputs generated")
        print("Reference files matched by name",len(matched),"byte-identical",sum(x[1] for x in matched))
        print(matched[:20])
        print("Native execution and output-presence check completed; scientific tolerances and calibration require separate review.")
if __name__=="__main__":main()
