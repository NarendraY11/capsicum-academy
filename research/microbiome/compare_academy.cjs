"use strict";
const fs=require("node:fs"),assert=require("node:assert/strict"),crypto=require("node:crypto"),path=require("node:path");
const p=process.argv[2],fixture=fs.readFileSync(path.join(p,"fixtures.json")),f=JSON.parse(fixture);
const calc=require("../../v5/validation550.js").cap55101.calc;
const app=require("../../v5/validation550.js").cap55101;
assert.equal(app.microbial,"HOLD");assert.equal(app.compatibility,"HOLD");assert.equal(f.tolerance,1e-10);
assert.equal(f.packages["scikit-bio"],"0.7.4");assert.equal(f.packages["biom-format"],"2.1.18");
let total=0;const datasets=[];
for(const d of f.datasets){
 let errors=[],checks=0,maximum=0,rows=[];
 function cmp(label,a,b){checks++;if(a===null||b===null){if(a!==b)errors.push({label,a,b});return}
  if(!Number.isFinite(a)||!Number.isFinite(b)){errors.push({label,a,b});return}
  const err=Math.abs(a-b);maximum=Math.max(maximum,err);if(err>f.tolerance)errors.push({label,a,b,err});
 }
 assert.ok(d.retained_features<=5000);assert.equal(d.feature_ids.length,d.retained_features);assert.ok(d.rows.length>=2);
 for(const r of d.rows){assert.equal(r.counts.length,d.retained_features);assert.equal(r.counts.reduce((s,x)=>s+x,0),r.reads);
  const q=calc.diversity(r.counts);assert.ok(q,"Actual Academy calculator rejected public counts");
  for(const k of ["richness","shannon","simpson","evenness"])cmp(r.sample+":"+k,q[k],r[k]);rows.push({sample:r.sample,reads:r.reads,actual:q,reference:{richness:r.richness,shannon:r.shannon,simpson:r.simpson,evenness:r.evenness}});
 }
 const pairs=d.pairs.map(q=>{const actual=calc.bray(d.rows[q.i].counts,d.rows[q.j].counts);cmp("bray:"+q.i+":"+q.j,actual,q.expected);return {...q,actual}});
 total+=checks;
 const {rows:ignore,pairs:ignore2,feature_ids:ignore3,...meta}=d;
 datasets.push({...meta,alpha_samples:rows.length,alpha_checks:rows.length*4,beta_checks:pairs.length,checks,max_absolute_error:maximum,passed:errors.length===0,errors,first_three:rows.slice(0,3),first_three_pairs:pairs.slice(0,3),all_rows:rows,all_pairs:pairs});
}
const result={packages:f.packages,fixture_sha256:crypto.createHash("sha256").update(fixture).digest("hex"),tolerance:f.tolerance,checks:total,datasets,passed:datasets.every(d=>d.passed),operational_approval:"HOLD"};
fs.writeFileSync(path.join(p,"comparison.json"),JSON.stringify(result,null,2)+"\n");
console.log(JSON.stringify({...result,datasets:datasets.map(({all_rows,all_pairs,...d})=>d)},null,2));
assert.ok(result.passed,"Direct JavaScript metric comparison failed");console.log("Actual Academy JavaScript public reference PASS; operational HOLD");
