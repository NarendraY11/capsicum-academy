// Government data only; never synthesize prices or expose the API key.
function dateISO(s){
  const m=/^(\d{2})[/-](\d{2})[/-](\d{4})$/.exec(String(s??"").trim());
  const iso=m?m[3]+"-"+m[2]+"-"+m[1]:String(s??"").trim();
  if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))return null;
  const d=new Date(iso+"T00:00:00Z");
  return Number.isFinite(+d)&&d.toISOString().slice(0,10)===iso?iso:null;
}
function sanitize(rows,state){
  const fields=["state","district","market","commodity","variety","grade","arrival_date","min_price","max_price","modal_price"];
  let valid=[],seen=new Set();
  for(const x of rows.slice(0,100)){
    if(!x||String(x.state).trim().toLowerCase()!==state.toLowerCase()||String(x.commodity).trim().toLowerCase()!=="capsicum")continue;
    const date=dateISO(x.arrival_date),price=Number(String(x.modal_price??"").replaceAll(",",""));
    if(!date||date>new Date().toISOString().slice(0,10)||!Number.isFinite(price)||price<=0||!String(x.market??"").trim())continue;
    const row=Object.fromEntries(fields.map(k=>[k,String(x[k]??"").trim().slice(0,180)]));
    row.arrival_date=date;row.modal_price=String(price);
    const id=JSON.stringify(row);if(seen.has(id))continue;seen.add(id);valid.push(row);
  }
  return valid.sort((a,b)=>b.arrival_date.localeCompare(a.arrival_date));
}
module.exports=async function(req,res){
  res.setHeader("Cache-Control","no-store");
  if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"GET only"});}
  const scope=req.query?.scope??"up";if(!["up","delhi"].includes(scope))return res.status(400).json({error:"Unsupported scope"});const state=scope==="delhi"?"Delhi":"Uttar Pradesh";
  const key=process.env.AGMARKNET_API_KEY;
  if(!key)return res.status(503).json({error:"Government API key not configured. Use CSV import or official portal."});
  try{
    const url=new URL("https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070");
    url.search=new URLSearchParams({"api-key":key,format:"json",limit:"100","filters[state.keyword]":state,"filters[commodity]":"Capsicum"}).toString();
    const r=await fetch(url,{signal:AbortSignal.timeout(10000),redirect:"error"});
    if(!r.ok){
      const status=Number.isInteger(r.status)&&r.status>=100&&r.status<=599?r.status:null;
      const kind=status===401||status===403?"UPSTREAM_AUTH_OR_ACCESS":status===429?"UPSTREAM_RATE_LIMIT":status===400?"UPSTREAM_REQUEST_REJECTED":status===404?"UPSTREAM_RESOURCE_NOT_FOUND":"UPSTREAM_HTTP_ERROR";
      return res.status(502).json({error:"Official feed unavailable. No prices were substituted.",code:kind,upstreamStatus:status});
    }
    let j;
    try{j=await r.json()}catch{return res.status(502).json({error:"Official feed returned a non-JSON response. No prices were substituted.",code:"UPSTREAM_INVALID_JSON"})}
    if(!Array.isArray(j?.records))return res.status(502).json({error:"Official feed returned an unexpected response. No prices were substituted.",code:"UPSTREAM_INVALID_SCHEMA"});
    const records=sanitize(j.records,state);
    if(j.records.length&&!records.length)return res.status(502).json({error:"Official feed returned rows but none passed selected state capsicum/date/price validation. No substitute prices."});
    if(records.length)res.setHeader("Cache-Control","public, s-maxage=900, stale-while-revalidate=300");
    return res.status(200).json({source:"AGMARKNET / data.gov.in",state,fetchedAt:new Date().toISOString(),records,limit:100,upstreamRows:j.records.length,rejectedRows:j.records.length-records.length,latestArrivalDate:records[0]?.arrival_date??null});
  }catch(e){return res.status(502).json({error:"Official feed unavailable. No prices were substituted.",code:e?.name==="TimeoutError"||e?.name==="AbortError"?"UPSTREAM_TIMEOUT":"UPSTREAM_NETWORK_ERROR"});}
};