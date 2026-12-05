"""Run the official AquaCrop 7.3 Fortran Ottawa regression fixture.
Pinned release binary and source commit; no private farm inputs.
"""
import hashlib, json, pathlib, re, shutil, subprocess, tempfile, urllib.request, zipfile, io, difflib
BASE="https://api.github.com/repos/KUL-RSDA/AquaCrop/releases/tags/v7.3_typofix"
REV="5a688fdb2aae99d96dd7e0f10046530a8fdf88e5"
BINARY_SHA="cb018479b3b4c1352c9608eed5a680cee4a826622616cee6aaeb3fb09c33babe"
FILES="""DATA/21May.CAL DATA/AlfOttawaGDD.CRO DATA/Ottawa.CLI DATA/Ottawa.ETo DATA/Ottawa.MAN DATA/Ottawa.PLU DATA/Ottawa.SOL DATA/Ottawa.Tnx LIST/ListProjects.txt LIST/Ottawa.PRM OBS/Ottawa.OBS OUTP_REF/AllDone.OUT OUTP_REF/ListProjectsLoaded.OUT OUTP_REF/OttawaPRM1evaluation.OUT OUTP_REF/OttawaPRM2evaluation.OUT OUTP_REF/OttawaPRM3evaluation.OUT OUTP_REF/OttawaPRMday.OUT OUTP_REF/OttawaPRMharvests.OUT OUTP_REF/OttawaPRMseason.OUT PARAM/Ottawa.PPn SIMUL/AggregationResults.SIM SIMUL/DEFAULT.CRO SIMUL/DEFAULT.SOL SIMUL/DailyResults.SIM SIMUL/DailyResultsFullList.SIM SIMUL/EToData.SIM SIMUL/MaunaLoa.CO2 SIMUL/ParticularResults.SIM SIMUL/ParticularResultsFullList.SIM SIMUL/RainData.SIM SIMUL/TCrop.SIM SIMUL/TempData.SIM""".split()
def get(url,limit):
    req=urllib.request.Request(url,headers={"User-Agent":"Capsicum-Academy-public-research-smoke"})
    with urllib.request.urlopen(req,timeout=45) as r:
        data=r.read(limit+1)
    if len(data)>limit:raise RuntimeError("Download exceeded limit")
    return data
def canonical(p):
    # Only strip the explicitly documented variable creation timestamp, never numeric results.
    lines=p.read_text(encoding="ascii").splitlines()
    return [re.sub(r"Output created on \(date\) : \d{2}-\d{2}-\d{4}\s+at \(time\) : \d{2}:\d{2}:\d{2}", "Output created on (date) : <DATE> at (time) : <TIME>",line) for line in lines]
def main():
    j=json.loads(get(BASE,3_000_000))
    assets=[a for a in j["assets"] if a["name"]=="aquacrop-7.3-x86_64-linux.zip"]
    if len(assets)!=1:raise RuntimeError("Expected exact upstream Linux release")
    data=get(assets[0]["browser_download_url"],50_000_000)
    if hashlib.sha256(data).hexdigest()!=BINARY_SHA:raise RuntimeError("Binary archive digest mismatch")
    with tempfile.TemporaryDirectory() as tmp:
        root=pathlib.Path(tmp)
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            members=[i for i in z.infolist() if pathlib.PurePosixPath(i.filename).name=="aquacrop" and not i.is_dir()]
            if len(members)!=1 or members[0].file_size>100_000_000:raise RuntimeError("Unexpected executable")
            exe=root/"aquacrop";exe.write_bytes(z.read(members[0]));exe.chmod(0o700)
        for name in FILES:
            p=root/name;p.parent.mkdir(parents=True,exist_ok=True)
            p.write_bytes(get("https://raw.githubusercontent.com/KUL-RSDA/AquaCrop/"+REV+"/testcase/"+name,30_000_000))
        (root/"OUTP").mkdir()
        proc=subprocess.run([str(exe)],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=240,check=False)
        print(proc.stdout.decode(errors="replace")[-5000:])
        if proc.returncode:raise RuntimeError("Native AquaCrop process failed")
        refs=sorted((root/"OUTP_REF").glob("*.OUT"))
        if len(refs)!=8:raise RuntimeError("Missing expected reference outputs")
        failed=[]
        for p in refs:
            q=root/"OUTP"/p.name
            if not q.is_file() or q.stat().st_size==0:
                failed.append(p.name+" missing");continue
            a,b=canonical(p),canonical(q)
            if a!=b:
                failed.append(p.name);print("\n".join(list(difflib.unified_diff(a,b,fromfile=p.name+" reference",tofile=p.name+" actual",n=0))[:8]))
            else:print("Reference match:",p.name)
        if failed:raise RuntimeError("Reference mismatch: "+", ".join(failed))
        print("Native AquaCrop Ottawa fixture passed all",len(refs),"reference comparisons; not a local capsicum calibration.")
if __name__=="__main__":main()
