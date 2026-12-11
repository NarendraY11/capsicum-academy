"""Produce independently computed scikit-bio fixtures from public processed tables.
Keep feature order, counts, hashes, original dimensions and any bounded projection.
No farm data, raw sequence processing, or biological recommendations.
"""
import pathlib, sys, zipfile, hashlib, json, math, importlib.metadata as md
import numpy as np
from biom import load_table
from skbio.diversity.alpha import shannon, simpson, observed_features, pielou_e
from skbio.diversity import beta_diversity
p=pathlib.Path(sys.argv[1])
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
prior=json.loads(pathlib.Path("research/V5.5.10.1-MICROBIOME-RESULT.json").read_text())
out=[]
for key,url in [
 ("human","https://data.qiime2.org/2024.10/tutorials/filtering/table.qza"),
 ("soil","https://data.qiime2.org/2024.10/tutorials/chimera/atacama-table.qza")]:
 q=p/(key+".qza")
 with zipfile.ZipFile(q) as z:
  names=[n for n in z.namelist() if n.endswith("/data/feature-table.biom")]
  if len(names)!=1: raise ValueError("Unexpected table structure")
  b=p/(key+".biom");b.write_bytes(z.read(names[0]))
 t=load_table(str(b))
 hashes={"qza":sha(q),"biom":sha(b)}
 if key=="human":
  assert hashes=={"qza":prior["sha256_qza"],"biom":prior["sha256_biom"]}, "Original bytes changed"
  assert list(t.shape)==[prior["features"],prior["samples"]]
 ids=sorted(t.ids(axis="sample"))
 feature_ids=list(map(str,t.ids(axis="observation")))
 v=np.array([t.data(s,axis="sample") for s in ids],dtype=float)
 if not np.isfinite(v).all() or (v<0).any() or not np.equal(v,np.floor(v)).all(): raise ValueError("Not count data")
 if (v.sum(axis=1)>2**52-1).any(): raise ValueError("Unsafe integer")
 v=v.astype(np.int64)
 original_reads=int(v.sum())
 # Remove only globally zero features first; if still above UI bound,
 # deterministic top 5000 by total abundance, ties by feature ID.
 # This is a projection, not the full community, and is explicitly recorded.
 keep=[i for i in range(len(feature_ids)) if v[:,i].sum()>0]
 nonzero_features=len(keep)
 if len(keep)>5000:
  keep=sorted(sorted(keep,key=lambda i:(-int(v[:,i].sum()),feature_ids[i]))[:5000])
 if key=="human":
  assert len(keep)==len(feature_ids), "Human reference requires all features"
 v=v[:,keep]
 fids=[feature_ids[i] for i in keep]
 rows=[]
 for s,x in zip(ids,v):
  if not x.sum(): continue
  r=int(observed_features(x))
  rows.append(dict(sample=str(s),counts=x.tolist(),reads=int(x.sum()),richness=r,shannon=float(shannon(x)),simpson=float(simpson(x)),evenness=float(pielou_e(x)) if r>1 else None))
 assert len(rows)>=2
 a=[r["counts"] for r in rows[:8]]
 dm=beta_diversity("braycurtis",a,ids=[r["sample"] for r in rows[:8]])
 pairs=[dict(i=i,j=j,expected=float(dm[i,j])) for i in range(len(a)) for j in range(i+1,len(a))]
 if key=="human":
  for r,old in zip(rows[:3],prior["first_three"]):
   assert r["sample"]==old["sample"] and r["reads"]==old["reads"]
   assert all(abs(a-b)<=1e-10 for a,b in zip([r["richness"],r["shannon"],r["simpson"]],old["actual"]))
  for r,old in zip(pairs[:3],prior["first_three_pairs"]):
   assert (r["i"],r["j"])==(old["i"],old["j"]) and abs(r["expected"]-old["actual"])<=1e-10
 out.append(dict(name=key,url=url,hashes=hashes,original_features=t.shape[0],original_samples=t.shape[1],nonzero_features=nonzero_features,retained_features=len(keep),original_reads=original_reads,retained_reads=int(v.sum()),excluded_reads=original_reads-int(v.sum()),excluded_empty_samples=len(ids)-len(rows),feature_ids=fids,rows=rows,pairs=pairs,scope="Public processed count table; no taxonomy, ecology or operational inference. Soil table is input to chimera tutorial, not final chimera-filtered result."))
result=dict(packages={k:md.version(k) for k in ["scikit-bio","biom-format","numpy","scipy"]},datasets=out,tolerance=1e-10,operational_approval="HOLD")
(p/"fixtures.json").write_text(json.dumps(result,separators=(",",":"))+"\n")
print("Prepared independently calculated public count vectors; original human hashes and numerical examples verified",flush=True)
