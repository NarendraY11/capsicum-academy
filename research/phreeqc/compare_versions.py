"""Independent comparisons, preserving the original historical tolerance failure."""
import pathlib, re, math, json, hashlib, sys
p=pathlib.Path(sys.argv[1])
def sha(f): return hashlib.sha256(f.read_bytes()).hexdigest()
def parse(f):
    x=f.read_text(errors="replace")
    return x
def extract(t, pattern):
    m=re.search(pattern,t,re.M)
    if not m: raise ValueError("Missing "+pattern)
    a=[float(x) for x in m.groups()]
    if not all(map(math.isfinite,a)): raise ValueError("Nonfinite value")
    return a
num=r"([-+]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)"
def phase(t, name): return extract(t,r"^\s*"+name+r"\s+"+num+r"\s+"+num+r"\s+"+num+r"\s+")
def species(t,name): return extract(t,r"^\s*"+re.escape(name)+r"\s+"+num+r"\s+"+num+r"\s+"+num+r"\s+"+num+r"\s+"+num+r"\s+")
def batch(t):
    t=t[t.index("Reaction step 1."):]
    m=re.search(r"Reaction step\s+2\.",t)
    return t[:m.start()] if m else t
def metrics(a,b):
    b=batch(b)
    return [phase(a,"Calcite")[0],phase(a,"Gypsum")[0],phase(b,"Gypsum")[0],phase(b,"Anhydrite")[0],extract(b,r"^\s*Ca\s+([0-9.]+[eE][+-]\d+)\s+[0-9.]+[eE][+-]\d+\s*$")[0]]
names=["ex1_calcite_SI","ex1_gypsum_SI","ex2_gypsum_SI","ex2_anhydrite_SI","ex2_Ca_molality"]
def compare(v,e,t):
    return [dict(metric=n,actual=a,reference=b,absolute_tolerance=c,passed=abs(a-b)<=c) for n,a,b,c in zip(names,v,e,t)]
x1=parse(p/"ex1.out"); x2=parse(p/"ex2.out")
r1=parse(p/"upstream-ex1.out");r2=parse(p/"upstream-ex2.out")
actual=metrics(x1,x2); expected=metrics(r1,r2)
legacy=compare(actual,[.68,-.64,0,-.30,.01508],[.15,.15,.02,.10,.001])
matched=compare(actual,expected,[.005,.005,.005,.005,.000005])
modern={s:species(x1,s) for s in ["Ca+2","SO4-2","NaSO4-","CaSO4","MgSO4","H2O"]}
old={"Ca+2":[.009645,.002412,-2.016,-2.618,-.602],"SO4-2":[.01432,.002604,-1.844,-2.584,-.740],"NaSO4-":[.006631,.004478,-2.178,-2.349,-.170]}
gy=phase(x1,"Gypsum")
result={"release":"3.8.6-17100","upstream_commit":"74cdaf00f90b15b7a5bbc03f405eb2f8129aacf1","hashes":{f.name:sha(f) for f in p.glob("*") if f.is_file() and f.name!="comparison.json"},"matched":matched,"legacy_2013_unchanged":legacy,"gypsum_decomposition":{"manual":{"SI":-.64,"log_IAP":-5.22,"log_K":-4.58},"actual":{"SI":gy[0],"log_IAP":gy[1],"log_K":gy[2]},"manual_species_molality_activity_logs_gamma":old,"actual_species_molality_activity_logs_gamma":modern},"operational_approval":"HOLD"}
# Preserve original comparator result without treating the cross-version mismatch as a modern engine error.
result["version_matched_pass"]=all(x["passed"] for x in matched)
result["legacy_cross_version_pass"]=all(x["passed"] for x in legacy)
(p/"comparison.json").write_text(json.dumps(result,indent=2)+"\n")
print(json.dumps(result,indent=2),flush=True)
if not result["version_matched_pass"]: sys.exit("Version-matched reference mismatch")
if result["legacy_cross_version_pass"]: sys.exit("Expected historical discrepancy was not reproduced; investigate")
print("Pinned version-matched checks PASS; original cross-version comparison remains FAIL; operational HOLD")
