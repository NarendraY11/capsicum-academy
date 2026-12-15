/* Pure additive learning metadata; never changes existing content, scores, storage or HOLD. */
(function(root,factory){'use strict';if(typeof module==='object'&&module.exports)module.exports=factory();else root.CAP56CreateCurriculumIndex=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
 function create(data){
  if(!data||!Array.isArray(data.records)||!Array.isArray(data.edges)||!Array.isArray(data.pathways))throw Error('Invalid catalogue');
  const by=new Map(),incoming=new Map(),outgoing=new Map();for(const raw of data.records){let r=Object.freeze({...raw});if(!r.review_key||by.has(r.review_key))throw Error('Duplicate record');by.set(r.review_key,r);incoming.set(r.review_key,[]);outgoing.set(r.review_key,[])}
  const pairs=new Set();for(const raw of data.edges){let e=Object.freeze({...raw});let k=JSON.stringify([e.prerequisite,e.dependent]);if(!by.has(e.prerequisite)||!by.has(e.dependent)||pairs.has(k)||e.prerequisite===e.dependent)throw Error('Invalid dependency');pairs.add(k);incoming.get(e.dependent).push(e);outgoing.get(e.prerequisite).push(e)}
  const degree=new Map([...incoming].map(([k,v])=>[k,v.length])),q=[...degree].filter(([,n])=>n===0).map(([k])=>k);for(let i=0;i<q.length;i++)for(const e of outgoing.get(q[i])){const n=degree.get(e.dependent)-1;degree.set(e.dependent,n);if(n===0)q.push(e.dependent)}if(q.length!==by.size)throw Error('Dependency cycle');
  const paths=new Map();for(const raw of data.pathways){let r=Object.freeze({...raw});if(!by.has(r['Review key']))throw Error('Pathway endpoint missing');let p=paths.get(r.Pathway)||[];p.push(r);paths.set(r.Pathway,p)}for(const p of paths.values())p.sort((a,b)=>Number(a.Position)-Number(b.Position));
  const norm=s=>String(s??'').normalize('NFKC').toLowerCase().trim();
  function search({query='',stage='',difficulty='',type='',limit=100}={}){if(!Number.isSafeInteger(limit)||limit<1||limit>1000)throw Error('Invalid limit');const tokens=norm(query).split(/\s+/).filter(Boolean);return [...by.values()].filter(r=>(stage===''||String(stage)===r.stage)&&(difficulty===''||String(difficulty)===r.difficulty)&&(!type||type===r.asset_type)&&tokens.every(t=>norm([r.review_key,r.native_id,r.title_en,r.title_hi,r.asset_type].join(' ')).includes(t))).slice(0,limit)}
  function get(key){const record=by.get(key);if(!record)return null;return {record,prerequisites:[...incoming.get(key)],dependents:[...outgoing.get(key)],notice:'Proposed learning guidance only; not approval, access restriction or operational authorization.'}}
  function pathway(name,{guidedOnly=false}={}){return (paths.get(name)||[]).filter(r=>!guidedOnly||r.Scope==='Guided core spine').map(p=>({position:Number(p.Position),scope:p.Scope,record:by.get(p['Review key'])}))}
  // These are review IDs, not routes. Resolve only confirmed public native IDs through a caller-supplied allowlist.
  function publicContentId(key,allowlist=[]){let r=by.get(key);return r?.native_id&&allowlist.includes(r.native_id)?r.native_id:null}
  return Object.freeze({search,get,pathway,publicContentId,counts:Object.freeze({records:by.size,dependencies:pairs.size,pathways:paths.size}),baseline:data.baseline});
 }
 return create;
});
