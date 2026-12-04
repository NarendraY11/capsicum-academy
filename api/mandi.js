// Capsicum Academy only. No client-side government API credentials.
module.exports=async function(req,res){
  res.setHeader("Cache-Control","no-store");
  if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"GET only"});}
  const key=process.env.AGMARKNET_API_KEY;
  if(!key)return res.status(503).json({error:"Government API key not configured. Use CSV import or official portal."});
  try{
    const url=new URL("https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070");
    url.search=new URLSearchParams({"api-key":key,format:"json",limit:"100","filters[state.keyword]":"Uttar Pradesh","filters[commodity]":"Capsicum"}).toString();
    const r=await fetch(url,{signal:AbortSignal.timeout(10000),redirect:"error"});
    if(!r.ok)throw Error("Upstream failed");
    const j=await r.json();
    if(!Array.isArray(j.records))throw Error("Invalid upstream response");
    const fields=["state","district","market","commodity","variety","grade","arrival_date","min_price","max_price","modal_price"];
    const records=j.records.filter(x=>x&&String(x.state).trim().toLowerCase()==="uttar pradesh"&&String(x.commodity).trim().toLowerCase()==="capsicum").slice(0,100).map(x=>Object.fromEntries(fields.map(k=>[k,String(x[k]??"").slice(0,180)])));
    res.setHeader("Cache-Control","public, s-maxage=900, stale-while-revalidate=300");
    return res.status(200).json({source:"AGMARKNET / data.gov.in",fetchedAt:new Date().toISOString(),records,limit:100});
  }catch{return res.status(502).json({error:"Official feed unavailable. No prices were substituted."});}
};