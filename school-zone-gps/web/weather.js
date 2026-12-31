// Fixed regional feeds. Never pass the user's location to a weather provider.
async function zoneWeather(req,path){
 if(req.method!=='GET')return new Response(null,{status:405});
 const radar=path==='/weather/rain';
 const cache=caches.default,key=new Request(new URL(path,req.url).href);
 const cached=await cache.match(key);if(cached)return cached;
 const merc=x=>6378137*x*Math.PI/180;
 const y=lat=>6378137*Math.log(Math.tan(Math.PI/4+lat*Math.PI/360));
 const box=[merc(-88.03605433596134),y(24),merc(-78.96394566403866),y(32)].join(',');
 const url=radar?'https://mapservices.weather.noaa.gov/eventdriven/rest/services/radar/radar_base_reflectivity/MapServer/export?bbox='+box+'&bboxSR=3857&imageSR=3857&size=1024,1024&format=png32&transparent=true&f=image':
 'https://aviationweather.gov/api/data/metar?bbox=24,-88,32,-79&format=json';
 try{
  const upstream=await fetch(url,{headers:{'User-Agent':'ZonePilotGPS/1.0 (school-zone-gps.luciano-barrios.workers.dev)'},signal:AbortSignal.timeout(12000)});
  if(!upstream.ok)throw Error();
  let body;
  if(radar){
   body=await upstream.arrayBuffer();
   if(body.byteLength<24||new DataView(body).getUint32(0)!==0x89504e47||new DataView(body).getUint32(16)!==1024)throw Error()
  }else{
   const rows=await upstream.json(),stations=new Map();
   for(const r of rows){
    const {icaoId:id,lat,lon,wspd,wdir,obsTime:t}=r;
    if(!id||![lat,lon,wspd,t].every(Number.isFinite)||wspd<0||t<Date.now()/1000-5400||t>Date.now()/1000+300||stations.get(id)?.t>=t)continue;
    stations.set(id,{id,lat,lon,t,mph:Math.round(wspd*1.15078),dir:Number.isFinite(wdir)&&wdir>=0&&wdir<=360?wdir:null})
   }
   if(!stations.size)throw Error();
   body=JSON.stringify([...stations.values()])
  }
  const res=new Response(body,{headers:{'Content-Type':radar?'image/png':'application/json','Cache-Control':'public,max-age=300','X-ZP-Fetched':String(Date.now())}});
  await cache.put(key,res.clone()).catch(()=>{});return res
 }catch{return new Response('Weather unavailable',{status:503,headers:{'Cache-Control':'no-store'}})}
}
