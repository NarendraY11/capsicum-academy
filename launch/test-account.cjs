'use strict';
const assert=require('node:assert/strict'),handler=require('../api/public-account.js');
const host='capsicum-academy.vercel.app';let calls=[];
function response(){return {code:200,headers:{},setHeader(k,v){this.headers[k]=v;return this},status(n){this.code=n;return this},json(v){this.body=v;return this},end(){return this}}}
async function call(body,headers={},method='POST'){const res=response();await handler({method,body,headers:{host,origin:'https://'+host,...headers}},res);return res}
const session={user:{id:'11111111-1111-4111-8111-111111111111',email:'test@example.invalid',email_confirmed_at:'2026-12-16',is_anonymous:false},access_token:'synthetic-access',refresh_token:'synthetic-refresh',expires_in:3600};
global.fetch=async(url,opts)=>{calls.push({url,opts});let p=new URL(url);assert.equal(p.origin,'https://ybvahrmdkyhofytiwtvn.supabase.co');let result=p.pathname.endsWith('/signup')?{id:session.user.id}:p.pathname.endsWith('/recover')?{}:p.pathname.endsWith('/logout')?{}:session;return {ok:true,status:200,json:async()=>result}};
(async()=>{
 delete process.env.CAP_ONLINE_ENABLED;assert.equal((await call({action:'login'})).code,503);
 process.env.CAP_ONLINE_ENABLED='true';
 delete process.env.CAP_EMAIL_REGISTRATION_ENABLED;delete process.env.CAP_GOOGLE_ENABLED;
 assert.equal((await call({action:'signup',email:'test@example.invalid',password:'synthetic-password-123'})).code,503);
 assert.equal((await call({action:'google'})).code,503);
 process.env.CAP_EMAIL_REGISTRATION_ENABLED='true';process.env.CAP_GOOGLE_ENABLED='true';
 assert.equal((await call({action:'login'},{origin:'https://wrong.example'})).code,403);
 assert.equal((await call({action:'login'},{host:'heading380.in',origin:'https://heading380.in'})).code,403);
 assert.equal((await call({action:'signup',email:'test@example.invalid',password:'short'})).code,400);
 assert.equal(calls.length,0);
 const google=await call({action:'google'});assert.equal(google.code,200);const u=new URL(google.body.url);assert.equal(u.origin,'https://ybvahrmdkyhofytiwtvn.supabase.co');assert.equal(u.searchParams.get('provider'),'google');assert.equal(u.searchParams.get('code_challenge_method'),'s256');assert.match(google.headers['Set-Cookie'],/__Host-cap-public-google=.*HttpOnly; Secure; SameSite=Strict/);
 assert.equal((await call({action:'google-confirm',code:'synthetic-code'})).code,400);
 const gc=await call({action:'google-confirm',code:'synthetic-code'},{cookie:google.headers['Set-Cookie'].split(';')[0]});assert.equal(gc.code,200);
 const signup=await call({action:'signup',email:'test@example.invalid',password:'synthetic-password-123'});
 assert.equal(signup.code,200);assert.match(signup.headers['Set-Cookie'],/__Host-cap-public-signup=.*HttpOnly; Secure; SameSite=Strict/);
 assert.equal(JSON.parse(calls.at(-1).opts.body).code_challenge_method,'s256');
 assert.equal((await call({action:'confirm',code:'synthetic-code'})).code,400);
 const confirmed=await call({action:'confirm',code:'synthetic-code'},{cookie:signup.headers['Set-Cookie'].split(';')[0]});assert.equal(confirmed.code,200);
 assert.equal(confirmed.body.refresh_token,undefined);
 const login=await call({action:'login',email:'test@example.invalid',password:'synthetic-password-123'});
 assert.equal(login.code,200);assert.match(login.headers['Set-Cookie'],/__Host-cap-public-refresh=.*HttpOnly; Secure; SameSite=Strict/);
 assert.equal(login.body.refresh_token,undefined);
 const refresh=await call({action:'refresh'},{cookie:login.headers['Set-Cookie'].split(';')[0]});assert.equal(refresh.code,200);
 const recovery=await call({action:'recovery',email:'test@example.invalid'});assert.equal(recovery.code,200);assert.match(decodeURIComponent(calls.at(-1).url),/recovery=1/);
 assert.equal((await call({action:'logout',access_token:'synthetic-access'})).code,204);
 console.log('PASS launch gate, origin restriction, signup, PKCE confirmation, session cookie, renewal, recovery request and logout (mock upstream)');
})().catch(e=>{console.error(e);process.exit(1)});
