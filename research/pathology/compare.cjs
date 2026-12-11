"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),crypto=require("node:crypto");
const p=process.argv[2],raw=fs.readFileSync(path.join(p,"fixtures.json")),f=JSON.parse(raw),q=require("../../v5/validation550.js").cap5511.calc;
let checks=0,maxError=0;
function cmp(a,b){checks++;assert.ok(Number.isFinite(a)&&Number.isFinite(b));maxError=Math.max(maxError,Math.abs(a-b));assert.ok(Math.abs(a-b)<=f.tolerance,a+" vs "+b)}
const curves=[...f.curves,f.aps].map(c=>{let v=q.audpc(c.rows);assert.ok(v);cmp(v.area,c.area);cmp(v.relative,c.relative);return {id:c.id,n:c.rows.length,actual:v,expected:{area:c.area,relative:c.relative}}});
const intervals=f.wilson.map(c=>{let v=q.wilson(c.n,c.k);cmp(v.low,c.low);cmp(v.high,c.high);return {...c,actual:v}});
const r={source:f.source,upstream:f.upstream,archive_sha256:f.archive_sha256,data_sha256:f.data_sha256,fixtures_sha256:crypto.createHash("sha256").update(raw).digest("hex"),packages:f.packages,observations:f.observations,published_vignette:f.published_vignette,published_vignette_pass:f.published_vignette.every(x=>x.passed),public_curves:f.curves.length,checks,maxError,tolerance:f.tolerance,curves,intervals,direct_comparison_pass:true,passed:f.published_vignette.every(x=>x.passed),operational_approval:"HOLD"};
fs.writeFileSync(path.join(p,"result.json"),JSON.stringify(r,null,2)+"\n");
console.log(JSON.stringify(r,null,2));console.log("Actual Academy AUDPC and Wilson reference comparison PASS; no farm inference");
assert.ok(r.published_vignette_pass,"Published vignette comparison remains FAIL at unchanged tolerances; scientific gate HOLD");
