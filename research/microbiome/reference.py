"""Processed public human microbiome feature counts, not a soil dataset.
Compare independent formulas against scikit-bio; no taxonomic or efficacy claims.
"""
import pathlib, sys, zipfile, hashlib, math, json
import numpy as np
import skbio
from biom import load_table
from skbio.diversity.alpha import shannon, simpson, observed_features
from skbio.diversity import beta_diversity
p=pathlib.Path(sys.argv[1])
q=p/"table.qza"
with zipfile.ZipFile(q) as z:
    names=[n for n in z.namelist() if n.endswith("/data/feature-table.biom")]
    if len(names)!=1: raise ValueError("Unexpected table structure")
    b=p/"table.biom"; b.write_bytes(z.read(names[0]))
t=load_table(str(b))
ids=sorted(t.ids(axis="sample"))
if len(ids)<2: raise ValueError("Insufficient samples")
rows=[]; vectors=[]
for i in ids:
    x=np.asarray(t.data(i,axis="sample"),dtype=float)
    if not np.isfinite(x).all() or (x<0).any() or not np.equal(x,np.floor(x)).all(): raise ValueError("Invalid counts")
    if x.sum()==0: continue
    vectors.append(x)
    p_i=[float(v/x.sum()) for v in x if v>0]
    expected=[len(p_i),-math.fsum(v*math.log(v) for v in p_i),1-math.fsum(v*v for v in p_i)]
    actual=[int(observed_features(x)),float(shannon(x)),float(simpson(x))]
    rows.append(dict(sample=str(i),reads=int(x.sum()),expected=expected,actual=actual,passed=all(abs(a-b)<=1e-10 for a,b in zip(actual,expected))))
if len(rows)<2: raise ValueError("Insufficient nonempty samples")
# First eight nonempty sorted samples: all pairwise Bray-Curtis distances.
v=vectors[:8]
dm=beta_diversity("braycurtis",v,ids=[r["sample"] for r in rows[:8]])
pairs=[]
for i in range(len(v)):
    for j in range(i+1,len(v)):
        a,b_=v[i],v[j]
        expected=float(np.abs(a-b_).sum()/(a+b_).sum())
        actual=float(dm[i,j])
        pairs.append(dict(i=i,j=j,expected=expected,actual=actual,passed=abs(expected-actual)<=1e-10))
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
result=dict(dataset="QIIME 2 2024.10 filtering tutorial, Moving Pictures human microbiome",url="https://data.qiime2.org/2024.10/tutorials/filtering/table.qza",sha256_qza=sha(q),sha256_biom=sha(b),skbio=skbio.__version__,features=t.shape[0],samples=t.shape[1],alpha_samples=len(rows),alpha_checks=3*len(rows),beta_checks=len(pairs),alpha_pass=all(r["passed"] for r in rows),beta_pass=all(r["passed"] for r in pairs),first_three=rows[:3],first_three_pairs=pairs[:3],all_alpha=rows,all_pairs=pairs,tolerance=1e-10,operational_approval="HOLD")
(p/"result.json").write_text(json.dumps(result,indent=2)+"\n")
print(json.dumps({k:v for k,v in result.items() if k not in ("all_alpha","all_pairs")},indent=2),flush=True)
if not result["alpha_pass"] or not result["beta_pass"]: sys.exit("Metric comparison failed")
print("Public count-table metric reference PASS; no soil or farm inference")
