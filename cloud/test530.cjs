const assert=require("node:assert/strict"),fs=require("fs"),vm=require("vm");
const ctx={window:{},TextEncoder,AbortSignal};vm.runInNewContext(fs.readFileSync("cloud/sync530.js","utf8"),ctx);const a=ctx.window.CAP530;
const snap=(legacy,records)=>({format:"capsicum-backup-v5",legacyState:legacy,structuredRecords:{version:1,records}});
const b=snap({a:1,b:1},[{id:"a",n:1}]),l=snap({a:2,b:1},[{id:"a",n:1},{id:"b",n:2}]),r=snap({a:1,b:2},[{id:"a",n:1},{id:"c",n:3}]);const prior=JSON.stringify(b);
assert.equal(a.plan(null,l,r).kind,"review");assert.equal(a.plan(null,b,b).kind,"equal");assert.equal(a.plan(b,l,b).kind,"push");assert.equal(a.plan(b,b,r).kind,"pull");assert.equal(a.plan(null,l,null).kind,"initial");
const p=a.plan(b,l,r);assert.equal(p.kind,"merge");assert.equal(JSON.stringify(p.candidate.legacyState),'{"a":2,"b":2}');assert.equal(p.candidate.structuredRecords.records.length,3);assert.equal(JSON.stringify(b),prior);
assert.equal(a.plan(b,l,snap({a:3,b:1},[])).kind,"conflict");assert.equal(a.plan(b,snap({a:1,b:1},[]),snap({a:1,b:1},[{id:"a",n:2}])).kind,"conflict");
assert.throws(()=>a.normalized(snap({},[{id:"a"},{id:"a"}])));assert.throws(()=>a.canonical(JSON.parse('{"__proto__":{}}')));
assert.equal(a.validConfig({enabled:false}),false);assert.equal(a.validConfig({enabled:true,url:"https://evil.com",publishableKey:"sb_publishable_abcdefghijklmnop"}),false);
assert.throws(()=>a.createClient({enabled:false},()=>{}));
const config={enabled:true,url:"https://ybvahrmdkyhofytiwtvn.supabase.co",publishableKey:"sb_publishable_abcdefghijklmnop"};const id="11111111-1111-1111-1111-111111111111";
(async()=>{let requests=[],response;const transport=async(url,opt)=>{requests.push({url,opt});return response};const ok=x=>({ok:true,status:200,json:async()=>x});const c=a.createClient(config,transport);
await assert.rejects(c.latest());response=ok({user:{id},access_token:"mock-token",expires_in:3600});await c.signin("test@example.invalid","mock-password");assert.equal(requests[0].opt.headers.Authorization,undefined);response=ok([]);assert.equal(await c.latest(),null);assert.equal(requests.at(-1).opt.headers.Authorization,"Bearer mock-token");assert.equal(requests.at(-1).opt.redirect,"error");response={ok:false,status:409};await assert.rejects(c.publish(0,b),/Concurrent/);response=ok([{revision:1,payload:b}]);assert.equal((await c.publish(0,b)).revision,1);assert.equal((await c.history(1)).revision,1);await assert.rejects(c.history(0),/valid revision/);await assert.rejects(c.publish(60,b),/limit/);response={ok:true,status:204};await c.signout();await assert.rejects(c.latest());console.log("V5.3.0 merge, isolation configuration, mocked authentication, revision conflict and logout tests passed.")})().catch(e=>{console.error(e);process.exitCode=1});

assert.equal(a.validConfig({enabled:true,url:"https://abcdefghijklmnopqrst.supabase.co",publishableKey:"sb_publishable_abcdefghijklmnop"}),false,"wrong Supabase project must be rejected");
