const R=304.8,$=id=>document.getElementById(id);
const map=L.map('map').setView([27.95,-82.46],10);
let base=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,attribution:'Tiles © Esri'}).addTo(map),baseFallback=false;
base.on('tileerror',()=>{if(baseFallback)return;baseFallback=true;map.removeLayer(base);base=L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map)});
const schoolLayer=L.layerGroup().addTo(map),restrictedLayer=L.layerGroup().addTo(map),routeLayer=L.layerGroup().addTo(map),markerLayer=L.layerGroup().addTo(map),gpsLayer=L.layerGroup().addTo(map);
let schools=[],restrictedPlaces=[],SO=null,SD=null,AR=null,DEST=null,watch=null,timers={},lastReroute=0,isRerouting=false;
let activeOrigin=null;
function status(t,c=''){$('st').className='status '+c;$('st').textContent=t}
function progress(p,s,d=''){$('prog').style.display='block';$('fill').style.width=Math.max(0,Math.min(100,p))+'%';$('pct').textContent=Math.round(p)+'%';$('stage').textContent=s;$('detail').textContent=d}
async function j(url,opt={},ms=16000){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(url,{...opt,signal:c.signal});if(!r.ok)throw Error('HTTP '+r.status);return await r.json()}catch(e){if(e.name==='AbortError')throw Error('Request timed out');throw e}finally{clearTimeout(t)}}
async function searchAddr(q){return j('https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&countrycodes=us&q='+encodeURIComponent(q),{},10000)}
function labelAddr(x){const a=x.address||{},l1=[a.house_number,a.road].filter(Boolean).join(' ')||x.display_name.split(',')[0],l2=[a.city||a.town||a.village||a.county,a.state,a.postcode].filter(Boolean).join(', ');return[l1,l2]}
function auto(k){const inp=$(k),box=$(k+'s');inp.oninput=()=>{k==='o'?SO=null:SD=null;clearTimeout(timers[k]);const q=inp.value.trim();if(q.length<3){box.style.display='none';return}timers[k]=setTimeout(async()=>{try{const list=await searchAddr(q);box.innerHTML='';for(const x of list){const [a,b]=labelAddr(x),e=document.createElement('div');e.className='item';e.innerHTML='<b>'+a+'</b><small>'+b+'</small>';e.onclick=()=>{const v={lat:+x.lat,lon:+x.lon,label:x.display_name};k==='o'?SO=v:SD=v;inp.value=a+(b?', '+b:'');box.style.display='none'};box.appendChild(e)}box.style.display=list.length?'block':'none'}catch(_){box.style.display='none'}},250)}}
auto('o');auto('d');document.addEventListener('click',e=>{if(!e.target.closest('.field')){$('os').style.display='none';$('ds').style.display='none'}});
async function resolve(q,s){if(s)return s;const x=await searchAddr(q);if(!x.length)throw Error('Address not found');return{lat:+x[0].lat,lon:+x[0].lon,label:x[0].display_name}}
function gpsOnce(){return new Promise((res,rej)=>{if(!navigator.geolocation)return rej(Error('GPS unavailable'));navigator.geolocation.getCurrentPosition(p=>res({lat:p.coords.latitude,lon:p.coords.longitude,label:'Current location'}),e=>rej(Error(e.message||'Location unavailable')),{enableHighAccuracy:true,timeout:12000,maximumAge:3000})})}
async function route(a,b,wps=[],alts=false){const pts=[a,...wps,b],c=pts.map(p=>p.lon+','+p.lat).join(';'),tail='/'+c+'?overview=full&geometries=geojson&steps=true&alternatives='+(alts?'true':'false'),urls=['https://router.project-osrm.org/route/v1/driving'+tail,'https://routing.openstreetmap.de/routed-car/route/v1/driving'+tail];let err=[];for(const u of urls){try{const d=await j(u,{},16000);if(d.routes?.length)return d.routes;err.push('no route')}catch(e){err.push(e.message)}}throw Error('Routing service unavailable: '+err.join(' / '))}
function routeBox(r,pad=1.5){const c=r.geometry.coordinates;let x1=999,x2=-999,y1=99,y2=-99;for(const p of c){x1=Math.min(x1,p[0]);x2=Math.max(x2,p[0]);y1=Math.min(y1,p[1]);y2=Math.max(y2,p[1])}const mid=(y1+y2)/2,dy=pad/111,dx=pad/(111*Math.max(.2,Math.cos(mid*Math.PI/180)));return{xmin:x1-dx,ymin:y1-dy,xmax:x2+dx,ymax:y2+dy}}

// Florida rows extracted from https://nces.ed.gov/programs/edge/data/
// EDGE_GEOCODE_PUBLICSCH_2526.zip (STATE=FL) and EDGE_GEOCODE_PRIVATESCH_2324.zip.
// Each row contains the NCES ID, name, latitude and longitude.
const schoolDigest='de512bfec132555f928c6b9d52fca020bdf628a1b2f74affde99d1cdbb21ab6a';
const schoolCacheKey='fl-schools-'+schoolDigest;
let schoolRequest;
async function decodeSchools(raw){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
  const hash=Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==schoolDigest)throw Error('Invalid school file');
  const data=JSON.parse(raw);
  if(data.public?.length!==4274||data.private?.length!==2004)throw Error('Incomplete school file');
  return ['public','private'].flatMap(type=>data[type].map(([id,name,lat,lon])=>({
    id:type+':'+id,name,lat,lon,type
  })));
}
async function floridaSchools(){
  const label=$('cacheState');
  label.textContent='Loading Florida schools…';
  try{
    let list;
    try{
      const cached=localStorage.getItem(schoolCacheKey);
      if(cached)list=await decodeSchools(cached);
    }catch(_){}
    if(!list){
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),9000);
      try{
        const res=await fetch('fl-nces-2526-2324.json',{signal:controller.signal,cache:'no-store'});
        if(!res.ok)throw Error('School data HTTP '+res.status);
        const raw=await res.text();
        list=await decodeSchools(raw);
        try{
          localStorage.removeItem('schoolZoneGpsV10RegionCache');
          localStorage.setItem(schoolCacheKey,raw);
        }catch(_){}
      }finally{clearTimeout(timer)}
    }
    label.textContent='FL · NCES public 25–26 + private 23–24';
    return list;
  }catch(e){
    label.textContent='Florida schools unavailable';
    throw Error('Florida school data could not be verified. Check your connection and retry.');
  }
}
function loadSchools(){
  if(!schoolRequest)schoolRequest=floridaSchools().catch(e=>{schoolRequest=null;throw e});
  return schoolRequest;
}
loadSchools().catch(()=>{}); // Retry on demand after a failed preload.

// One vector layer for all visible zones. Keep all Florida points for validation.
function drawFloridaSchools(r){
  schoolLayer.clearLayers();
  if(!r)return;
  const b=routeBox(r,1.5);
  const features=[];
  const style={color:'#D93025',weight:2.5,fillColor:'#EA4335',fillOpacity:.13};
  for(const s of schools){
    if(s.lon<b.xmin||s.lon>b.xmax||s.lat<b.ymin||s.lat>b.ymax)continue;
    if(window.__szMap){
      features.push(turf.circle([s.lon,s.lat],R,{steps:56,units:'meters'}));
    }else{
      const label=document.createElement('span');
      label.textContent=s.name+' · 1,000 ft';
      L.circle([s.lat,s.lon],{...style,radius:R}).bindPopup(label).addTo(schoolLayer);
    }
  }
  if(features.length)L.geoJSON(turf.featureCollection(features),{style}).addTo(schoolLayer);
}
