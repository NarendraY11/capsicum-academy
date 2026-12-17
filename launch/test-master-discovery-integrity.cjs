'use strict';

// Layer the one named resource over the exact already-accepted Master pilot.
// Keep the historical R1→Master and C08→R1 guards intact and separately invoked.
const assert=require('node:assert/strict'),exec=require('node:child_process').execFileSync;
const crypto=require('node:crypto'),fs=require('node:fs'),p=require('node:path');
const acorn=require('acorn');
const pilot='626e1188be910edb713f1f9e83e346f9155f3c8c';
const parentManifest='93d162e1e200dd9676d2758e83d2963b5249c7da27c6d939f23c918c71fc89fc';
const before=p.resolve(process.argv[2]||'.fruit-pilot-baseline'),after=p.resolve(__dirname,'..');
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const read=(root,name)=>fs.readFileSync(p.join(root,name));
const git=(root,...args)=>exec('git',['-C',root,...args],{encoding:'utf8'});
const manifest='release-online-manifest.json',release='release-online';
const edited=[
  '.github/workflows/operations.yml','.github/workflows/public-release.yml','launch/CURRICULUM-OVERLAY-20261217.md',
  'launch/audit-curriculum.cjs','launch/learn-dashboard.cjs','launch/test-curriculum-overlay.cjs'
];
const added=['launch/test-fruit-quality-discovery.py','launch/test-master-discovery-integrity.cjs'];
const shell='public/v5/shell.js',css='public/v5/ux/ui.css';

function allFiles(root,dir,disk=[]){
  for(const item of fs.readdirSync(p.join(root,dir),{withFileTypes:true})){
    const name=dir+'/'+item.name;
    if(item.isDirectory())allFiles(root,name,disk);
    else {assert.ok(item.isFile(),'Non-file in release: '+name);disk.push(name);}
  }
  return disk;
}
function hashes(root,names){
  const m=new Map();
  for(const file of names){
    assert.ok(fs.lstatSync(p.join(root,file)).isFile()&&!m.has(file),file);
    m.set(file,sha(read(root,file)));
  }
  return m;
}
function source(root){return hashes(root,git(root,'ls-files','--cached','-z').split('\0').filter(Boolean));}
function packageHashes(root){
  const names=allFiles(root,release),map=hashes(root,names);
  const rows=JSON.parse(read(root,manifest)).files;
  assert.deepEqual(rows.map(r=>release+'/'+r.path).sort(),names.sort(),'Manifest entries differ from disk');
  for(const row of rows){
    assert.ok(!p.isAbsolute(row.path)&&!row.path.split('/').includes('..'));
    assert.equal(map.get(release+'/'+row.path),row.sha256);
    assert.equal(fs.statSync(p.join(root,release,row.path)).size,row.bytes);
  }
  return new Map([...map].map(([name,hash])=>[name.slice(release.length+1),hash]));
}
function difference(a,b){
  const altered=[],fresh=[];
  for(const [name,hash] of a){
    assert.ok(b.has(name),'Existing item removed: '+name);
    if(b.get(name)!==hash)altered.push(name);
  }
  for(const name of b.keys())if(!a.has(name))fresh.push(name);
  return {altered:altered.sort(),added:fresh.sort()};
}
function learningShellRange(source){
  const matches=[],stack=[acorn.parse(source,{ecmaVersion:'latest'})];
  while(stack.length){
    const n=stack.pop();
    if(n.type==='VariableDeclarator'&&n.id.name==='capLearn')matches.push(n.init);
    for(const v of Object.values(n)){
      if(Array.isArray(v)){for(const item of v)if(item&&typeof item.type==='string')stack.push(item);}
      else if(v&&typeof v.type==='string')stack.push(v);
    }
  }
  assert.equal(matches.length,1,'Expected one native learning-shell initializer');
  const {start,end}=matches[0];
  return {outside:source.slice(0,start)+'/* exact learning UI scope */'+source.slice(end),inside:source.slice(start,end)};
}
assert.notEqual(before,after);
assert.equal(git(before,'rev-parse','HEAD').trim(),pilot,'Incorrect pilot Git baseline');
assert.equal(sha(read(before,manifest)),parentManifest,'Incorrect pilot package');
const original=source(before),baseFiles=packageHashes(before),candidate=packageHashes(after);
assert.deepEqual(difference(original,source(after)),{altered:edited.sort(),added:added.sort()},'Changed files outside the reviewed surface');
assert.deepEqual(difference(baseFiles,candidate),{altered:[shell,css].sort(),added:[]},'Only generated Learn shell and exact focus styling may change');
const originalShell=learningShellRange(read(before,release+'/'+shell).toString('utf8'));
const newShell=learningShellRange(read(after,release+'/'+shell).toString('utf8'));
assert.equal(sha(originalShell.outside),sha(newShell.outside),'Runtime change outside the existing Learn initializer');
assert.ok(!originalShell.inside.includes('capLearnFruitQuality')&&newShell.inside.includes('capLearnFruitQuality'));
const oldFocus='#view .cap-learn-reader-nav button:focus-visible,#view .cap-learn-dashboard :is(button,input,summary):focus-visible{outline:3px solid var(--accent);outline-offset:2px}';
const newFocus=oldFocus.replace('{outline:',',#view[data-cap-learn-surface=reference] #cap5515>h2:focus-visible{outline:');
const oldCss=read(before,release+'/'+css).toString('utf8');
assert.equal(oldCss.split(oldFocus).length,2,'Exact native Learn focus rule drifted');
assert.equal(sha(read(after,release+'/'+css)),sha(oldCss.replace(oldFocus,()=>newFocus)),'Only the original fruit heading focus outline may change');

for(const word of ['fetch','XMLHttpRequest','sendBeacon','localStorage','sessionStorage','indexedDB','CAP_SYNTH_STORAGE']){
  const n=new RegExp('\\b'+word+'\\b','g');
  assert.equal(originalShell.inside.match(n)?.length??0,newShell.inside.match(n)?.length??0,word+' use changed inside Learn');
}
assert.deepEqual(JSON.parse(read(after,'vercel.json')).git,{deploymentEnabled:false});
assert.deepEqual(JSON.parse(read(after,release+'/vercel.json')).git,{deploymentEnabled:false});
console.log(JSON.stringify({status:'PASS',parent:pilot,parentManifest,candidateManifest:sha(read(after,manifest)),
  trackedSourceRetained:original.size,releaseFilesRetained:baseFiles.size,releaseFilesChanged:[shell,css].sort(),
  nativeFruitQualitySha256:candidate.get('public/v5/quality5515.js'),
  routeAccountPrivacyAndRecordStoreFilesByteIdentical:true,gitDeployments:false},null,2));
