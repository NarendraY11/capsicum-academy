/* Additive, read-only preparation for V5.6.1. NOT wired to app or storage. */
(function(root,factory){'use strict';if(typeof module==='object'&&module.exports)module.exports=factory();else root.CAP56CreateRouteResolver=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
 const canonicalKeys=['route','entry','item','anchor','lang'];const known=new Set([...canonicalKeys,'view','section']);
 const safe=s=>typeof s==='string'&&s.length>0&&s.length<=256&&!/[\u0000-\u001f\u007f]/u.test(s);
 const bad=reason=>({ok:false,reason,action:'read-only-not-found'});
 function create(registry,{publicLessonIds=[],anchors={}}={}){
  const by=new Map(), legacy=new Map(), handlers=new Map(), ids=new Set(publicLessonIds), allowedAnchors=new Map(Object.entries(anchors).map(([k,v])=>[k,new Set(v)]));
  for(const r of registry){if(!r||!safe(r.id)||by.has(r.id))throw Error('Invalid registry');by.set(r.id,Object.freeze({...r,legacy:Object.freeze({...r.legacy}),handler:r.handler?Object.freeze([...r.handler]):null}));if(r.legacy.view){let key=JSON.stringify([r.legacy.view,r.legacy.section||'']);if(legacy.has(key))throw Error('Ambiguous alias');legacy.set(key,r.id)}if(r.handler){let key=JSON.stringify(r.handler);if(handlers.has(key))throw Error('Ambiguous handler');handlers.set(key,r.id)}}
  function intent(entry,item,anchor,lang){const r=by.get(entry);if(!r||r.transient)return bad('unknown-or-transient-entry');if(r.item?(!safe(item)||!ids.has(item)):item!==undefined)return bad('item-not-allowed');if(anchor!==undefined&&(!safe(anchor)||!allowedAnchors.get(entry)?.has(anchor)))return bad('anchor-not-allowed');if(lang!==undefined&&!['en','hi','bi'].includes(lang))return bad('invalid-lang');return {ok:true,route:r.path,entry:r.id,...(item!==undefined?{item}:{}),...(anchor!==undefined?{anchor}:{}),...(lang!==undefined?{lang}:{})}}
  function resolve(search='',hash=''){
   if(typeof search!=='string'||search.length>8192||typeof hash!=='string')return bad('invalid-query');let raw=search.replace(/^\?/,'');try{decodeURIComponent(raw.replace(/\+/g,' '))}catch{return bad('malformed-percent-or-utf8')}
   let q=new URLSearchParams(raw),seen=new Set();for(let [k,v] of q){if(!known.has(k)||seen.has(k)||!safe(v))return bad('unknown-duplicate-or-unsafe-field');seen.add(k)}
   const hasNew=canonicalKeys.some(k=>q.has(k));const val=k=>q.has(k)?q.get(k):undefined;
   if(hasNew){if(!q.has('route')||!q.has('entry'))return bad('incomplete-canonical');const r=by.get(q.get('entry'));if(!r||r.path!==q.get('route'))return bad('invalid-route-entry-pair');return intent(r.id,val('item'),val('anchor'),val('lang'))}
   const view=q.get('view'),section=q.get('section');if(!view&&section)return bad('section-without-view');let entry=view?legacy.get(JSON.stringify([view,section||''])):'R01';if(!entry)return bad('unregistered-legacy-alias');let result=intent(entry);if(result.ok&&hash)result.notice='Legacy fragment ignored until anchor is source-verified';return result;
  }
  function serialize(value){if(!value||typeof value!=='object')return bad('invalid-intent');const r=by.get(value.entry);if(!r||r.path!==value.route)return bad('invalid-route-entry-pair');if(Object.keys(value).some(k=>!['ok','route','entry','item','anchor','lang','notice'].includes(k)))return bad('unexpected-intent-field');let v=intent(value.entry,value.item,value.anchor,value.lang);if(!v.ok)return v;let q=new URLSearchParams();for(let k of canonicalKeys)if(v[k]!==undefined)q.append(k,v[k]);return {ok:true,query:'?'+q.toString()}}
  function resolveHandler(name,argument){const entry=handlers.get(JSON.stringify([name,argument]));return entry?intent(entry):bad('unregistered-handler')}
  function lesson(item,lang){return intent('AUX01',item,undefined,lang)}
  return Object.freeze({resolve,serialize,resolveHandler,lesson});
 }
 return create;
});
