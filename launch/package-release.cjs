'use strict';
// Assemble an inspectable release directory. Never deploy.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist-online'),out=path.join(root,'release-online');
assert.ok(fs.existsSync(path.join(dist,'index.html')),'Generate online build first');
assert.ok(!fs.existsSync(out),'Clean release directory required');
fs.mkdirSync(out);fs.cpSync(dist,path.join(out,'public'),{recursive:true,filter:p=>path.basename(p)!=='__synthetic_writer_inventory.json'});
fs.mkdirSync(path.join(out,'api'));fs.copyFileSync(path.join(root,'api/public-account.js'),path.join(out,'api/public-account.js'));
const config={framework:null,outputDirectory:'public',git:{deploymentEnabled:false},headers:[{source:'/(.*)',headers:[{key:'X-Content-Type-Options',value:'nosniff'},{key:'Referrer-Policy',value:'no-referrer'},{key:'X-Frame-Options',value:'DENY'},{key:'Cache-Control',value:'no-store'}]}]};
fs.writeFileSync(path.join(out,'vercel.json'),JSON.stringify(config,null,2)+'\n');
for(const file of ['sw.js','cloud','archive','api','manifest.webmanifest','__synthetic_writer_inventory.json'])assert.ok(!fs.existsSync(path.join(out,'public',file)),file);
assert.deepEqual(fs.readdirSync(path.join(out,'api')),['public-account.js']);
assert.ok(fs.existsSync(path.join(out,'public/online/privacy.html')));
// This file is not the offline worker in the source root. Ship the exact
// retirement script before hashing so the manifest covers the final public tree.
const retirement=fs.readFileSync(path.join(__dirname,'retire-worker.js'));
assert.equal(crypto.createHash('sha256').update(retirement).digest('hex'),
  '1ada10d9b3ab92d30e58fb12def55ead171240ea8359b9975097df7fdb0f62ab',
  'Retirement script changed: review the lifecycle before releasing');
fs.writeFileSync(path.join(out,'public/sw.js'),retirement,{flag:'wx'});
const files=[];
function walk(dir){for(const x of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){const p=path.join(dir,x.name);assert.ok(!x.isSymbolicLink());if(x.isDirectory())walk(p);else if(x.isFile()){const b=fs.readFileSync(p);files.push({path:path.relative(out,p).split(path.sep).join('/'),bytes:b.length,sha256:crypto.createHash('sha256').update(b).digest('hex')})}}}
walk(out);
fs.writeFileSync(path.join(root,'release-online-manifest.json'),JSON.stringify({files},null,2)+'\n');
console.log(JSON.stringify({status:'PASS',releaseFiles:files.length,releaseBytes:files.reduce((n,x)=>n+x.bytes,0),api:['public-account.js'],deploymentEnabled:false}));
