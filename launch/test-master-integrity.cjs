'use strict';
const assert=require('node:assert/strict'),exec=require('node:child_process').execFileSync;
const crypto=require('node:crypto'),fs=require('node:fs'),p=require('node:path');
const r1='b409ec6ebb384c63beef03d2987840c23825ec73';
const r1Manifest='1a94aae26be93c6f9187a1bd42e5bdc0c52a2a9f79a255331b233a8938152972';
const before=p.resolve(process.argv[2]||'.master-baseline');
const after=p.resolve(__dirname,'..');
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const git=(root,...args)=>exec('git',['-C',root,...args],{encoding:'utf8'});
const read=(root,name)=>fs.readFileSync(p.join(root,name));
const release='release-online';
const manifest='release-online-manifest.json';
const reviewedEditedSource=new Set([
  '.github/workflows/public-release.yml','.github/workflows/operations.yml','launch/build.cjs','launch/test-learn-dashboard.py'
]);
const reviewedAddedSource=new Set([
  'launch/CURRICULUM-OVERLAY-20261217.md','launch/audit-curriculum.cjs','launch/curriculum-overlay.json',
  'launch/test-curriculum-overlay.cjs','launch/study-pathways.cjs','launch/test-study-pathways.py',
  'launch/learner-flow-polish.cjs','launch/test-learner-flow-polish.py','launch/nvph-extension-cases.cjs',
  'launch/nvph-extension-cases.json','launch/test-nvph-extension-cases.py','launch/test-master-integrity.cjs',
  'launch/test-master-preservation.py','launch/MASTER-LEARNING-IMPLEMENTATION-20261217.md'
]);
const reviewedEditedRelease=new Set(['public/v5/shell.js','public/v5/education.js','public/v5/ux/ui.js','public/v5/ux/ui.css']);
function checkedMap(root,names){
  const map=new Map();
  for(const file of names){
    assert.ok(!map.has(file),'Unexpected duplicate '+file);
    assert.ok(fs.lstatSync(p.join(root,file)).isFile(),'Not a regular file '+file);
    map.set(file,sha(read(root,file)));
  }
  return map;
}
function source(root){return checkedMap(root,git(root,'ls-files','--cached','-z').split('\0').filter(Boolean));}
function built(root){
  const disk=[]; const walk=dir=>{
    for(const x of fs.readdirSync(p.join(root,dir),{withFileTypes:true})){
      const file=dir+'/'+x.name;
      if(x.isDirectory())walk(file);
      else {assert.ok(x.isFile(),'Unexpected non-file '+file);disk.push(file);}
    }
  };
  walk(release);
  const map=checkedMap(root,disk),rows=JSON.parse(read(root,manifest)).files;
  assert.deepEqual(rows.map(x=>release+'/'+x.path).sort(),disk.sort(),'Manifest must list every output exactly once');
  for(const row of rows){
    assert.ok(!p.isAbsolute(row.path)&&!row.path.split('/').includes('..'),'Invalid manifest path');
    assert.equal(map.get(release+'/'+row.path),row.sha256,row.path+' manifest digest');
    assert.equal(fs.statSync(p.join(root,release,row.path)).size,row.bytes,row.path+' manifest size');
  }
  return new Map([...map].map(([k,v])=>[k.slice(release.length+1),v]));
}
function compare(label,oldFiles,newFiles,allowEdit,allowAdd){
  const changed=[],added=[];
  for(const [name,hash] of oldFiles){
    assert.ok(newFiles.has(name),label+' was removed: '+name);
    if(newFiles.get(name)!==hash){assert.ok(allowEdit.has(name),label+' changed outside scope: '+name);changed.push(name);}
  }
  for(const name of newFiles.keys())if(!oldFiles.has(name)){
    assert.ok(allowAdd.has(name),label+' added outside scope: '+name);added.push(name);
  }
  return {retained:oldFiles.size,changed:changed.sort(),added:added.sort()};
}
assert.notEqual(before,after);
assert.equal(git(before,'rev-parse','HEAD').trim(),r1,'Wrong live R1 source');
assert.equal(sha(read(before,manifest)),r1Manifest,'Wrong live R1 bytes');
const original=compare('Git source',source(before),source(after),reviewedEditedSource,reviewedAddedSource);
const emitted=compare('Packaged bytes',built(before),built(after),reviewedEditedRelease,new Set());
function only(file,from,to){
  const full=release+'/public/'+file,source=read(before,full).toString();
  assert.equal(source.split(from).length,2,'Pinned R1 token absent or ambiguous: '+file);
  assert.equal(sha(read(after,full)),sha(Buffer.from(source.replace(from,()=>to))),'Non-presentation bytes changed: '+file);
}
const exam=['release-online','public','v5','education.js'].join('/');
const line=read(before,exam).toString().split('\n').find(s=>s.startsWith('function renderExam(){'));
assert.ok(line?.endsWith(';practiceCopy()}'),'Pinned native exam render anchor');
only('v5/education.js',line,line.slice(0,-1)+';window.CAP_LEARN_GUIDE_RESULT?.()}');
only('v5/ux/ui.js',"const article=element('article','ux56-chapter');","const article=element('article','ux56-chapter');article.dataset.capLearnerResult=r.review_key;");
const {verifiedExamples}=require('./nvph-extension-cases.cjs');
assert.equal(verifiedExamples().length,8);
assert.deepEqual(JSON.parse(read(after,'vercel.json')).git,{deploymentEnabled:false});
assert.deepEqual(JSON.parse(read(after,release+'/vercel.json')).git,{deploymentEnabled:false});
console.log(JSON.stringify({status:'PASS',baseline:r1,baselineManifest:r1Manifest,candidateManifest:sha(read(after,manifest)),original,emitted,authAndPrivacyByteIdentical:true,gitDeployments:false},null,2));
