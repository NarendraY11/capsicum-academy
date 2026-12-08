const assert=require("node:assert/strict"),handler=require("../api/mandi.js");
const key=process.env.AGMARKNET_API_KEY,realFetch=global.fetch;
async function call(method="GET",query={}){const h={};const out={headers:h};await handler({method,query},{setHeader(k,v){h[k]=v;},status(n){out.status=n;return this;},json(v){out.body=v;return this;}});return out;}
(async()=>{try{
delete process.env.AGMARKNET_API_KEY;assert.equal((await call()).status,503);assert.equal((await call("POST")).status,405);
process.env.AGMARKNET_API_KEY="fixture-key-not-a-real-credential";
const row={state:"Uttar Pradesh",commodity:"Capsicum",market:"Fixture market",district:"Fixture district",variety:"Fixture",arrival_date:"01/12/2020",modal_price:"1,200"};
global.fetch=async u=>{assert.equal(u.hostname,"api.data.gov.in");assert.equal(u.searchParams.get("api-key"),process.env.AGMARKNET_API_KEY);assert.equal(u.searchParams.get("filters[commodity]"),"Capsicum");return {ok:true,json:async()=>({records:[row,row,{...row,arrival_date:"31/02/2020"},{...row,commodity:"Tomato"},{...row,modal_price:"0"},{...row,arrival_date:"01/11/2020"},{...row,state:"Punjab"}]})};};
let o=await call();assert.equal(o.status,200);assert.equal(o.body.records.length,2);assert.equal(o.body.latestArrivalDate,"2020-12-01");assert.equal(o.body.rejectedRows,5);assert(!JSON.stringify(o).includes(process.env.AGMARKNET_API_KEY));
global.fetch=async()=>({ok:true,json:async()=>({records:[]})});o=await call();assert.equal(o.status,200);assert.equal(o.body.records.length,0);assert.equal(o.body.latestArrivalDate,null);assert.equal(o.headers["Cache-Control"],"no-store");
global.fetch=async()=>({ok:true,json:async()=>({records:[{...row,commodity:"Tomato"}]})});assert.equal((await call()).status,502);
for(const [status,code] of [[403,"UPSTREAM_AUTH_OR_ACCESS"],[429,"UPSTREAM_RATE_LIMIT"],[503,"UPSTREAM_HTTP_ERROR"],[400,"UPSTREAM_REQUEST_REJECTED"],[404,"UPSTREAM_RESOURCE_NOT_FOUND"]]){
global.fetch=async()=>({ok:false,status});o=await call();assert.equal(o.status,502);assert.equal(o.body.code,code);assert.equal(o.body.upstreamStatus,status);assert(!JSON.stringify(o).includes(process.env.AGMARKNET_API_KEY));
}
global.fetch=async()=>({ok:true,json:async()=>{throw Error("fixture")}});assert.equal((await call()).body.code,"UPSTREAM_INVALID_JSON");
global.fetch=async()=>({ok:true,json:async()=>({error:"fixture"})});assert.equal((await call()).body.code,"UPSTREAM_INVALID_SCHEMA");
global.fetch=async()=>{throw Error("fixture network failure")};assert.equal((await call()).body.code,"UPSTREAM_NETWORK_ERROR");
global.fetch=async()=>{throw new DOMException("fixture","TimeoutError")};assert.equal((await call()).body.code,"UPSTREAM_TIMEOUT");
assert.equal((await call("GET",{scope:"unknown"})).status,400);
global.fetch=async u=>{assert.equal(u.searchParams.get("filters[state.keyword]"),"Delhi");return {ok:true,json:async()=>({records:[{...row,state:"Delhi"},row]})}};o=await call("GET",{scope:"delhi"});assert.equal(o.status,200);assert.equal(o.body.records.length,1);assert.equal(o.body.records[0].state,"Delhi");console.log("Mandi endpoint mocked regression passed; no live government request was made");
}finally{global.fetch=realFetch;if(key===undefined)delete process.env.AGMARKNET_API_KEY;else process.env.AGMARKNET_API_KEY=key;}})().catch(e=>{console.error(e);process.exitCode=1});