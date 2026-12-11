"""Public tomato disease observations, not capsicum or a disease forecast."""
import pathlib,sys,tarfile,hashlib,json,importlib.metadata as md
import numpy as np
import pandas as pd
import csv
from scipy.integrate import trapezoid
from statsmodels.stats.proportion import proportion_confint
p=pathlib.Path(sys.argv[1])
archive=p/"epifitter.tar.gz"
with tarfile.open(archive) as z:
    members=[m for m in z.getmembers() if m.isfile() and m.name.endswith("/data/PowderyMildew.txt")]
    if len(members)!=1: raise ValueError("Unexpected dataset archive")
    print("Dataset member:",members[0].name,flush=True)
    d=p/"PowderyMildew.txt"; d.write_bytes(z.extractfile(members[0]).read())
with d.open(newline="",encoding="utf-8") as stream:
    rows=list(csv.reader(stream,delimiter=" ",skipinitialspace=True))
assert rows[0]==["irrigation_type","moisture","block","time","sev"]
assert len(rows)==241 and all(len(r)==6 for r in rows[1:])
assert [int(r[0]) for r in rows[1:]]==list(range(1,241))
df=pd.DataFrame([r[1:] for r in rows[1:]],columns=rows[0])
for col in ["time","sev"]: df[col]=pd.to_numeric(df[col],errors="raise")
assert set(["irrigation_type","moisture","block","time","sev"]).issubset(df.columns)
curves=[]
for key,g in df.groupby(["irrigation_type","moisture","block"],observed=True):
    g=g.sort_values("time")
    t=g.time.to_numpy(dtype=float); y=g.sev.to_numpy(dtype=float)
    assert len(t)>=2 and np.isfinite(t).all() and np.isfinite(y).all() and (t>=0).all() and (np.diff(t)>0).all() and ((y>=0)&(y<=1)).all()
    area=float(trapezoid(y,t))
    curves.append(dict(id=[str(x) for x in key],rows=[dict(t=float(a),y=float(b)*100) for a,b in zip(t,y)],area=area*100,relative=area/float(t[-1]-t[0])))
assert sum(len(c["rows"]) for c in curves)==len(df)
# Three published epifitter vignette values (proportion-days).
drip=[c for c in curves if c["id"][0]=="Drip" and c["id"][1]=="High moisture"]
assert len(drip)==3
published=[]
for c,ref in zip(sorted(drip,key=lambda c:float(c["id"][2])),[13.153,13.804,13.370]):
    actual=c["area"]/100
    published.append(dict(id=c["id"],actual=actual,reference=ref,absolute_tolerance=0.000051,passed=abs(actual-ref)<0.000051))
print("Published vignette comparison:",json.dumps(published),flush=True)
aps=dict(id=["APS teaching example"],rows=[dict(t=t,y=y) for t,y in zip([0,2,5,6],[1,2,7,7.5])],area=23.75,relative=23.75/600)
assert abs(float(trapezoid([1,2,7,7.5],[0,2,5,6]))-aps["area"])<1e-12
wilson=[]
for n,k in [(100,12),(10,0),(10,10),(20,18),(30,27),(1,1)]:
    lo,hi=proportion_confint(k,n,alpha=.05,method="wilson")
    wilson.append(dict(n=n,k=k,low=float(lo),high=float(hi)))
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
r=dict(source="epifitter 1.0.0, Lage et al. 2019 organic tomato",upstream="bc6c02555f339de02cf8ec64064a6271c71bc173",archive_sha256=sha(archive),data_sha256=sha(d),packages={k:md.version(k) for k in ["scipy","statsmodels","pandas","numpy"]},observations=len(df),published_vignette=published,curves=curves,aps=aps,wilson=wilson,tolerance=1e-9,operational_approval="HOLD")
(p/"fixtures.json").write_text(json.dumps(r,indent=2)+"\n")
print("Prepared pinned dataset reference; published vignette mismatch is a separate mandatory failure gate")
