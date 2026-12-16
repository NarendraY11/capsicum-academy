/* Build-only conversion of named writer handlers; never rewrite the checkout. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [root,acornPath]=process.argv.slice(2);
const acorn=require(acornPath);
const MAP={
 'index.html':['answer','mark','addLog','saveHybrid'],
 'v3.js':['v3done','v3plant','v3task','v3label','v3quote'],
 'study32/reader.js':['study32Submit'],
 'study33/reader.js':['cap33Done','cap33Submit'],
 'integration35/reader.js':['cap35Check'],
 'studio37/reader.js':['s37Boundary','s37MapApply','s37Zone','s37DeleteZone','s37AddItem','s37RemoveItem','s37Vendor','s37RemoveVendor','s37Cash'],
 'ops38/reader.js':['o38Limits','o38Quote','o38QuoteRemove'],
 'ops38/production50.js':['cap50Check','cap50Calculate','cap50QuickTarget'],
 'ops38/production-media.js':['cap51Watched'],
 'ops38/production-beginner.js':['cap52Lesson','cap52Save','cap52Remove','cap53Stage','cap53Loss','cap512Save','persist','cap516SavePlan','cap516TrialCalc'],
 'v5/education.js':['cap514Save','persist','cap515SaveLabel','cap515SaveSpray','cap517SaveLearning','cap517Submit'],
 'v5/ledger.js':['cap521Save','cap522Save','cap522Transfer','persist','cap523Save','cap523Event','append','cap524Add','saveCRM','cap525Add','cap525Quote','cap525Event','cap526Plan','cap526Line','cap526Quote','cap526Order','cap526Receipt','cap526Warranty','cap527Task','cap527Complete','cap527Rule','cap527Budget'],
 'v5/shell.js':['cap5Profile']
};
const LOCAL=new Set(['persist','append','saveCRM','s37Boundary','cap50Calculate']);
const fnTypes=new Set(['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression']);
const report={converted:[],held:[],directInlineHeld:[]};
function name(n,parent){
 if(n.type==='FunctionDeclaration')return n.id?.name;
 if(parent?.type==='AssignmentExpression'&&parent.right===n&&parent.left.type==='MemberExpression'&&parent.left.object.name==='window'&&!parent.left.computed)return parent.left.property.name;
 if(parent?.type==='VariableDeclarator'&&parent.init===n&&parent.id.type==='Identifier')return parent.id.name;
 return n.id?.name||'<anonymous>';
}
function ast(code){return acorn.parse(code,{ecmaVersion:'latest',sourceType:'script',allowHashBang:true,locations:true})}
function transform(code,file,targets,found){
 const tree=ast(code),calls=[],functions=new Map();
 function walk(n,parent,owner){
  if(!n||typeof n!=='object'||!n.type)return;
  if(fnTypes.has(n.type)){owner=n;functions.set(n,{name:name(n,parent),calls:[]});}
  if(n.type==='CallExpression'&&n.callee.type==='Identifier'&&(n.callee.name==='save'||LOCAL.has(n.callee.name))){
    const item={n,parent,owner,callee:n.callee.name};calls.push(item);
    if(owner)functions.get(owner).calls.push(item);
  }
  for(const [k,v] of Object.entries(n)){
    if(k==='loc'||k==='start'||k==='end')continue;
    if(Array.isArray(v))for(const x of v)walk(x,n,owner);
    else if(v&&typeof v==='object'&&v.type)walk(v,n,owner);
  }
 }
 walk(tree,null,null);
 const edits=[];
 for(const [fn,info] of functions){
  if((file==='v5/ledger.js'&&['cap524Import','cap524FeedSave'].includes(info.name))||(file==='integration35/reader.js'&&['cap35ImportRecords','cap35ImportMarket'].includes(info.name))||(file==='studio37/reader.js'&&info.name==='s37Import')){
   assert.equal(fn.body.type,'BlockStatement');edits.push({start:fn.body.start,end:fn.body.end,text:'{return CAP_R2.block("synthetic external import/feed held");}'});continue;
  }
  if(!targets.includes(info.name))continue;
  const applicable=info.calls.filter(x=>x.callee==='save'||LOCAL.has(x.callee));
  assert.ok(applicable.length,file+': named writer has no expected calls '+info.name);
  found.add(info.name);
  if(!fn.async)edits.push({start:fn.start,end:fn.start,text:'async '});
  for(const item of applicable){
    const n=item.n,p=item.parent;
    if(item.callee==='save'){
      assert.equal(n.arguments.length,0,'Unexpected save arguments');
      const value='(await (window.CAP_SYNTH_STORAGE?.ready?CAP_SYNTH_STORAGE.save():save()))';
      // Old handlers sometimes ignore save() and announce success anyway.
      // Stop their success continuation unless the authority confirms the save.
      if(p.type==='ExpressionStatement'&&p.expression===n)edits.push({start:p.start,end:p.end,text:'{if(!'+value+')return false;}'});
      else edits.push({start:n.start,end:n.end,text:value});
    }else{
      // Preserve result semantics and wait for the existing helper's return.
      edits.push({start:n.start,end:n.end,text:'(await '+code.slice(n.start,n.end)+')'});
    }
  }
  report.converted.push({file,handler:info.name,line:fn.loc.start.line,calls:applicable.map(x=>x.callee)});
 }
 for(const c of calls){
  const nm=functions.get(c.owner)?.name||'<top-level>';
  if(c.callee==='save'&&!targets.includes(nm))report.held.push({file,handler:nm,line:c.n.loc.start.line});
  if(LOCAL.has(c.callee)&&!targets.includes(nm)&&targets.includes(c.callee)&&!(file==='v5/ledger.js'&&['cap524Import','cap524FeedSave'].includes(nm))){
    // A transformed helper must never be used synchronously by an unconverted caller.
    throw Error('Unconverted caller of async helper: '+file+' '+nm+' -> '+c.callee);
  }
 }
 edits.sort((a,b)=>b.start-a.start||b.end-a.end);
 let last=code.length+1;
 for(const e of edits){assert.ok(e.end<=last,'Overlapping writer edits');code=code.slice(0,e.start)+e.text+code.slice(e.end);last=e.start;}
 ast(code);
 return code;
}
for(const [file,targets] of Object.entries(MAP)){
 const p=path.join(root,file),original=fs.readFileSync(p,'utf8'),found=new Set();let output;
 if(file.endsWith('.html')){
  output=original.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi,(whole,attr,code)=>attr.includes('src=')?whole:'<script'+attr+'>'+transform(code,file,targets,found)+'</script>');
  // Inline HTML/template auto-save handlers remain original R2-held. They are not
  // rewritten into fire-and-forget Promises or silently treated as saved.
  report.directInlineHeld=[...original.matchAll(/\bon(?:input|change|click)="[^"]*?\bsave\(\)/g)].map(m=>m[0].slice(0,140));
 }else output=transform(original,file,targets,found);
 for(const target of targets)assert.ok(found.has(target),'Missing exact writer '+file+':'+target);
 fs.writeFileSync(p,output,'utf8');
}
console.log(JSON.stringify({writerTransformation:report},null,2));
fs.writeFileSync(path.join(root,'__synthetic_writer_inventory.json'),JSON.stringify(report,null,2));
