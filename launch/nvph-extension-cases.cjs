'use strict';
// Reviewed example-only content. Never registers a route, action or writer.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const metadata=require('./nvph-extension-cases.json'),overlay=require('./curriculum-overlay.json');
const coreIds=new Set(overlay.paths.flatMap(p=>p.steps.map(step=>step.id)));
function pair(p, label) {
  assert.deepEqual(Object.keys(p).sort(),['en','hi'],label);
  for(const value of Object.values(p)) {
    assert.ok(typeof value==='string'&&value.trim()===value&&value.length>=10&&value.length<=300,label);
    assert.ok(!/[<>\u0000-\u001f\u007f]/u.test(value),label+' plain text');
  }
  assert.ok(/[A-Za-z]/.test(p.en)&&!/\p{Script=Devanagari}/u.test(p.en),label+' English');
  assert.ok(/\p{Script=Devanagari}/u.test(p.hi),label+' Hindi');
}
function verifiedExamples(){
  assert.equal(metadata.version,1);
  assert.equal(metadata.scope,'learning-only-fictional-cases');
  pair(metadata.boundary,'practical boundary');
  assert.equal(metadata.cases.length,8);
  const ids=new Set(),chapters=new Set();
  for(const example of metadata.cases){
    assert.deepEqual(Object.keys(example).sort(),['check','entry','id','item','mode','prompt','sources']);
    assert.equal(example.entry,'AUX01');
    assert.equal(example.mode,'simulate');
    assert.ok(!ids.has(example.id)&&!chapters.has(example.item)&&coreIds.has(example.item));
    ids.add(example.id);chapters.add(example.item);
    assert.ok(example.sources.length>0);
    for(const ref of example.sources){
      assert.ok(Object.hasOwn(metadata.sources,ref));
      const source=metadata.sources[ref],url=new URL(source.url);
      assert.ok(['www.fao.org','ebook.icar.org.in','epubs.icar.org.in','nhb.gov.in','postharvest.ucdavis.edu'].includes(url.hostname)&&url.protocol==='https:');
      assert.ok(source.section && source.limit);
    }
    pair(example.prompt,example.id+' prompt');pair(example.check,example.id+' check');
  }
  return metadata.cases.map(({item,prompt,check})=>[item,{prompt,check}]);
}
function attachExamples(rows,boundary){
  const cases=new Map(rows);
  function append(parent,tag,en,hi){
    const node=document.createElement(tag);
    if(en)window.CAP_LOCALE.mark(node,en,hi);
    parent.append(node);
    return node;
  }
  return (parent,id)=>{
    const row=cases.get(id);
    if(!row||parent.id!=='capLearnGuideReader')return;
    const example=document.createElement('details');
    example.id='capLearnSimulatedExample';
    append(example,'summary','Simulated example','काल्पनिक उदाहरण');
    append(example,'p',boundary.en,boundary.hi);
    append(example,'p',row.prompt.en,row.prompt.hi);
    const check=append(example,'details','','');
    append(check,'summary','Check your reasoning','अपनी समझ जाँचें');
    append(check,'p',row.check.en,row.check.hi);
    parent.append(example);
  };
}
module.exports=function install(out){
  const file=path.join(out,'v5/shell.js'),s=fs.readFileSync(file,'utf8');
  assert.ok(s.includes('window.CAP_LEARN_SIMULATED_CASE?.(n,step.id)'),'Missing exact guided-reader hook');
  const anchor='const capStudy=';
  assert.equal(s.split(anchor).length,2,'Pinned guided renderer anchor drift');
  const data=JSON.stringify(verifiedExamples()),boundary=JSON.stringify(metadata.boundary);
  fs.writeFileSync(file,s.replace(anchor,()=> 'window.CAP_LEARN_SIMULATED_CASE=('+attachExamples.toString()+')('+data+','+boundary+');\n'+anchor));
  fs.appendFileSync(path.join(out,'v5/ux/ui.css'),[
    '',
    '#view #capLearnSimulatedExample{padding-inline:6px;margin-block:8px;border-inline-start:2px solid var(--line)}',
    '#view #capLearnSimulatedExample summary{min-height:44px;padding:9px 5px;cursor:pointer}',
    '#view #capLearnSimulatedExample summary:focus-visible{outline:3px solid var(--accent);outline-offset:2px}',
    ''
  ].join('\n'));
};
module.exports.verifiedExamples=verifiedExamples;
