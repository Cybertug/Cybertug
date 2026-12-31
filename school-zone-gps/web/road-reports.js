// Mounted at /road-reports by the ZonePilot Worker. Uses a separate KV prefix.
async function roadReports(req,env){
 const respond=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
 const kv=env.CONTROLS,now=Date.now(),prefix='zp-report-v1:';
 const ttl={police:30,crash:60,slow:20,work:120,closed:90,object:45,vehicle:45,flood:60};
 if(req.method==='GET'){
  const {keys}=await kv.list({prefix,limit:1000});
  return respond(keys.map(k=>k.metadata).filter(r=>r&&r.expires>now))
 }
 if(req.method!=='POST')return respond({},405);
 if(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('x-zp-report')!=='1')return respond({},403);
 if(!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>256)return respond({},400);
 const data=await req.json().catch(()=>null);
 if(!data||typeof data.kind!=='string'||!Object.hasOwn(ttl,data.kind)||!Number.isFinite(data.lat)||!Number.isFinite(data.lon)||data.lat<24.3||data.lat>31.01||data.lon< -87.7||data.lon> -79.8)return respond({},400);
 const {kind}=data,lat=Math.round(data.lat*2000)/2000,lon=Math.round(data.lon*2000)/2000;
 const bucket=Math.floor(now/60000);
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(bucket+'|'+req.headers.get('cf-connecting-ip')));
 const rate='zp-ratelimit:'+Array.from(new Uint8Array(digest).slice(0,12)).join('.');
 const count=Number(await kv.get(rate)||0);
 if(count>=4)return respond({},429);
 await kv.put(rate,String(count+1),{expirationTtl:120});
 const seconds=ttl[kind]*60,metadata={kind,lat,lon,at:now,expires:now+seconds*1000};
 await kv.put(prefix+kind+':'+lat+':'+lon,'1',{metadata,expirationTtl:seconds});
 return respond(metadata,201)
}
