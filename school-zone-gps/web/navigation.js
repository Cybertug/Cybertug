
async function start(){
 const schoolOption=document.getElementById('avoid');
 try{schoolOption.checked=localStorage.getItem('zp.route.avoid')==='1'}catch{}
 schoolOption.addEventListener('change',()=>{
  try{localStorage.setItem('zp.route.avoid',schoolOption.checked?'1':'0')}catch{}
 });
 const arrowIcon='<svg viewBox="0 0 56 56" aria-hidden="true"><path d="M28 4L50 49L28 40L6 49Z" fill="#087bff" stroke="#fff" stroke-width="4.5" stroke-linejoin="round"/><path d="M28 10L28 37.6L45.5 44.7Z" fill="#0953d7"/></svg>';
 const boot=async (urls,key)=>{
 for(const src of urls){try{await new Promise((yes,no)=>{const tag=document.createElement('script');tag.src=src;const timer=setTimeout(()=>{tag.remove();no()},15000);tag.onload=()=>{clearTimeout(timer);yes()};tag.onerror=()=>{clearTimeout(timer);no()};document.head.append(tag)});if(window[key])return}catch(_){}}
 throw Error('Unable to load '+key+'. Reload to retry.')
 };
 const cdn=p=>['https://cdn.jsdelivr.net/npm/'+p,'https://unpkg.com/'+p];
 const appearance=document.getElementById('appearance'),systemDark=matchMedia('(prefers-color-scheme: dark)');
 try{const pref=localStorage.getItem('zonepilot.theme');if(['dark','light','system'].includes(pref))appearance.value=pref}catch{}
 function theme(){
  const mode=appearance.value==='system'?(systemDark.matches?'dark':'light'):appearance.value;
  document.documentElement.dataset.theme=mode;window.paintNight?.(mode==='dark')
 }
 appearance.onchange=()=>{try{localStorage.setItem('zonepilot.theme',appearance.value)}catch{}theme()};
 systemDark.addEventListener('change',theme);theme();
 let ok=false;
try{ok=await new Promise(resolve=>{
const el=document.createElement('script'), timer=setTimeout(()=>resolve(false),10000);
window.zpReady=()=>{clearTimeout(timer);resolve(!!window.google?.maps?.Map)};
el.onerror=()=>{clearTimeout(timer);resolve(false)};
el.src='https://maps.googleapis.com/maps/api/js?loading=async&v=weekly&callback=zpReady&key=__ZP_BROWSER_KEY__';
document.head.append(el)
})}catch{}
if(ok){(function(){const G=google.maps;
let gm,nav,info,coursePin,seq=0;const active=new Set(),events=[];
const latLng=([lat,lng])=>({lat,lng});
function group(){const layers=[];return {addTo(){return this},push(item){layers.push(item);active.add(item)},clearLayers(){info?.close();for(const x of layers.splice(0)){active.delete(x);G.event.clearInstanceListeners(x);x.setMap(null)}return this}}}
function layer(make){return {bindPopup(html){this.html=html;return this},addTo(target){const obj=make();this.setLatLngs=pts=>obj.setPath(pts.map(latLng));if(obj.getPath)this.path=obj.getPath();obj.setMap(gm);target.push(obj);if(this.html)obj.addListener('click',e=>{info.setContent(this.html);info.setPosition(e.latLng||obj.getPosition());info.open({map:gm})});return this}}}
const paint=o=>({strokeColor:o.color,strokeWeight:o.weight??2,strokeOpacity:o.opacity??1,fillColor:o.fillColor||o.color,fillOpacity:o.fillOpacity??.18});
function weatherLayers(m){
 const clock=t=>new Date(t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
 const controls=m.controls[G.ControlPosition.LEFT_CENTER];
 const layers=['rain','wind'].map(key=>{
  const rain=key==='rain',label=rain?'Rain':'Wind',pref='zp.weather.'+key;
  let on=false,request,timer,overlay,url,stations=[],pins=[],revision=0;
  try{on=localStorage.getItem(pref)==='on'}catch{}
  const chip=document.createElement('div');
  chip.style.cssText='white-space:pre-line;pointer-events:none;background:#142435e8;color:#fff;font:600 11px/1.45 system-ui;border-radius:10px;padding:6px 9px;margin:5px;box-shadow:0 1px 5px #0003';
  chip.hidden=true;controls.push(chip);
  const wind=s=>!s.mph?'Calm':(s.dir==null?'VRB':['N','NE','E','SE','S','SW','W','NW'][Math.round(s.dir/45)%8])+' '+s.mph+' mph';
  function drawWind(){
   if(!stations.length||!on)return;
   const c=m.getCenter(),bounds=m.getBounds();if(!c||!bounds)return;
   const miles=s=>Math.hypot((s.lon-c.lng())*61,(s.lat-c.lat())*69);
   const rows=stations.filter(s=>Date.now()-s.t*1000<5400000).sort((a,b)=>miles(a)-miles(b));
   const nearest=rows[0];
   const msg=nearest&&miles(nearest)<=60?'Wind · '+wind(nearest)+'\n'+nearest.id+' · '+Math.round(miles(nearest))+' mi · '+clock(nearest.t*1000):'No nearby wind report';
   if(chip.textContent!==msg)chip.textContent=msg;
   const visible=[],spacing=360/(256*2**m.getZoom());
   for(const s of rows){
    if(!bounds.contains({lat:s.lat,lng:s.lon})||visible.some(v=>Math.hypot(v.lat-s.lat,v.lon-s.lon)<spacing*96))continue;
    visible.push(s);if(visible.length===22)break
   }
   for(const p of pins)if(!visible.includes(p.station))p.setMap(null);
   pins=pins.filter(p=>visible.includes(p.station));
   for(const s of visible){
    if(pins.some(p=>p.station===s))continue;
    const pin=new G.Marker({map:m,position:{lat:s.lat,lng:s.lon},clickable:false,zIndex:80000,
     icon:{path:'M-40 -13 H40 V10 H5 L0 15 L-5 10 H-40 Z',fillColor:'#113f61',fillOpacity:.94,strokeColor:'#fff',strokeWeight:1.5,anchor:new G.Point(0,15),labelOrigin:new G.Point(0,-1)},
     label:{text:wind(s),color:'#fff',fontSize:'11px',fontWeight:'700'}});
    pin.station=s;pins.push(pin)
   }
  }
  function clear(){
   overlay?.setMap(null);overlay=null;if(url)URL.revokeObjectURL(url);url=null;
   pins.forEach(p=>p.setMap(null));pins=[];stations=[]
  }
  async function refresh(){
   const id=++revision;clearTimeout(timer);request?.abort();chip.hidden=!on;
   if(!on){clear();return}
   if(!stations.length&&!overlay)chip.textContent=label+' · Loading…';
   request=new AbortController();
   try{
    const r=await fetch('/weather/'+key,{signal:request.signal,cache:'no-cache'});
    if(!r.ok)throw Error();
    const data=rain?await r.blob():await r.json();
    if(id!==revision)return;
    clear();
    if(rain){
     if(data.type!=='image/png')throw Error();
     url=URL.createObjectURL(data);
     overlay=new G.GroundOverlay(url,{west:-88.03605433596134,east:-78.96394566403866,south:24,north:32},{opacity:.55,clickable:false});
     overlay.setMap(m);
     chip.textContent='Rain · NOAA radar\nFetched '+clock(Number(r.headers.get('X-ZP-Fetched'))||Date.now())
    }else{
     if(!data.length)throw Error();
     stations=data;drawWind()
    }
    timer=setTimeout(refresh,300000)
   }catch{
    if(id!==revision)return;
    clear();chip.textContent=label+' unavailable';timer=setTimeout(refresh,60000)
   }
  }
  const listener=rain?null:m.addListener('idle',drawWind);
  const poll=rain?null:setInterval(()=>{if(on&&window.__navFollowing)drawWind()},5000);
  function mount(anchor){
   const button=document.createElement('button'),info=document.createElement('small');
   button.type='button';button.className='switch zpWeather';button.textContent=label;
   info.className='zpWeather';info.style.cssText='margin:6px 12px 12px;line-height:1.4';
   info.textContent=rain?'NOAA MRMS · Radar reflectivity · Updated every 5 min':'NOAA METAR · Wind from · mph · Distance from map center';
   const paint=()=>{button.setAttribute('aria-pressed',String(on));info.style.display=on?'block':'none'};
   button.onclick=()=>{on=!on;try{localStorage.setItem(pref,on?'on':'off')}catch{}paint();refresh()};
   anchor.after(button,info);paint();return info
  }
  if(on)refresh();
  return {mount,remove(){on=false;refresh();listener?.remove();clearInterval(poll);const i=controls.getArray().indexOf(chip);if(i>=0)controls.removeAt(i)}}
 });
 return {mount(anchor){for(const l of layers)anchor=l.mount(anchor)},remove(){layers.forEach(l=>l.remove());document.querySelectorAll('.zpWeather').forEach(n=>n.remove())}}
}
function installAir(m){
 const weather=weatherLayers(m);
 const pref='zp.airQuality.v1',colors=['','#00e400','#ffdf00','#ff7e00','#ff0000','#99004c','#4c0026'];
 let enabled=false,layer,timer,request,revision=0;
 try{enabled=localStorage.getItem(pref)==='on'}catch{}
 const chip=document.createElement('div');
 chip.style.cssText='background:#172434ed;color:white;font:600 11px system-ui;border-radius:10px;padding:6px 9px;margin:5px;box-shadow:0 1px 5px #0003';
 chip.hidden=true;m.controls[G.ControlPosition.LEFT_CENTER].push(chip);
 function reset(){
  revision++;clearTimeout(timer);request?.abort();layer?.setMap(null);layer=null;chip.hidden=true
 }
 async function refresh(){
  reset();if(!enabled)return;
  const id=revision;
  chip.hidden=false;chip.textContent='AirNow · Loading…';
  request=new AbortController();
  const timeout=setTimeout(()=>request.abort(),18000);
  try{
   const res=await fetch('https://services.arcgis.com/cJ9YHowT8TU7DUyn/ArcGIS/rest/services/AirNowLatestContoursCombined/FeatureServer/0/query?where=1%3D1&geometry=-88,24,-79,32&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=gridcode,Unixtime&outSR=4326&maxAllowableOffset=0.002&f=geojson',{signal:request.signal,referrerPolicy:'no-referrer'});
   if(!res.ok)throw Error();
   const data=await res.json();
   if(id!==revision)return;
   if(!data.features?.length||data.exceededTransferLimit||data.properties?.exceededTransferLimit)throw Error();
   const features=data.features.filter(f=>colors[f.properties?.gridcode]&&f.geometry);
   if(!features.length)throw Error();
   layer=new G.Data();
   layer.setStyle(f=>({fillColor:colors[f.getProperty('gridcode')],fillOpacity:.32,strokeWeight:0,clickable:false,zIndex:-10}));
   layer.addGeoJson({type:'FeatureCollection',features});layer.setMap(m);
   const time=Number(features[0].properties.Unixtime);
   chip.textContent='AirNow AQI'+(time>0?' · '+new Date(time*1000).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'');
   timer=setTimeout(refresh,900000)
  }catch{
   if(id===revision){chip.textContent='AirNow unavailable';timer=setTimeout(refresh,60000)}
  }finally{clearTimeout(timeout)}
 }
 function update(){
  const dialog=document.querySelector('dialog.zpPane[open]');if(!dialog)return;
  const heading=[...dialog.querySelectorAll('h3')].find(h=>h.textContent==='AirNow maps');
  if(heading){
   const links=heading.nextElementSibling,info=links?.nextElementSibling;
   if(links?.classList.contains('zpRow'))links.remove();
   if(info?.textContent.startsWith('AirNow opens'))info.remove();
   heading.remove()
  }
  const bike=[...dialog.querySelectorAll('button.switch')].find(b=>b.textContent==='Biking');
  if(!bike||dialog.querySelector('.zpAir'))return;
  const toggle=document.createElement('button'),legend=document.createElement('small');
  toggle.type='button';toggle.className='switch zpAir';toggle.textContent='Air quality';
  legend.style.cssText='display:flex;flex-wrap:wrap;gap:5px 12px;margin:8px 12px 14px;font-size:12px';
  ['Good','Moderate','Sensitive groups','Unhealthy','Very unhealthy','Hazardous'].forEach((name,i)=>{
   const s=document.createElement('span'),dot=document.createElement('i');
   dot.style.cssText='display:inline-block;width:10px;height:10px;box-shadow:0 0 0 1px #8889;border-radius:50%;margin-right:5px;background:'+colors[i+1];
   s.append(dot,name);legend.append(s)
  });
  function paint(){toggle.setAttribute('aria-pressed',String(enabled));legend.style.display=enabled?'flex':'none'}
  toggle.onclick=()=>{enabled=!enabled;try{localStorage.setItem(pref,enabled?'on':'off')}catch{}paint();refresh()};
  bike.after(toggle,legend);weather.mount(legend);paint()
 }
 const obs=new MutationObserver(update);
 function bind(){const pane=document.querySelector('dialog.zpPane');if(!pane)return;obs.disconnect();obs.observe(pane,{childList:true,attributes:true,attributeFilter:['open']});update()}
 const wait=new MutationObserver(()=>{if(document.querySelector('dialog.zpPane')){wait.disconnect();bind()}});wait.observe(document.body,{childList:true});bind();
 update();refresh();
 return ()=>{wait.disconnect();obs.disconnect();weather.remove();reset();const t=document.querySelector('.zpAir');if(t){t.nextElementSibling?.remove();t.remove()}}
}
function addRoadControls(m){
 const icons=['<rect x="4" y="1" width="12" height="24" rx="4" fill="#172331" stroke="white" stroke-width="1.5"/><circle cx="10" cy="6" r="2.6" fill="#ff5855"/><circle cx="10" cy="13" r="2.6" fill="#ffd143"/><circle cx="10" cy="20" r="2.6" fill="#30d58a"/>','<path d="M7 1H17L23 7V17L17 23H7L1 17V7Z" fill="#ca2528" stroke="white" stroke-width="1.6"/><text x="12" y="14.8" fill="white" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold" font-size="7.2">STOP</text>'].map((body,i)=>{
  const w=i?24:20,h=i?24:26;
  return {url:'data:image/svg+xml;charset=UTF-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'">'+body+'</svg>'),scaledSize:new G.Size(w,h),anchor:new G.Point(w/2,h/2)}
 });
 const credit=document.createElement('a');
 credit.href='https://www.openstreetmap.org/copyright';credit.target='_blank';credit.rel='noopener';
 credit.textContent='© OpenStreetMap contributors';credit.style.cssText='background:#ffffffea;color:#263542;padding:2px 4px;font:10px Arial;pointer-events:auto';
 m.controls[G.ControlPosition.BOTTOM_CENTER].push(credit);credit.hidden=true;
 const shown=new Map(),cache=new Map();
 let matched,source,route,stopped=false,timer,latest='',last=0;
 function paint(){
  if(stopped)return;
  last=Date.now();
  const center=m.getCenter(),bounds=m.getBounds(),zoom=m.getZoom(),keep=new Set();
  latest='';
  const state=window.zpRoadState;
  if(state?.route&&center&&bounds&&zoom>=15){
   const row=Math.floor(center.lat()*10),col=Math.floor(center.lng()*10);
   if(row>=242&&row<=311&&col>=-879&&col<=-799){
    const key=row+'/'+col;latest=key;
    let entry=cache.get(key);
    if(!entry||entry.retry<Date.now()){
     entry={points:[],retry:Infinity,failures:entry?.failures||0};cache.set(key,entry);
     if(cache.size>5)cache.delete(cache.keys().next().value);
     fetch('/signs/'+key).then(r=>{if(!r.ok)throw Error();return r.json()}).then(points=>{
      if(!Array.isArray(points))throw Error();
      entry.points=points;if(!stopped&&latest===key)schedule()
     }).catch(()=>{
      const delay=[5000,20000,60000][entry.failures++]||180000;
      entry.retry=Date.now()+delay;
      if(!stopped&&latest===key)setTimeout(()=>{if(!stopped&&latest===key)schedule()},delay+100)
     })
    }
    if(route!==state.route||source!==entry.points){
     route=state.route;source=entry.points;
     matched=matchRoadSigns(route,source)
    }
    const passed=state.point?matched.lengths[state.index-1]+dist(route.geometry.coordinates[state.index-1],state.point):0;
    for(const {lat,lng,type,at} of matched.signs){
     if(at<passed-5)continue;
     if(!bounds.contains({lat,lng}))continue;
     const id=lat+','+lng+','+type;keep.add(id);
     if(!shown.has(id))shown.set(id,new G.Marker({map:m,position:{lat,lng},icon:icons[type],title:type?'Stop sign':'Traffic signal',clickable:false,zIndex:90000,optimized:false}))
    }
   }
  }
  for(const [id,pin] of shown)if(!keep.has(id)){pin.setMap(null);shown.delete(id)}
  credit.hidden=!shown.size
 }
 function schedule(){if(!timer&&!stopped)timer=setTimeout(()=>{timer=null;paint()},Math.max(100,450-(Date.now()-last)))}
 window.addEventListener('zp-road-change',schedule);
 m.addListener('bounds_changed',schedule);m.addListener('idle',schedule);schedule();
 return ()=>{stopped=true;window.removeEventListener('zp-road-change',schedule);clearTimeout(timer);for(const pin of shown.values())pin.setMap(null);shown.clear()}
}
function controls(){
const box=document.createElement('div');box.id='zpLayers';
box.innerHTML='<button aria-label="Map layers" aria-expanded="false" title="Map layers"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/></svg></button><div hidden><button>Roadmap</button><button>Satellite</button><button>Traffic</button></div>';
const [toggle,road,sat,traffic]=box.querySelectorAll('button'),panel=box.lastChild;
const flow=new G.TrafficLayer();
let state={};try{state=JSON.parse(localStorage.getItem('zp.layers')||'{}')||{}}catch{}
function update(){gm.setMapTypeId(state.sat?'hybrid':'roadmap');flow.setMap(state.traffic?gm:null);[road,sat,traffic].forEach((b,i)=>b.setAttribute('aria-pressed',String(!![!state.sat,state.sat,state.traffic][i])));try{localStorage.setItem('zp.layers',JSON.stringify(state))}catch{}}
function show(v){panel.hidden=!v;toggle.setAttribute('aria-expanded',String(v))}
toggle.onclick=()=>show(panel.hidden);road.onclick=()=>{state.sat=false;update()};sat.onclick=()=>{state.sat=true;update()};traffic.onclick=()=>{state.traffic=!state.traffic;update()};
document.addEventListener('pointerdown',e=>{if(!box.contains(e.target))show(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')show(false)});
document.body.append(box);update();return update
}
window.L={
map(id){
const host=document.getElementById(id);
let night=document.documentElement.dataset.theme==='dark';
function createMap(center,zoom,heading=0,tilt=0){
const surface=document.createElement('div');surface.style.cssText='width:100%;height:100%';host.replaceChildren(surface);
return new G.Map(surface,{center,zoom,heading,tilt,disableDefaultUI:true,gestureHandling:'greedy',clickableIcons:false,renderingType:G.RenderingType.VECTOR,headingInteractionEnabled:true,isFractionalZoomEnabled:true,tiltInteractionEnabled:true,colorScheme:night?'DARK':'LIGHT'})
}
gm=createMap({lat:27.95,lng:-82.46},10);
let clearSigns=addRoadControls(gm),clearAir=installAir(gm);
for(const [name,fn] of events)gm.addListener(name,fn);
info=new G.InfoWindow();const updateLayers=controls();
window.paintNight=on=>{if(night===on)return;night=on;info.close();const old=gm;
gm=createMap(old.getCenter()||{lat:27.95,lng:-82.46},old.getZoom()??10,old.getHeading()||0,old.getTilt()||0);
clearAir();clearAir=installAir(gm);clearSigns();clearSigns=addRoadControls(gm);G.event.clearInstanceListeners(old);updateLayers();for(const layer of active)layer.setMap(gm);nav?.setMap(gm);for(const [name,fn] of events)gm.addListener(name,fn)};
const api={
setView(point,zoom){gm.moveCamera({center:latLng(point),zoom:zoom??gm.getZoom()});return this},
getZoom:()=>gm.getZoom(),getBearing:()=>gm.getHeading()||0,
on(name,fn){events.push([name,fn]);gm.addListener(name,fn);return this},
fitBounds(points,opts={}){if(window.__navFollowing||!points.length)return this;const b=new G.LatLngBounds();points.forEach(pt=>b.extend(latLng(pt)));const pad=opts.padding||40;gm.fitBounds(b,Array.isArray(pad)?pad[0]:pad);return this},
resize(){G.event.trigger(gm,'resize')},invalidateSize(){this.resize()},
stop(){return this},setPadding(){return this},jumpTo(o){return this.easeTo(o)},
easeTo(o){const camera={};if(o.center)camera.center={lat:o.center[1],lng:o.center[0]};if(o.zoom!=null)camera.zoom=o.zoom;if(o.pitch!=null)camera.tilt=o.pitch;if(o.bearing!=null)camera.heading=o.bearing;gm.moveCamera(camera);return this}
};window.__szMap=api;window.__SZ_MAP_MODE='google';return api},
tileLayer(){return{addTo(){return this},on(){return this}}},
layerGroup:group,
circle:(point,o)=>layer(()=>new G.Circle({...paint(o),center:latLng(point),radius:o.radius})),
geoJSON:(data,o)=>layer(()=>{const d=new G.Data();d.setStyle({...paint(o.style),clickable:false});d.addGeoJson(data);return d}),
polyline:(points,o)=>layer(()=>new G.Polyline({...paint(o),path:points.map(latLng),clickable:false,zIndex:++seq})),
circleMarker:(p,o)=>layer(()=>new G.Marker({position:latLng(p),icon:{...paint(o),path:G.SymbolPath.CIRCLE,scale:o.radius}})),
reportPin:(p,svg,title)=>layer(()=>new G.Marker({position:latLng(p),title,zIndex:98000,icon:{url:'data:image/svg+xml;charset=UTF-8,'+encodeURIComponent(svg),scaledSize:new G.Size(36,36),anchor:new G.Point(18,18)}})),
routeBadge:(p,n,color,choose,minutes,selected)=>layer(()=>{
 const label=minutes+' min',width=label.length*8+23;
 const pin=new G.Marker({position:latLng(p),title:'Route '+n+' · '+label,label:{text:label,color:selected?'#fff':'#142052',fontSize:'14px',fontWeight:'700'},icon:{path:'M8 0H'+(width-8)+'Q'+width+' 0 '+width+' 8V23Q'+width+' 31 '+(width-8)+' 31H'+(width/2+6)+'L'+width/2+' 39L'+(width/2-6)+' 31H8Q0 31 0 23V8Q0 0 8 0Z',anchor:new G.Point(width/2,39),labelOrigin:new G.Point(width/2,16),scale:1,fillColor:selected?'#2139b6':'#fff',fillOpacity:1,strokeColor:selected?'#fff':'#6979c4',strokeWeight:1.5},zIndex:99000+n+(selected?10:0),optimized:false});
 pin.addListener('click',choose);return pin
}),
marker:p=>layer(()=>new G.Marker({position:latLng(p)}))
};
function arrow(course,scale=1){
 return {path:'M0 -23 L19 18 Q20 21 17 20 L0 13 L-17 20 Q-20 21 -19 18 Z',scale,fillColor:'#087bff',fillOpacity:1,strokeColor:'#fff',strokeWeight:3,rotation:course-(gm.getHeading()||0)}
}
window.__setNavMarker=(lng,lat,heading=0)=>{
 if(!nav)nav=new G.Marker({map:gm,clickable:false,zIndex:99999});
 nav.setPosition({lng,lat});orientNav(heading)
};
window.L.courseMarker=(p,heading)=>layer(()=>{
 const marker=new G.Marker({position:latLng(p),icon:arrow(heading,.85),clickable:false,zIndex:99998});
 coursePin={marker,heading};return marker
});
let navFrame=0,shownFix=null,lastFixTime=0,goalFix=null,lastFrame=0,pace=1000;
function orientNav(course){
 const rotation=course-(gm.getHeading()||0);
 if(nav&&nav.getIcon()?.rotation!==rotation)nav.setIcon(arrow(course))
}
function stopFollow(){
 cancelAnimationFrame(navFrame);navFrame=0;shownFix=null;lastFixTime=0;goalFix=null;pace=1000
}
function displayFix(f){
 shownFix=f;
 const {lat,lon,chosen,zoom,tilt}=f;
 const angle=chosen*Math.PI/180,cos=Math.cos(lat*Math.PI/180);
 const ahead=innerHeight*(innerHeight>650?.388:.29)*156543.03*cos/2**zoom;
 const vector=gm.getRenderingType()==='VECTOR';
 const center=vector?{lng:lon+Math.sin(angle)*ahead/(111195*cos),lat:lat+Math.cos(angle)*ahead/111195}:{lng:lon,lat};
 const camera={center};
 if(vector&&Math.abs((gm.getHeading()||0)-chosen)>.08)camera.heading=chosen;
 if(Math.abs(gm.getZoom()-zoom)>.008)camera.zoom=zoom;
 if(vector&&Math.abs(gm.getTilt()-tilt)>.2)camera.tilt=tilt;
 gm.moveCamera(camera);
 window.__setNavMarker(lon,lat,chosen)
}
window.__updateNavCamera=function(lat,lon,heading,speed=0,fromCompass=false){
 if(fromCompass||!window.__navFollowing||!Number.isFinite(lat)||!Number.isFinite(lon))return;
 const chosen=Number.isFinite(heading)?(heading+360)%360:gm.getHeading()||0;
 window.__lastNavPos={lat,lon,speed,chosen};
 if(manualView){stopFollow();window.__setNavMarker(lon,lat,chosen);return}
 // Continuous zoom avoids switching presets at a speed threshold.
 const zoom=18.12-Math.min(1.1,Math.max(0,speed)*.037);
 const now=performance.now(),gap=now-lastFixTime;
 goalFix={lat,lon,chosen,zoom,tilt:62};
 if(!shownFix||gap>4500||Math.hypot(shownFix.lat-lat,shownFix.lon-lon)>.002){
  stopFollow();lastFixTime=lastFrame=now;
  displayFix({lat,lon,chosen,zoom,tilt:62});return
 }
 if(gap>=180)pace=.65*pace+.35*Math.min(2400,gap);
 lastFixTime=now;
 if(!navFrame){lastFrame=now;navFrame=requestAnimationFrame(followFrame)}
};
function followFrame(time){
 navFrame=0;
 if(manualView||!window.__navFollowing||!goalFix){stopFollow();return}
 const dt=Math.max(0,Math.min(64,time-lastFrame));lastFrame=time;
 const delta=Math.max(0,time-lastFixTime);
 // Retarget one clock. Stretch the tail for late GPS samples, never extrapolate.
 const span=Math.max(300,pace*1.12);
 const gain=Math.min(1,dt/Math.max(span*.28,span-delta+dt));
 const a=shownFix,b=goalFix;
 const mix=(k,t=gain)=>a[k]+(b[k]-a[k])*t;
 const turn=(b.chosen-a.chosen+540)%360-180;
 const done=delta>span*2.5;
 displayFix(done?b:{lat:mix('lat'),lon:mix('lon'),chosen:(a.chosen+turn*gain+360)%360,
  zoom:mix('zoom',1-Math.exp(-dt/650)),tilt:b.tilt});
 if(!done)navFrame=requestAnimationFrame(followFrame)
}
events.push(['heading_changed',()=>{
 if(coursePin&&active.has(coursePin.marker))coursePin.marker.setIcon(arrow(coursePin.heading,.85));
 const p=shownFix||window.__lastNavPos;
 if(nav&&p&&window.__navFollowing)orientNav(p.chosen)
 }]);

  window.__enterNavVisual=function(){
    manualView=false;window.__navFollowing=true;window.__szMap.stop();
    document.body.classList.add('navMode');
    try{
      window.__szMap.easeTo({
        pitch:60,
        zoom:17.3,
        duration:380
      });
    }catch(_){}
  };

  window.__exitNavVisual=function(){
    stopFollow();
    manualView=false;document.body.classList.remove('manualNav');window.__navFollowing=false;window.__lastNavPos=null;
    if(nav){nav.setMap(null);nav=null}
    window.__szMap.setPadding({top:0,bottom:0,left:0,right:0});
    document.body.classList.remove('navMode');
    try{window.__szMap.stop().jumpTo({pitch:0,bearing:0})}catch(_){}
  };
})();}else{const vector=boot(['/assets/maplibre-gl.js',...cdn('maplibre-gl@5.13.0/dist/maplibre-gl.js')],'maplibregl').then(()=>maplibregl.supported?maplibregl.supported():!!document.createElement('canvas').getContext('webgl2')).catch(()=>false);
 if(await vector){
/* ZonePilot GPS v11.2 — Google-like vector presentation with automatic raster fallback */
(function(){
  if(!window.maplibregl) throw new Error('MapLibre was not loaded');

  let uid=0, loaded=false, vectorReady=false, fallbackUsed=false;
  const pending=[];
  let deviceHeading=null, smoothedHeading=null, navMarker=null;
  let styleTimer=null;

  function nextId(p){ return 'sz-'+p+'-'+(++uid); }

  const rasterFallback={
    version:8,
    sources:{
      esri:{
        type:'raster',
        tiles:['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize:256,
        attribution:'© OpenStreetMap contributors'
      }
    },
    layers:[
      {id:'background',type:'background',paint:{'background-color':'#eef3f7'}},
      {id:'esri',type:'raster',source:'esri'}
    ]
  };

  function polygonCircle(lat,lon,radiusM,steps=56){
    const coords=[],dLat=radiusM/110540;
    const dLon=radiusM/Math.max(20000,111320*Math.cos(lat*Math.PI/180));
    for(let i=0;i<=steps;i++){
      const a=2*Math.PI*i/steps;
      coords.push([lon+dLon*Math.cos(a),lat+dLat*Math.sin(a)]);
    }
    return {type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[coords]}};
  }

  function safePaint(map,id,prop,val){
    try{ map.setPaintProperty(id,prop,val); }catch(_){}
  }

  function googleLikeTuning(map){
    const style=map.getStyle();
    if(!style?.layers)return;
    for(const layer of style.layers){
      const id=(layer.id||'').toLowerCase();

      if(layer.type==='background') safePaint(map,layer.id,'background-color','#f5f5f2');

      if(layer.type==='fill'){
        if(/water/.test(id)) safePaint(map,layer.id,'fill-color','#b9d8f0');
        else if(/park|grass|wood|forest|green|landcover/.test(id)) safePaint(map,layer.id,'fill-color','#d8ead2');
        else if(/hospital|school|college|university/.test(id)) safePaint(map,layer.id,'fill-color','#f4e7df');
        else if(/industrial/.test(id)) safePaint(map,layer.id,'fill-color','#eee9e5');
        else if(/residential|landuse/.test(id)) safePaint(map,layer.id,'fill-color','#f3f3f1');
        else if(/building/.test(id)) safePaint(map,layer.id,'fill-color','#e8e4df');
      }

      if(layer.type==='line'){
        if(/motorway|freeway|trunk/.test(id)){
          safePaint(map,layer.id,'line-color','#f4b740');
        }else if(/primary/.test(id)){
          safePaint(map,layer.id,'line-color','#f7d98a');
        }else if(/secondary/.test(id)){
          safePaint(map,layer.id,'line-color','#fff1c7');
        }else if(/road|street|minor|tertiary/.test(id)){
          safePaint(map,layer.id,'line-color','#ffffff');
        }
      }

      if(layer.type==='symbol'){
        if(/road|street/.test(id)){
          safePaint(map,layer.id,'text-color','#5f6368');
          safePaint(map,layer.id,'text-halo-color','#ffffff');
          safePaint(map,layer.id,'text-halo-width',1.2);
        }else if(/place|city|town|village|poi/.test(id)){
          safePaint(map,layer.id,'text-color','#3c4043');
          safePaint(map,layer.id,'text-halo-color','#ffffff');
          safePaint(map,layer.id,'text-halo-width',1.1);
        }
      }
    }
  }

  function add3DBuildings(map){
    if(map.getLayer('sz-3d-buildings'))return;
    try{
      const style=map.getStyle();
      const building=style.layers.find(l=>l['source-layer']==='building');
      if(!building)return;
      const before=style.layers.find(l=>l.type==='symbol')?.id;
      map.addLayer({
        id:'sz-3d-buildings',
        type:'fill-extrusion',
        source:building.source,
        'source-layer':'building',
        minzoom:15,
        paint:{
          'fill-extrusion-color':'#ddd9d4',
          'fill-extrusion-height':['coalesce',['get','render_height'],['get','height'],6],
          'fill-extrusion-base':['coalesce',['get','render_min_height'],0],
          'fill-extrusion-opacity':0.78
        }
      },before);
    }catch(e){ console.warn('3D buildings unavailable',e); }
  }

  class Group{
    constructor(){this.items=[]}
    addTo(){return this}
    _add(o){
      this.items.push(o);
      if(loaded||o.kind==='circleMarker')this._render(o);
      else pending.push(()=>this.items.includes(o)&&this._render(o));
    }
    _render(o){
      if(o._rendered)return;
      o._rendered=true;
      const m=window.__szMap;

      if(o.kind==='marker'||o.kind==='circleMarker'){
        let marker;
        if(o.kind==='circleMarker'){
          const el=document.createElement('div'),r=o.options.radius||7;
          Object.assign(el.style,{
            width:(r*2)+'px',height:(r*2)+'px',borderRadius:'50%',
            background:o.options.fillColor||'#1a73e8',
            border:(o.options.weight||2)+'px solid '+(o.options.color||'#fff'),
            boxSizing:'border-box'
          });
          if(o.options.radius===12)el.className='gpsDot';marker=new maplibregl.Marker({element:el,anchor:'center'}).setLngLat([o.lon,o.lat]);
        }else if(Number.isFinite(o.options?.course)){
          const el=document.createElement('div');el.className='navArrow';el.innerHTML=arrowIcon;
          marker=new maplibregl.Marker({element:el,rotationAlignment:'map',rotation:o.options.course}).setLngLat([o.lon,o.lat])
        }else{
          marker=new maplibregl.Marker({color:'#ea4335'}).setLngLat([o.lon,o.lat]);
        }
        if(o.popup)marker.setPopup(new maplibregl.Popup({offset:18}).setHTML(o.popup));
        marker.addTo(m);o._marker=marker;return;
      }

      const sid=nextId('src'),lid=nextId('lyr');
      let data,layer;
      if(o.kind==='polyline'){
        data={type:'Feature',properties:{},geometry:{type:'LineString',coordinates:o.coords.map(p=>[p[1],p[0]])}};
        layer={id:lid,type:'line',source:sid,layout:{'line-cap':'round','line-join':'round'},paint:{
          'line-color':o.options.color||'#1a73e8',
          'line-width':o.options.weight||6,
          'line-opacity':o.options.opacity??1
        }};
      }else if(o.kind==='circle'){
        data=polygonCircle(o.lat,o.lon,o.options.radius||304.8,56);
        layer={id:lid,type:'fill',source:sid,paint:{
          'fill-color':o.options.fillColor||'#ea4335',
          'fill-opacity':o.options.fillOpacity??.13,
          'fill-outline-color':o.options.color||'#d93025'
        }};
      }else if(o.kind==='geojson'){
        data=o.data;
        layer={id:lid,type:'fill',source:sid,paint:{
          'fill-color':o.options.fillColor||'#ea4335',
          'fill-opacity':o.options.fillOpacity??.13,
          'fill-outline-color':o.options.color||'#d93025'
        }};
      }
      if(!data)return;
      try{
        m.addSource(sid,{type:'geojson',data});
        m.addLayer(layer);
        o._sourceId=sid;o._layerId=lid;
      }catch(e){ console.warn('overlay render failed',e); }
    }
    clearLayers(){
      const m=window.__szMap;
      for(const o of this.items){
        try{if(o._marker)o._marker.remove()}catch(_){}
        try{if(o._layerId&&m.getLayer(o._layerId))m.removeLayer(o._layerId)}catch(_){}
        try{if(o._sourceId&&m.getSource(o._sourceId))m.removeSource(o._sourceId)}catch(_){}
      }
      this.items=[];
    }
  }

  function shape(kind,p){
    return Object.assign({
      kind,popup:null,_rendered:false,
      bindPopup(html){this.popup=html;return this},
      addTo(group){group._add(this);return this}
    },p);
  }

  function completeLoad(map){
    if(loaded)return;
    loaded=true;
    clearTimeout(styleTimer);
    while(pending.length){
      try{pending.shift()()}catch(e){console.warn(e)}
    }
  }

  function activateFallback(map){
    if(fallbackUsed)return;
    fallbackUsed=true;
    vectorReady=false;
    window.__SZ_MAP_MODE='stable';
    try{map.setStyle(rasterFallback)}catch(e){console.warn(e)}
  }

  window.L={
    map(id){
      const map=new maplibregl.Map({
        container:id,
        style:'https://tiles.openfreemap.org/styles/bright',
        center:[-82.46,27.95],
        zoom:10,
        pitch:0,
        bearing:0,
        maxPitch:70,
        attributionControl:{compact:true,customAttribution:'<a href="https://www.openstreetmap.org/copyright" target="_blank">ODbL</a>'},
        antialias:true
      });
      window.__szMap=map;
      window.__SZ_MAP_MODE='vector';

      map.addControl(new maplibregl.NavigationControl({
        showCompass:true,showZoom:true,visualizePitch:true
      }),'top-right');

      styleTimer=setTimeout(()=>{
        if(!loaded){
          console.warn('Vector style timed out; falling back to raster.');
          activateFallback(map);
        }
      },12500);

      map.on('style.load',()=>{
        if(!fallbackUsed){
          vectorReady=true;
          window.__SZ_MAP_MODE='vector';
          googleLikeTuning(map);
          add3DBuildings(map);
        }
        map.getContainer().classList.toggle('raster',fallbackUsed);
        const paint=[];
        for(const layer of map.getStyle().layers){
          const id=layer.id.toLowerCase();
          if(id.startsWith('sz-')&&id!=='sz-3d-buildings')continue;
          const save=(prop,value)=>paint.push([layer.id,prop,layer.paint?.[prop]??null,value]);
          if(layer.type==='background')save('background-color','#172230');
          if(layer.type==='fill')save('fill-color',/water/.test(id)?'#0b3753':/park|grass|wood|forest|green|landcover/.test(id)?'#1b403b':/building/.test(id)?'#344254':'#202c3a');
          if(layer.type==='fill-extrusion')save('fill-extrusion-color','#364356');
          if(layer.type==='line')save('line-color',/casing|outline|border/.test(id)?'#182536':/motorway|trunk|freeway/.test(id)?'#cb9654':/primary|secondary/.test(id)?'#8291a4':/water/.test(id)?'#205175':'#46576b');
          if(layer.type==='symbol'&&layer.layout?.['text-field']){
            save('text-color','#e1eaf5');save('text-halo-color','#121b27')
          }
        }
        let night=false;
        window.paintNight=on=>{
          if(on===night)return;
          night=on;
          for(const [id,key,day,dark] of paint)safePaint(map,id,key,on?dark:day)
        };
        theme();
        completeLoad(map);
      });

      map.on('error',e=>{
        console.warn('Map error',e?.error||e);
        if(!loaded)activateFallback(map);
      });

      map.setView=function(latlng,zoom){
        map.jumpTo({center:[latlng[1],latlng[0]],zoom:zoom??map.getZoom()});
        return map;
      };

      const nativeFit=map.fitBounds.bind(map);
      map.fitBounds=function(points,opts={}){
        if(window.__navFollowing)return map;
        const b=new maplibregl.LngLatBounds();
        for(const p of points)b.extend([p[1],p[0]]);
        nativeFit(b,{
          padding:Array.isArray(opts.padding)?opts.padding[0]:(opts.padding||40),
          duration:450,
          maxZoom:15.5
        });
        return map;
      };
      return map;
    },
    tileLayer(){return{addTo(){return this},on(){return this}}},
    layerGroup(){return new Group()},
    polyline(coords,options={}){return shape('polyline',{coords,options})},
    circle(latlng,options={}){return shape('circle',{lat:latlng[0],lon:latlng[1],options})},
    circleMarker(latlng,options={}){return shape('circleMarker',{lat:latlng[0],lon:latlng[1],options})},
    marker(latlng,options={}){return shape('marker',{lat:latlng[0],lon:latlng[1],options})},
    courseMarker(p,course){return shape('marker',{lat:p[0],lon:p[1],options:{course}})},
    geoJSON(data,options={}){return shape('geojson',{data,options:options.style||options})}
  };

  window.__setNavMarker=function(lon,lat,heading=0){
    const m=window.__szMap;
    if(!navMarker){
      const el=document.createElement('div');
      el.className='navArrow';
      el.innerHTML=arrowIcon;
      navMarker=new maplibregl.Marker({
        element:el,anchor:'center',rotationAlignment:'viewport',pitchAlignment:'viewport'
      }).setLngLat([lon,lat]).addTo(m);
    }
    navMarker.setLngLat([lon,lat]);
    try{navMarker.setRotation(0)}catch(_){}
  };

  window.__updateNavCamera=function(lat,lon,heading,speed=0,fromCompass=false){
    const m=window.__szMap;
    if(fromCompass||!window.__navFollowing)return;
    window.__lastNavPos={lat,lon,speed,chosen:Number.isFinite(heading)?heading:m.getBearing()};
    const chosen=Number.isFinite(heading)?heading:m.getBearing();
    const zoom=speed>27?15.7:speed>16?16.2:speed>8?16.8:speed>3?17.4:18.1;
    const pitch=speed>2?60:54;

    window.__setNavMarker(lon,lat,chosen);
    if(manualView){try{navMarker.setRotation(chosen-m.getBearing())}catch(_){}return}
    m.easeTo({
      center:[lon,lat],
      zoom,pitch,
      bearing:chosen,
      padding:{top:Math.min(185,Math.round(innerHeight*.20)),bottom:24,left:16,right:16},
      duration:310,
      essential:true
    });
  };

  window.__enterNavVisual=function(){
    manualView=false;window.__navFollowing=true;window.__szMap.stop();
    document.body.classList.add('navMode');
    try{
      window.__szMap.easeTo({
        pitch:60,
        zoom:17.3,
        duration:380
      });
    }catch(_){}
  };

  window.__exitNavVisual=function(){
    manualView=false;document.body.classList.remove('manualNav');window.__navFollowing=false;window.__lastNavPos=null;
    if(navMarker){navMarker.remove();navMarker=null}
    window.__szMap.setPadding({top:0,bottom:0,left:0,right:0});
    document.body.classList.remove('navMode');
    try{window.__szMap.stop().jumpTo({pitch:0,bearing:0})}catch(_){}
  };
})();

 }else{
 await boot(cdn('leaflet@1.9.4/dist/leaflet.js'),'L');
 }
}
const R=304.8,$=id=>document.getElementById(id);
const map=L.map('map').setView([27.95,-82.46],10);
let base=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map),baseFallback=false;
base.on('tileerror',()=>{if(baseFallback)return;baseFallback=true;map.removeLayer(base);base=L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map)});
const schoolLayer=L.layerGroup().addTo(map),restrictedLayer=L.layerGroup().addTo(map),routeLayer=L.layerGroup().addTo(map),markerLayer=L.layerGroup().addTo(map),gpsLayer=L.layerGroup().addTo(map);
let schools=[],restrictedPlaces=[],SO=null,SD=null,AR=null,DEST=null,watch=null,timers={},lastReroute=0,isRerouting=false;
let activeOrigin=null;
function status(t,c=''){$('st').className='status '+c;$('st').textContent=t}
function progress(p,s,d=''){if(tracking)return;$('prog').style.display='block';$('fill').style.width=Math.max(0,Math.min(100,p))+'%';$('pct').textContent=Math.round(p)+'%';$('stage').textContent=s;$('detail').textContent=d}
async function j(url,opt={},ms=16000){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(url,{...opt,signal:c.signal});if(!r.ok)throw Error('HTTP '+r.status);return await r.json()}catch(e){if(e.name==='AbortError')throw Error('Request timed out');throw e}finally{clearTimeout(t)}}
let recentFix;
function gpsOnce(){
 if(recentFix&&Date.now()-recentFix.timestamp<8000&&recentFix.coords.accuracy<=60){
  return Promise.resolve({lat:recentFix.coords.latitude,lon:recentFix.coords.longitude,label:'Current location',fix:recentFix})
 }
 return new Promise((res,rej)=>{if(!navigator.geolocation)return rej(Error('GPS unavailable'));navigator.geolocation.getCurrentPosition(p=>res({lat:p.coords.latitude,lon:p.coords.longitude,fix:(recentFix=p),label:'Current location'}),e=>rej(e),{enableHighAccuracy:true,timeout:12000,maximumAge:3000})})}
function roadPreferences(){
 const auto={};
 if($('avoidFreeways').checked)auto.use_highways=0;
 if($('avoidTolls').checked)auto.use_tolls=0;
 return Object.keys(auto).length?{auto}:null
}
async function preferredRoads(points,alts=false,blocked=null,deadline=Infinity){
 const req={locations:points.map(({lat,lon})=>({lat,lon})),costing:'auto',format:'osrm',shape_format:'geojson',directions_options:{units:'kilometers'}};
 const prefs=roadPreferences();
 if(prefs)req.costing_options=prefs;
 if(alts&&points.length===2)req.alternates=2;
 if(blocked)req.exclude_polygons=[...blocked.values()].map(ring);
 let data;
 try{data=await j('https://valhalla1.openstreetmap.de/route',{method:'POST',headers:{'Content-Type':'application/json','X-Client-Id':'SchoolZoneGPS-FL-preview'},body:JSON.stringify(req)},Math.min(5500,deadline-Date.now()))}
 catch(e){throw Error(prefs?'Could not calculate with your road preferences. Retry or change Settings.':e.message)}
 const routes=(data.routes||[]).filter(r=>r.geometry?.coordinates?.length>1&&r.legs?.length===points.length-1&&Number.isFinite(r.duration)&&Number.isFinite(r.distance));
 if(!routes.length)throw Error('No road route found. Try another endpoint or change Settings.');
 return routes
}
async function route(a,b,wps=[],alts=false,deadline=Infinity){if(roadPreferences())return preferredRoads([a,...wps,b],alts,null,deadline);const pts=[a,...wps,b],c=pts.map(p=>p.lon+','+p.lat).join(';'),tail='/'+c+'?overview=full&geometries=geojson&steps=true&alternatives='+(alts?'true':'false'),urls=['https://router.project-osrm.org/route/v1/driving'+tail,'https://routing.openstreetmap.de/routed-car/route/v1/driving'+tail];let err=[];for(const u of urls){if(Date.now()>=deadline)break;try{const d=await j(u,{},Math.min(4500,deadline-Date.now()));if(d.routes?.length)return d.routes;err.push('no route')}catch(e){err.push(e.message)}}throw Error('Routing service unavailable: '+err.join(' / '))}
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
function nearPreviewRoad(s,c){
 const point=xy(s);
 for(let i=1;i<c.length;i++){
  const a=c[i-1],b=c[i];
  if(s.lat<Math.min(a[1],b[1])-.008||s.lat>Math.max(a[1],b[1])+.008||s.lon<Math.min(a[0],b[0])-.01||s.lon>Math.max(a[0],b[0])+.01)continue;
  if(segment(point,a,b)<=750)return true
 }
 return false
}
function drawFloridaSchools(r){
  schoolLayer.clearLayers();
  if(!r||!$('avoid').checked)return;
  const b=routeBox(r,1.5);
  const features=[];
  const style=tracking?{color:'#D93025',weight:2.5,fillColor:'#EA4335',fillOpacity:.13}:{color:'#ef534b',weight:1.25,opacity:.76,fillColor:'#EA4335',fillOpacity:.09};
  for(const s of schools){
    if(s.lon<b.xmin||s.lon>b.xmax||s.lat<b.ymin||s.lat>b.ymax)continue;
    if(!tracking&&!nearPreviewRoad(s,r.geometry.coordinates))continue;
    if(window.__szMap){
      features.push({type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[Array.from({length:57},(_,i)=>{const t=i%56*Math.PI/28;return [s.lon+R*Math.cos(t)/(111195*Math.cos(s.lat*Math.PI/180)),s.lat+R*Math.sin(t)/111195]})]}});
    }else{
      const label=document.createElement('span');
      label.textContent=s.name+' · 1,000 ft';
      L.circle([s.lat,s.lon],{...style,radius:R}).bindPopup(label).addTo(schoolLayer);
    }
  }
  if(features.length)L.geoJSON({type:'FeatureCollection',features},{style}).addTo(schoolLayer);
}
if(!window.__szMap){
 window.__requestHeadingPermission=async()=>false;
 window.__enterNavVisual=()=>{manualView=false;window.__navFollowing=true;document.body.classList.add('navMode');map.invalidateSize()};
 window.__exitNavVisual=()=>{manualView=false;window.__navFollowing=false;document.body.classList.remove('navMode','manualNav');map.invalidateSize()};
 window.__updateNavCamera=(lat,lon,angle)=>{
  window.__lastNavPos={lat,lon,chosen:angle};
  if(!manualView)map.setView([lat,lon],17,{animate:false});
  gpsLayer.clearLayers();
  L.marker([lat,lon],{icon:L.divIcon({className:'navArrow',iconSize:[58,58],html:'<div style="transform:rotate('+angle+'deg)">'+arrowIcon+'</div>'})}).addTo(gpsLayer)
 }
}
// US Census 2024 state cartographic boundaries, coastal allowance and inland border buffer.
const boundary=[[[[-81.44259,30.80979],[-81.4328,30.80399],[-81.42192,30.80208],[-81.40319,30.79544],[-81.3819,30.78468],[-81.36603,30.77426],[-81.34688,30.75326],[-81.33479,30.72754],[-81.33122,30.7089],[-81.33143,30.68991],[-81.33576,30.65352],[-81.34726,30.59143],[-81.3477,30.56627],[-81.34324,30.54708],[-81.33129,30.53104],[-81.32365,30.51464],[-81.31926,30.49709],[-81.3136,30.4468],[-81.30737,30.43569],[-81.3012,30.41815],[-81.29861,30.39044],[-81.30297,30.36328],[-81.29891,30.32436],[-81.28848,30.27885],[-81.2632,30.18469],[-81.21751,29.99527],[-81.2096,29.97043],[-81.19448,29.95039],[-81.18811,29.93698],[-81.18218,29.91855],[-81.18054,29.90684],[-81.17145,29.87171],[-81.16665,29.82096],[-81.16275,29.80422],[-81.15236,29.77546],[-81.13912,29.74807],[-81.12325,29.70219],[-81.07724,29.59499],[-81.02947,29.49714],[-80.96114,29.34921],[-80.88271,29.19343],[-80.86518,29.1636],[-80.85672,29.15232],[-80.83232,29.1262],[-80.79761,29.06228],[-80.63294,28.81275],[-80.56492,28.72711],[-80.54125,28.69241],[-80.50897,28.65613],[-80.49322,28.63495],[-80.48815,28.62551],[-80.48025,28.60387],[-80.4705,28.56036],[-80.43546,28.49093],[-80.43122,28.47404],[-80.43026,28.45224],[-80.43267,28.43359],[-80.44022,28.41246],[-80.45006,28.39561],[-80.46315,28.38112],[-80.47895,28.36893],[-80.50686,28.35658],[-80.50905,28.34812],[-80.51149,28.33093],[-80.51179,28.30002],[-80.50868,28.26255],[-80.49785,28.20125],[-80.48092,28.13874],[-80.46132,28.0884],[-80.42442,28.01401],[-80.36557,27.91094],[-80.33206,27.84329],[-80.29699,27.77839],[-80.27541,27.71733],[-80.259,27.66143],[-80.24685,27.6414],[-80.24207,27.62988],[-80.22272,27.55905],[-80.20988,27.52885],[-80.20028,27.50331],[-80.19688,27.48825],[-80.18193,27.45075],[-80.17543,27.43494],[-80.14936,27.38533],[-80.13931,27.3599],[-80.10853,27.29296],[-80.07521,27.23261],[-80.06309,27.19885],[-80.0584,27.17078],[-80.05186,27.15049],[-80.02909,27.10896],[-80.00377,27.04858],[-79.9955,27.01619],[-79.98129,26.97697],[-79.97477,26.94906],[-79.95524,26.88644],[-79.93736,26.81006],[-79.93654,26.77815],[-79.9404,26.74854],[-79.9381,26.7013],[-79.94098,26.66861],[-79.94117,26.6013],[-79.94418,26.56164],[-79.94817,26.53097],[-79.95676,26.49325],[-79.96371,26.4487],[-79.97597,26.32772],[-79.98109,26.30488],[-79.98657,26.24282],[-79.99457,26.21792],[-80.00801,26.12856],[-80.01105,26.08028],[-80.01576,26.06215],[-80.02635,25.91315],[-80.0238,25.84671],[-80.02652,25.80331],[-80.03598,25.76084],[-80.03899,25.74012],[-80.04585,25.72193],[-80.05366,25.70919],[-80.05916,25.68613],[-80.05825,25.66375],[-80.0643,25.63739],[-80.07237,25.62123],[-80.08092,25.60837],[-80.0932,25.59516],[-80.10253,25.58796],[-80.09523,25.57858],[-80.08668,25.56359],[-80.079,25.53787],[-80.07772,25.51938],[-80.08204,25.49387],[-80.08178,25.48127],[-80.08439,25.46332],[-80.11008,25.39912],[-80.11857,25.3726],[-80.12971,25.35447],[-80.14431,25.33914],[-80.15244,25.3122],[-80.16177,25.29575],[-80.17675,25.27926],[-80.18282,25.26946],[-80.19522,25.25544],[-80.20811,25.23175],[-80.22656,25.20602],[-80.23494,25.18916],[-80.25138,25.16646],[-80.2555,25.15861],[-80.26195,25.1329],[-80.27611,25.10539],[-80.29596,25.07931],[-80.31573,25.05669],[-80.33812,25.03399],[-80.35634,25.0218],[-80.36869,24.99691],[-80.38092,24.98259],[-80.39575,24.97097],[-80.40627,24.96494],[-80.42559,24.9579],[-80.46103,24.92621],[-80.47285,24.9187],[-80.48469,24.90419],[-80.50923,24.88076],[-80.53062,24.86799],[-80.5543,24.85985],[-80.57435,24.84021],[-80.60329,24.81948],[-80.61974,24.81027],[-80.63163,24.80611],[-80.65058,24.78934],[-80.67372,24.77653],[-80.68606,24.7675],[-80.70346,24.75927],[-80.71833,24.75545],[-80.72972,24.74259],[-80.74484,24.73108],[-80.77103,24.72],[-80.78352,24.71764],[-80.80478,24.71691],[-80.83407,24.70862],[-80.85001,24.69308],[-80.86467,24.68366],[-80.88311,24.6755],[-80.913,24.67032],[-80.97007,24.63656],[-80.99012,24.62807],[-81.00899,24.62309],[-81.02745,24.60883],[-81.04642,24.60013],[-81.07551,24.59457],[-81.12138,24.59453],[-81.14642,24.60169],[-81.16757,24.61398],[-81.17746,24.60215],[-81.19141,24.5906],[-81.21544,24.57833],[-81.25391,24.56293],[-81.2784,24.55891],[-81.30628,24.54843],[-81.37139,24.52906],[-81.39852,24.52621],[-81.41719,24.52884],[-81.44124,24.51758],[-81.46887,24.51347],[-81.48745,24.5153],[-81.51243,24.5241],[-81.57163,24.49697],[-81.62929,24.48113],[-81.64807,24.47125],[-81.66503,24.46585],[-81.70039,24.46202],[-81.724,24.46197],[-81.7741,24.45247],[-81.80267,24.44951],[-81.8321,24.45251],[-81.85319,24.45973],[-81.8714,24.44634],[-81.88777,24.43883],[-81.90071,24.43494],[-81.91945,24.43174],[-81.9319,24.43168],[-81.95341,24.4268],[-81.97331,24.42673],[-82.00643,24.43253],[-82.02207,24.43373],[-82.03995,24.43854],[-82.05656,24.44672],[-82.0766,24.46322],[-82.09231,24.45727],[-82.10873,24.45406],[-82.15884,24.45294],[-82.17867,24.45499],[-82.19053,24.45828],[-82.21003,24.46713],[-82.22834,24.48109],[-82.24368,24.49924],[-82.25249,24.51528],[-82.25957,24.54174],[-82.26044,24.56306],[-82.25637,24.58765],[-82.25007,24.60471],[-82.24063,24.62025],[-82.23079,24.63132],[-82.22268,24.64528],[-82.21035,24.66033],[-82.19521,24.67256],[-82.18445,24.6791],[-82.16383,24.68725],[-82.1335,24.69244],[-82.10623,24.69023],[-82.0752,24.67974],[-82.05909,24.67199],[-82.03401,24.65185],[-82.01912,24.63207],[-82.01443,24.63261],[-82.0027,24.65844],[-81.99055,24.6735],[-81.9756,24.68579],[-81.94931,24.69793],[-81.92865,24.70148],[-81.90032,24.69936],[-81.87387,24.68896],[-81.85263,24.67285],[-81.83603,24.70244],[-81.82345,24.71916],[-81.80752,24.73273],[-81.79025,24.74376],[-81.74406,24.76293],[-81.72762,24.77677],[-81.71073,24.78641],[-81.64734,24.81292],[-81.63101,24.83012],[-81.61577,24.84022],[-81.58911,24.85126],[-81.56974,24.85496],[-81.55536,24.86838],[-81.53841,24.8786],[-81.46305,24.90633],[-81.44364,24.90836],[-81.43389,24.90788],[-81.41323,24.90367],[-81.39666,24.8968],[-81.37798,24.88365],[-81.33406,24.86649],[-81.31239,24.87388],[-81.2933,24.87583],[-81.27421,24.87391],[-81.26402,24.87119],[-81.24706,24.87576],[-81.22911,24.87711],[-81.2171,24.87616],[-81.1985,24.8721],[-81.17305,24.8593],[-81.1587,24.84679],[-81.14254,24.82333],[-81.13539,24.80345],[-81.11241,24.80964],[-81.10044,24.81861],[-81.08056,24.82992],[-81.06203,24.83605],[-81.04259,24.83827],[-81.03226,24.84458],[-81.01525,24.85137],[-80.99849,24.8546],[-80.98468,24.86073],[-80.95535,24.86816],[-80.9148,24.87355],[-80.89749,24.88741],[-80.8818,24.8955],[-80.87525,24.90137],[-80.87672,24.90496],[-80.88768,24.91221],[-80.90142,24.92531],[-80.91779,24.95087],[-80.92665,24.9575],[-80.94805,24.96546],[-80.96337,24.97545],[-80.97649,24.98819],[-80.98656,25.00223],[-81.00401,25.01779],[-81.01296,25.03018],[-81.03662,25.03376],[-81.05701,25.02509],[-81.08338,25.0212],[-81.09642,25.02155],[-81.11418,25.02487],[-81.13099,25.03149],[-81.14941,25.04325],[-81.16319,25.05655],[-81.17074,25.067],[-81.19475,25.07887],[-81.21484,25.09744],[-81.22881,25.12097],[-81.23412,25.13845],[-81.23572,25.15178],[-81.25347,25.17334],[-81.26146,25.19018],[-81.266,25.20824],[-81.26693,25.22685],[-81.2658,25.25043],[-81.26065,25.2866],[-81.24086,25.35803],[-81.24494,25.37692],[-81.24556,25.39117],[-81.2495,25.40283],[-81.2533,25.41099],[-81.263,25.42118],[-81.2896,25.45509],[-81.29458,25.46382],[-81.30166,25.48261],[-81.30478,25.50618],[-81.31315,25.51701],[-81.32229,25.53407],[-81.33636,25.54494],[-81.34819,25.55829],[-81.35732,25.57361],[-81.36574,25.59611],[-81.38602,25.6017],[-81.40009,25.60856],[-81.41516,25.61849],[-81.42809,25.63109],[-81.44246,25.65398],[-81.4471,25.66653],[-81.45119,25.68438],[-81.46494,25.70314],[-81.48792,25.70762],[-81.50933,25.71675],[-81.52585,25.72631],[-81.54336,25.74288],[-81.57326,25.75403],[-81.58872,25.76395],[-81.61413,25.77536],[-81.63139,25.76268],[-81.65794,25.75251],[-81.6876,25.75052],[-81.71248,25.75578],[-81.73355,25.76567],[-81.74198,25.77134],[-81.75679,25.78522],[-81.76806,25.79924],[-81.78646,25.83285],[-81.79937,25.84482],[-81.81088,25.86041],[-81.8213,25.88506],[-81.83269,25.89917],[-81.84421,25.92329],[-81.85023,25.94997],[-81.84978,25.96888],[-81.85909,25.99201],[-81.87162,26.0151],[-81.88841,26.05249],[-81.8945,26.07086],[-81.90235,26.134],[-81.90829,26.15737],[-81.91437,26.22053],[-81.92481,26.26897],[-81.93288,26.29244],[-81.94966,26.32517],[-81.97385,26.34928],[-81.983,26.36078],[-82.02726,26.33748],[-82.05749,26.32869],[-82.07501,26.32706],[-82.09186,26.32748],[-82.12464,26.33374],[-82.16168,26.34796],[-82.18056,26.35804],[-82.2021,26.37598],[-82.23136,26.39276],[-82.24249,26.40272],[-82.25536,26.41749],[-82.26411,26.43075],[-82.27675,26.45975],[-82.28928,26.51484],[-82.2913,26.52028],[-82.30118,26.53313],[-82.30969,26.55015],[-82.31618,26.56856],[-82.31932,26.5921],[-82.32681,26.60583],[-82.34267,26.62666],[-82.35371,26.65108],[-82.35706,26.66865],[-82.35643,26.69734],[-82.35925,26.71825],[-82.35945,26.74735],[-82.36993,26.76661],[-82.37502,26.78113],[-82.39664,26.81256],[-82.40991,26.82651],[-82.43058,26.85552],[-82.46194,26.9065],[-82.48064,26.93373],[-82.49382,26.96034],[-82.52988,27.01656],[-82.54738,27.06016],[-82.55686,27.07774],[-82.5652,27.10438],[-82.58202,27.13275],[-82.6026,27.17656],[-82.61189,27.18794],[-82.62978,27.20132],[-82.64674,27.22113],[-82.65584,27.23731],[-82.66327,27.26341],[-82.66982,27.27363],[-82.69914,27.30426],[-82.72933,27.34582],[-82.75119,27.36169],[-82.76496,27.37596],[-82.77241,27.38691],[-82.78053,27.40322],[-82.78609,27.42636],[-82.79502,27.44935],[-82.81451,27.46853],[-82.82921,27.49115],[-82.83535,27.50725],[-82.83984,27.52599],[-82.84613,27.53558],[-82.85343,27.55206],[-82.85749,27.56962],[-82.85915,27.5863],[-82.85723,27.61536],[-82.85514,27.62593],[-82.84904,27.64289],[-82.84022,27.65782],[-82.83636,27.68759],[-82.8491,27.70962],[-82.86122,27.72544],[-82.88914,27.74813],[-82.90913,27.77192],[-82.92636,27.80004],[-82.93392,27.81706],[-82.94031,27.83656],[-82.9446,27.85729],[-82.9468,27.89437],[-82.9359,27.95323],[-82.92657,27.979],[-82.92262,28.02938],[-82.92993,28.05327],[-82.93322,28.07078],[-82.93344,28.08328],[-82.9363,28.09475],[-82.9381,28.11235],[-82.93689,28.13584],[-82.94454,28.17181],[-82.94741,28.21203],[-82.945,28.23155],[-82.93861,28.25015],[-82.92854,28.26703],[-82.9129,28.2841],[-82.89844,28.29478],[-82.88222,28.30254],[-82.8559,28.30814],[-82.83709,28.30774],[-82.83061,28.3164],[-82.82229,28.35286],[-82.8109,28.37701],[-82.80671,28.39155],[-82.8018,28.40208],[-82.79766,28.42985],[-82.79005,28.44812],[-82.77565,28.47377],[-82.77261,28.48998],[-82.7731,28.50332],[-82.77045,28.52199],[-82.76157,28.54462],[-82.75433,28.57699],[-82.76995,28.63251],[-82.78808,28.64659],[-82.80501,28.66965],[-82.81431,28.69671],[-82.81578,28.71749],[-82.82651,28.73066],[-82.8397,28.7534],[-82.84988,28.77928],[-82.85213,28.807],[-82.84909,28.82533],[-82.84255,28.84271],[-82.82806,28.86403],[-82.82631,28.87394],[-82.81536,28.90803],[-82.83892,28.93757],[-82.85198,28.96372],[-82.85544,28.97399],[-82.8716,28.9867],[-82.88795,29.00824],[-82.9044,29.03915],[-82.91395,29.06971],[-82.93395,29.07288],[-82.94169,29.05232],[-82.95763,29.03022],[-82.97148,29.01841],[-82.98292,29.01097],[-83.00889,29.00104],[-83.03662,28.99905],[-83.05228,29.00165],[-83.07354,29.001],[-83.08751,29.0031],[-83.10733,29.00895],[-83.12318,29.01706],[-83.13883,29.02788],[-83.15202,29.04161],[-83.17289,29.07186],[-83.18596,29.10498],[-83.18879,29.13362],[-83.18545,29.15532],[-83.17593,29.17872],[-83.17978,29.1925],[-83.19824,29.19807],[-83.22175,29.21067],[-83.2356,29.2219],[-83.24712,29.23553],[-83.25913,29.25938],[-83.2666,29.28343],[-83.26947,29.30394],[-83.28175,29.31889],[-83.29177,29.3391],[-83.32336,29.34676],[-83.34906,29.3598],[-83.36496,29.37356],[-83.37911,29.3937],[-83.40376,29.41109],[-83.42397,29.41974],[-83.45217,29.43768],[-83.47293,29.45606],[-83.48749,29.47964],[-83.49443,29.50333],[-83.49805,29.54334],[-83.50202,29.5656],[-83.50175,29.5936],[-83.522,29.60128],[-83.53809,29.61033],[-83.55213,29.62232],[-83.56199,29.6333],[-83.58217,29.63947],[-83.59836,29.64757],[-83.61272,29.6586],[-83.62554,29.67305],[-83.63966,29.68136],[-83.6536,29.69361],[-83.66489,29.70833],[-83.67447,29.72771],[-83.67927,29.74528],[-83.68364,29.77327],[-83.69801,29.79024],[-83.71455,29.82169],[-83.74354,29.84373],[-83.76848,29.85508],[-83.78931,29.86819],[-83.8076,29.87737],[-83.8226,29.87504],[-83.84086,29.87556],[-83.85868,29.87957],[-83.8754,29.88691],[-83.89877,29.90468],[-83.91371,29.92481],[-83.97425,29.95311],[-84.01546,29.98376],[-84.03325,29.99232],[-84.05016,30.00325],[-84.06087,29.99991],[-84.0785,29.9974],[-84.09253,29.9929],[-84.10857,29.9907],[-84.13569,29.9802],[-84.15639,29.97712],[-84.18258,29.97757],[-84.20306,29.98124],[-84.21755,29.98641],[-84.23088,29.9773],[-84.24536,29.97085],[-84.23958,29.94058],[-84.2388,29.92691],[-84.24068,29.90463],[-84.24499,29.88556],[-84.25461,29.86338],[-84.26639,29.8441],[-84.28089,29.82842],[-84.29538,29.81769],[-84.32479,29.80497],[-84.37627,29.7984],[-84.39955,29.80057],[-84.42526,29.80805],[-84.45045,29.81223],[-84.46611,29.81849],[-84.47696,29.81615],[-84.48141,29.79045],[-84.49084,29.76822],[-84.50226,29.75182],[-84.51972,29.73395],[-84.53715,29.72268],[-84.59177,29.69904],[-84.63529,29.68739],[-84.70292,29.62791],[-84.72595,29.61204],[-84.76714,29.59211],[-84.83427,29.57067],[-84.92191,29.5255],[-85.01601,29.49609],[-85.0336,29.49269],[-85.05131,29.4922],[-85.0688,29.495],[-85.08546,29.501],[-85.0988,29.50838],[-85.13871,29.5366],[-85.15839,29.5398],[-85.18315,29.5489],[-85.19992,29.55951],[-85.2128,29.57059],[-85.23354,29.58201],[-85.24839,29.58213],[-85.2761,29.58762],[-85.29393,29.58905],[-85.30524,29.58302],[-85.32636,29.57506],[-85.3536,29.57169],[-85.38066,29.57625],[-85.39748,29.58353],[-85.41129,29.59178],[-85.43604,29.61417],[-85.45347,29.63787],[-85.47278,29.6739],[-85.48916,29.71486],[-85.50131,29.7567],[-85.51057,29.80574],[-85.51247,29.83226],[-85.50779,29.86671],[-85.53754,29.87884],[-85.5606,29.89245],[-85.57644,29.90493],[-85.59682,29.92598],[-85.6186,29.94245],[-85.6504,29.97249],[-85.72398,30.00513],[-85.75086,30.01869],[-85.78364,30.04049],[-85.82956,30.07807],[-85.85925,30.09633],[-85.92241,30.13154],[-85.98591,30.16211],[-86.03419,30.18215],[-86.1203,30.21351],[-86.26919,30.2582],[-86.33225,30.27314],[-86.42173,30.28583],[-86.47109,30.28887],[-86.50904,30.28734],[-86.52844,30.28995],[-86.53927,30.29325],[-86.63014,30.30172],[-86.70855,30.29989],[-86.77927,30.29384],[-86.86171,30.28375],[-86.98911,30.26242],[-87.13783,30.23439],[-87.19432,30.22719],[-87.26764,30.22181],[-87.28594,30.22295],[-87.30207,30.22671],[-87.40841,30.20325],[-87.51054,30.18575],[-87.5288,30.18601],[-87.55526,30.19291],[-87.57866,30.20706],[-87.59159,30.21996],[-87.60181,30.2351],[-87.61054,30.25801],[-87.57345,30.26692],[-87.55814,30.26734],[-87.51746,30.27653],[-87.51433,30.28078],[-87.44994,30.29703],[-87.4461,30.31066],[-87.44845,30.31475],[-87.46341,30.31178],[-87.4764,30.31187],[-87.48486,30.30882],[-87.49427,30.30899],[-87.5012,30.3112],[-87.50099,30.32242],[-87.49845,30.32521],[-87.46418,30.32936],[-87.45754,30.33313],[-87.44735,30.34455],[-87.44766,30.36552],[-87.43518,30.37885],[-87.43474,30.38281],[-87.43691,30.38984],[-87.43099,30.39523],[-87.4266,30.40376],[-87.42211,30.40611],[-87.40866,30.4048],[-87.40147,30.40674],[-87.39376,30.41401],[-87.38443,30.417],[-87.36862,30.42741],[-87.36286,30.43521],[-87.36296,30.44084],[-87.36532,30.4468],[-87.36919,30.45054],[-87.38063,30.45406],[-87.39188,30.4556],[-87.39886,30.4549],[-87.40621,30.46003],[-87.41305,30.46112],[-87.42233,30.46852],[-87.42582,30.4724],[-87.42716,30.47868],[-87.43032,30.48153],[-87.42664,30.49042],[-87.42755,30.49748],[-87.437,30.50961],[-87.44254,30.51098],[-87.44095,30.51479],[-87.44256,30.52616],[-87.43255,30.54598],[-87.42848,30.54757],[-87.42442,30.55217],[-87.42297,30.55648],[-87.41517,30.55987],[-87.41276,30.56542],[-87.41316,30.56925],[-87.40931,30.57112],[-87.405,30.58228],[-87.4027,30.59863],[-87.39609,30.60319],[-87.39114,30.61433],[-87.39225,30.61875],[-87.3896,30.63114],[-87.39294,30.64787],[-87.39224,30.65115],[-87.39371,30.6562],[-87.40211,30.66807],[-87.4035,30.67718],[-87.41788,30.68367],[-87.42853,30.69219],[-87.43758,30.69384],[-87.44776,30.70258],[-87.45175,30.70379],[-87.45705,30.70183],[-87.46461,30.70447],[-87.46807,30.70853],[-87.47208,30.71003],[-87.47919,30.71995],[-87.49968,30.72497],[-87.5093,30.73671],[-87.52947,30.7463],[-87.53137,30.75063],[-87.53278,30.76278],[-87.54158,30.77283],[-87.54211,30.78138],[-87.54963,30.78944],[-87.56938,30.80381],[-87.5737,30.81063],[-87.57929,30.81546],[-87.59702,30.82323],[-87.60297,30.83416],[-87.61137,30.83713],[-87.61426,30.84298],[-87.6229,30.84953],[-87.62138,30.85431],[-87.62254,30.85867],[-87.63012,30.86702],[-87.62582,30.87801],[-87.61945,30.88238],[-87.61718,30.88576],[-87.61834,30.89566],[-87.61244,30.89965],[-87.60398,30.92319],[-87.59927,30.93218],[-87.59346,30.93907],[-87.58827,30.95021],[-87.58523,30.96507],[-87.59004,30.97672],[-87.58868,30.97998],[-87.58963,30.9843],[-87.59433,30.99353],[-87.30139,30.99443],[-87.25497,30.99426],[-87.23778,30.99239],[-87.1408,30.99553],[-87.04006,30.99559],[-86.72562,30.99287],[-86.70628,30.9907],[-86.56347,30.99122],[-86.52012,30.98925],[-86.36928,30.99048],[-85.99862,30.98887],[-85.49825,30.99293],[-85.2436,30.99688],[-85.00591,30.99668],[-85.00648,30.98793],[-85.00992,30.98016],[-85.00856,30.97269],[-85.00152,30.96752],[-84.9869,30.96401],[-84.98391,30.95986],[-84.98363,30.95534],[-84.9876,30.93741],[-84.98663,30.93286],[-84.98261,30.92921],[-84.9745,30.92563],[-84.96971,30.91463],[-84.95913,30.90492],[-84.94539,30.88569],[-84.93894,30.88227],[-84.94322,30.87501],[-84.94292,30.86974],[-84.93762,30.86456],[-84.94051,30.85805],[-84.9365,30.84919],[-84.93105,30.84523],[-84.92998,30.84265],[-84.93455,30.84141],[-84.93925,30.83589],[-84.94138,30.82028],[-84.93217,30.80386],[-84.93202,30.79156],[-84.92169,30.77634],[-84.92408,30.76541],[-84.91887,30.75932],[-84.91791,30.75182],[-84.91202,30.74729],[-84.89855,30.74735],[-84.89102,30.73965],[-84.88681,30.72993],[-84.87305,30.71953],[-84.8681,30.70944],[-84.86559,30.70764],[-84.47453,30.68879],[-84.25007,30.68015],[-83.5001,30.64168],[-82.56953,30.58698],[-82.23086,30.56562],[-82.23809,30.55819],[-82.23844,30.55093],[-82.24261,30.54696],[-82.24438,30.53739],[-82.23924,30.52865],[-82.23435,30.52453],[-82.23426,30.51636],[-82.23009,30.50782],[-82.2157,30.49594],[-82.20536,30.48375],[-82.20499,30.47556],[-82.2117,30.4607],[-82.20805,30.44494],[-82.21374,30.43384],[-82.21429,30.42479],[-82.20789,30.39992],[-82.1965,30.38324],[-82.19576,30.37595],[-82.18768,30.37276],[-82.17368,30.35651],[-82.16197,30.35386],[-82.14253,30.35946],[-82.10564,30.36424],[-82.09526,30.35682],[-82.08099,30.35481],[-82.05924,30.35641],[-82.04541,30.36014],[-82.03767,30.3676],[-82.03308,30.37649],[-82.03192,30.38589],[-82.03727,30.39795],[-82.03796,30.40328],[-82.03631,30.4125],[-82.03004,30.42186],[-82.03053,30.42879],[-82.033,30.43484],[-82.0246,30.44568],[-82.01997,30.46563],[-82.01387,30.47424],[-82.01396,30.49123],[-82.01195,30.49482],[-82.01077,30.51311],[-82.01481,30.5245],[-82.0144,30.53051],[-82.00949,30.54854],[-82.00148,30.56344],[-82.00822,30.59471],[-82.01207,30.60336],[-82.01477,30.60609],[-82.02303,30.60902],[-82.02258,30.61386],[-82.02484,30.62345],[-82.0357,30.63786],[-82.03519,30.64203],[-82.03879,30.65142],[-82.0453,30.65685],[-82.043,30.66609],[-82.04604,30.67533],[-82.03988,30.68312],[-82.03746,30.69303],[-82.03852,30.69749],[-82.03247,30.70599],[-82.03379,30.71996],[-82.03665,30.72671],[-82.03991,30.72878],[-82.03556,30.73614],[-82.03529,30.74836],[-82.03251,30.74652],[-82.0266,30.74717],[-82.01723,30.75093],[-82.00746,30.7618],[-82.01161,30.77381],[-82.01934,30.78403],[-82.01505,30.78622],[-82.01183,30.78539],[-82.00613,30.78759],[-81.98508,30.77448],[-81.97628,30.77291],[-81.97035,30.7763],[-81.96616,30.78754],[-81.95924,30.79423],[-81.95772,30.80094],[-81.95944,30.8058],[-81.95927,30.81614],[-81.94865,30.82338],[-81.94346,30.82199],[-81.93978,30.82363],[-81.93528,30.81726],[-81.92849,30.81384],[-81.91035,30.81217],[-81.90112,30.81565],[-81.90009,30.82054],[-81.90184,30.82528],[-81.89514,30.82118],[-81.89512,30.81506],[-81.89178,30.81059],[-81.88817,30.80869],[-81.88437,30.79714],[-81.8744,30.79479],[-81.87003,30.78926],[-81.85438,30.7906],[-81.83946,30.78261],[-81.82899,30.7851],[-81.82327,30.78285],[-81.81794,30.78593],[-81.80849,30.7861],[-81.80008,30.7786],[-81.79384,30.78032],[-81.78887,30.7733],[-81.79066,30.76928],[-81.78707,30.76474],[-81.78719,30.76087],[-81.78284,30.7574],[-81.76962,30.76056],[-81.76758,30.76484],[-81.76883,30.76927],[-81.76648,30.77249],[-81.76356,30.77196],[-81.76133,30.76823],[-81.75677,30.76517],[-81.74622,30.76263],[-81.7452,30.75667],[-81.73688,30.75278],[-81.73528,30.74732],[-81.72111,30.74081],[-81.70925,30.74375],[-81.70183,30.74149],[-81.69543,30.74387],[-81.69415,30.74075],[-81.68997,30.73779],[-81.68077,30.73759],[-81.67303,30.73494],[-81.6677,30.73705],[-81.66553,30.74023],[-81.66028,30.7382],[-81.65616,30.7394],[-81.65808,30.73278],[-81.65509,30.72631],[-81.64997,30.72361],[-81.64565,30.72362],[-81.64004,30.72539],[-81.6371,30.72837],[-81.63403,30.72494],[-81.62752,30.72507],[-81.62673,30.72227],[-81.62286,30.71893],[-81.6168,30.71865],[-81.61125,30.71226],[-81.60431,30.71412],[-81.60199,30.71856],[-81.60153,30.7253],[-81.60016,30.72463],[-81.60091,30.71809],[-81.59849,30.71557],[-81.59244,30.71473],[-81.58633,30.71966],[-81.57452,30.7184],[-81.56757,30.71461],[-81.56624,30.71055],[-81.56098,30.7077],[-81.54928,30.71399],[-81.54419,30.70702],[-81.53797,30.70468],[-81.53292,30.70638],[-81.53016,30.71042],[-81.53032,30.72002],[-81.5158,30.71825],[-81.48848,30.72209],[-81.47846,30.71181],[-81.47426,30.70967],[-81.465,30.70708],[-81.4484,30.70537],[-81.44228,30.70616],[-81.44015,30.71015],[-81.45558,30.74307],[-81.45705,30.75383],[-81.45609,30.76934],[-81.45147,30.78969],[-81.44337,30.80854],[-81.44259,30.80979]]],[[[-82.99856,24.69006],[-82.98379,24.70541],[-82.9681,24.7167],[-82.9507,24.72507],[-82.93103,24.73016],[-82.91242,24.73115],[-82.89398,24.72849],[-82.88305,24.72499],[-82.8632,24.72506],[-82.83582,24.71982],[-82.81902,24.71293],[-82.80384,24.70298],[-82.79084,24.69031],[-82.78048,24.67541],[-82.77314,24.65881],[-82.76868,24.63793],[-82.76807,24.61974],[-82.77095,24.60176],[-82.77782,24.58339],[-82.78735,24.56762],[-82.80688,24.54815],[-82.82267,24.53865],[-82.84,24.53239],[-82.86743,24.52952],[-82.90266,24.53607],[-82.91366,24.53387],[-82.93248,24.53326],[-82.95106,24.53638],[-82.96865,24.54311],[-82.99171,24.55933],[-83.00397,24.57362],[-83.01318,24.59005],[-83.01897,24.60797],[-83.02077,24.63611],[-83.01732,24.65462],[-83.01029,24.67209],[-82.99856,24.69006]]],[[[-81.66696,30.74854],[-81.66596,30.74896],[-81.66666,30.74823],[-81.66696,30.74854]]]];
const xy=p=>[p.lon,p.lat], pos=c=>({lon:c[0],lat:c[1]});
const dist=(a,b)=>Math.hypot((a[0]-b[0])*111195*Math.cos((a[1]+b[1])*Math.PI/360),(a[1]-b[1])*111195);
function segment(p,a,b,projected){
 const x=111195*Math.cos(p[1]*Math.PI/180),u=(a[0]-p[0])*x,v=(a[1]-p[1])*111195;
 const dx=(b[0]-a[0])*x,dy=(b[1]-a[1])*111195;
 const k=Math.min(1,Math.max(0,-(u*dx+v*dy)/(dx*dx+dy*dy||1)));
 if(projected){projected[0]=a[0]+k*(b[0]-a[0]);projected[1]=a[1]+k*(b[1]-a[1])}
 return Math.sqrt((u+k*dx)**2+(v+k*dy)**2)
}
const areas=boundary.flatMap(poly=>poly.map(ring=>{let x=ring.map(c=>c[0]),y=ring.map(c=>c[1]);return {ring,l:Math.min(...x),r:Math.max(...x),b:Math.min(...y),t:Math.max(...y)}}));
function covered([x,y]){
 if(!Number.isFinite(x)||!Number.isFinite(y))return false;
 let inside=false;
 for(const {ring,l,r,b,t} of areas){
  if(x<l||x>r||y<b||y>t)continue;
  for(let i=1;i<ring.length;i++){
   const [u,v]=ring[i-1],[w,z]=ring[i];
   if((v>y)!=(z>y)&&x<(w-u)*(y-v)/(z-v)+u)inside=!inside
  }
 }
 return inside
}
let schoolIndexSource,schoolIndex;
function check(r){
 const c=r?.geometry?.coordinates;
 if(!Array.isArray(c)||c.length<2||!Number.isFinite(r.duration)||!(r.distance>0)||schools.length!==6278)throw Error('Incomplete route or school data.');
 for(let i=0;i<c.length;i++){
  if(!covered(c[i]))throw Error('Outside Florida coverage. Choose a different route.');
  if(i){
   const a=c[i-1],b=c[i],n=Math.ceil(dist(a,b)/200);
   for(let k=1;k<n;k++)if(!covered([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]))throw Error('Route leaves Florida coverage.')
  }
 }
 if(schoolIndexSource!==schools){
  schoolIndex=schools.slice().sort((a,b)=>a.lat-b.lat);
  schoolIndexSource=schools
 }
 const byLat=schoolIndex,seen=new Set(),hits=[];
 for(let i=1;i<c.length;i++){
  const a=c[i-1],b=c[i],south=Math.min(a[1],b[1])-.003,north=Math.max(a[1],b[1])+.003;
  const west=Math.min(a[0],b[0])-.004,east=Math.max(a[0],b[0])+.004;
  let lo=0,hi=byLat.length;
  while(lo<hi){
   const mid=(lo+hi)>>1;
   if(byLat[mid].lat<south)lo=mid+1;else hi=mid
  }
  for(let k=lo;k<byLat.length&&byLat[k].lat<=north;k++){
   const s=byLat[k];
   if(s.lon<west||s.lon>east||seen.has(s))continue;
   if(segment(xy(s),a,b)<=310){hits.push({s,i});seen.add(s)}
  }
 }
 return hits
}
const near=(p,limit=310)=>schools.some(s=>Math.abs(p[1]-s.lat)<.01&&dist(p,xy(s))<=limit);
function ring(s){
 return Array.from({length:21},(_,i)=>{let t=(i%20)*Math.PI/10;return [s.lon+318*Math.cos(t)/(111195*Math.cos(s.lat*Math.PI/180)),s.lat+318*Math.sin(t)/111195]})
}
async function bypass(a,b,blocked,deadline,exitOrigin=null){
 const unique=new Map([...blocked.values()].map(s=>[s.lat+','+s.lon,s]));
 const options=await preferredRoads([a,b],true,unique,deadline);
 let best=null,score=Infinity;
 for(const r of options){
  const c=r.geometry.coordinates;
  if(!r.legs.every(l=>l.steps?.length)||dist(c[0],xy(a))>70||dist(c.at(-1),xy(b))>70||overshootsWestshore(c,xy(a),xy(b)))continue;
  const conflicts=remainingHits(r,exitOrigin),n=conflicts.length;
  if(!n){if(!retracesRoad(c))return r;continue}
  if(conflicts.every(({s})=>blocked.has(s.id)))continue;
  if(n<score){best=r;score=n}
 }
 if(!best)throw Error('No connected road detour.');
 return best
}
function alternateDescription(r,end,destination){
 const street=r.legs.at(-1)?.steps?.slice().reverse().find(step=>step.name?.trim())?.name;
 const gap=Math.round(dist(xy(end),xy(destination))*3.28084);
 const reason=near(xy(destination))?'Destination inside a mapped school zone.':'No full route verified with Avoid schools.';
 return reason+' Pin'+(street?' near '+street:' at '+end.lat.toFixed(5)+', '+end.lon.toFixed(5))+', '+gap+' ft from destination in a straight line. Check parking.'
}
// Sample actual approach roads. Never treat a sampled point as a navigable route.
function approachStops(seeds,a,b){
 const stops=[];
 for(const {r} of seeds){
  const c=r.geometry.coordinates;
  let walked=0;
  for(let i=c.length-1;i>0&&walked<3500;i--){
   const p=c[i],q=c[i-1],length=dist(p,q),n=Math.ceil(length/35);
   for(let k=0;k<n&&walked+k*length/n<3500;k++){
    const v=[p[0]+(q[0]-p[0])*k/n,p[1]+(q[1]-p[1])*k/n];
    const gap=dist(v,xy(b));
    if(gap<100||gap>3000||dist(v,xy(a))<80||!covered(v)||near(v,390)||stops.some(x=>dist(x,v)<140))continue;
    stops.push(v)
   }
   walked+=length
  }
 }
 return stops.sort((x,y)=>dist(x,xy(b))-dist(y,xy(b))).map(pos)
}
// Direction-specific waypoints derived from the Florida road graph.
// © OpenStreetMap contributors, ODbL, Geofabrik extract 2026-12-25.
// These are routing constraints only. Rebuild and recheck all road geometry.
const corridors=[[[-82.4571368,27.9505441],[-82.4595055,27.9578455],[-82.4512385,27.9623923],[-82.4512175,27.9708195],[-82.435527,27.970475],[-82.4306447,27.96024],[-82.4242215,27.9543735],[-82.3593656,27.9380004],[-82.2927026,27.9230933],[-82.236365,27.923171],[-82.2328796,27.9377364],[-82.1538833,27.9374759],[-82.1214885,27.974296],[-82.0939245,28.0206654],[-82.0188618,28.0351514],[-81.9737221,28.0672309],[-81.9737654,28.0740106],[-81.9299692,28.1086184],[-81.873319,28.146968],[-81.799815,28.1571409],[-81.7309599,28.1868559],[-81.665526,28.220322],[-81.6084094,28.2656675],[-81.5906373,28.316307],[-81.5367331,28.3416806],[-81.4883061,28.3954564],[-81.4734173,28.4574945],[-81.4588399,28.4938413],[-81.4329487,28.4930224],[-81.409257,28.4943238],[-81.4061741,28.5001625],[-81.4011735,28.5117381],[-81.390524,28.5146065],[-81.3823494,28.5360725],[-81.3799943,28.5383754]],[[-81.3801565,28.5383193],[-81.4142613,28.494395],[-81.4589339,28.4780491],[-81.4743734,28.4160369],[-81.5131953,28.3681885],[-81.5755934,28.3326108],[-81.598352,28.2895171],[-81.639859,28.240193],[-81.702731,28.199449],[-81.771499,28.169381],[-81.842725,28.1556],[-81.9058674,28.1233414],[-81.95334,28.081332],[-81.9587104,28.073398],[-81.955251,28.063418],[-81.9614266,28.0586884],[-81.9851561,28.0422693],[-82.0558451,28.0317589],[-82.1233125,28.0362813],[-82.187095,28.017016],[-82.2455219,27.9894528],[-82.252848,27.974349],[-82.305322,27.974225],[-82.3731448,27.9815624],[-82.418267,27.98147],[-82.4250865,27.9777944],[-82.430596,27.970448],[-82.4378086,27.9704802],[-82.4512184,27.9695618],[-82.458031,27.960412],[-82.4571368,27.9505441]]];
function closestIndex(path,p){
 return path.reduce((idx,x,i)=>dist(x,p)<dist(path[idx],p)?i:idx,0)
}
// A Tampa approach to Westshore should not run past the destination,
// cross the Howard Frankland Bridge and return from Pinellas.
function overshootsWestshore(c,start,end){
 if(dist(start,end)>4000){
  let approached=false;
  for(const p of c){
   const d=dist(p,end);
   if(d<700)approached=true;
   if(approached&&d>4000)return true
  }
 }
 if(start[0]<-82.55||start[1]<27.94||Math.abs(end[0]+82.535)>.01||Math.abs(end[1]-27.946)>.009)return false;
 let close=false;
 for(const p of c){
  if(close&&p[0]<-82.58&&p[1]<27.94)return true;
  if(dist(p,end)<1400)close=true;
 }
 return false
}
const longerRoads=[{"end":[-81.3799943,28.5383754],"via":[[-82.352317,28.162663],[-82.2501336,28.1961704],[-82.1575005,28.1791386],[-82.1371591,28.071745],[-82.056052,28.0337081],[-82.0079927,28.0379797],[-81.981431,28.062308],[-81.9737086,28.063782],[-81.9737213,28.0671471],[-81.9737654,28.0740106],[-81.9299692,28.1086184],[-81.873319,28.146968],[-81.799815,28.1571409],[-81.7309599,28.1868559],[-81.665526,28.220322],[-81.6084094,28.2656675],[-81.5906373,28.316307],[-81.5367331,28.3416806],[-81.4883061,28.3954564],[-81.4734173,28.4574945],[-81.4588399,28.4938413],[-81.4329487,28.4930224],[-81.409257,28.4943238],[-81.4061741,28.5001625],[-81.4011735,28.5117381],[-81.390524,28.5146065],[-81.3823494,28.5360725]]},{"end":[-81.0228,29.2108],"via":[[-82.352317,28.162663],[-82.3533052,28.2091821],[-82.3528018,28.2383181],[-82.3289715,28.2681969],[-82.3244471,28.3249706],[-82.2893148,28.4202513],[-82.2406402,28.5111009],[-82.1754196,28.5135968],[-82.1328254,28.5074956],[-82.0519372,28.5552805],[-81.9327201,28.577818],[-81.8539324,28.6184424],[-81.7786134,28.677955],[-81.7426111,28.7639354],[-81.6321982,28.7475876],[-81.5356399,28.7758044],[-81.4376901,28.8121199],[-81.3385377,28.8094683],[-81.3049583,28.9033829],[-81.3027975,28.9113099],[-81.2798676,28.940174],[-81.265755,28.949516],[-81.2538265,28.966915],[-81.1923574,29.0590344],[-81.1142056,29.1389312],[-81.0368047,29.1982354]]},{"end":[-80.1918,25.7617],"via":[[-82.352317,28.162663],[-82.2501336,28.1961704],[-82.1575005,28.1791386],[-82.1371591,28.071745],[-82.056052,28.0337081],[-81.9462533,28.0453627],[-81.944476,28.045372],[-81.9407501,28.0453816],[-81.9407768,28.0496838],[-81.895707,28.044288],[-81.8956243,28.0477581],[-81.8367944,28.0529621],[-81.7489349,28.0069741],[-81.7232528,28.0039603],[-81.7178405,28.0039717],[-81.7138206,28.0038756],[-81.7138092,28.000173],[-81.711561,27.996751],[-81.6628409,27.9783471],[-81.5580601,27.9610738],[-81.5394581,27.8943837],[-81.4196973,27.8787932],[-81.325379,27.8135182],[-81.2062707,27.8049248],[-81.0740126,27.7527772],[-80.9766537,27.7221698],[-80.8903718,27.6793229],[-80.8118389,27.5867482],[-80.6949941,27.5593002],[-80.6001939,27.5238717],[-80.486831,27.4846092],[-80.4152774,27.4291278],[-80.4142848,27.354277],[-80.4164339,27.2486709],[-80.3713699,27.1422153],[-80.2704429,27.1199417],[-80.20848,27.0063544],[-80.1508323,26.936395],[-80.0960933,26.859827],[-80.0343724,26.7968702],[-80.0464114,26.7831109],[-80.0510518,26.7833583],[-80.0548921,26.7834091],[-80.0549727,26.7796135],[-80.0632753,26.7737014],[-80.0604333,26.7642993],[-80.067962,26.764568],[-80.069889,26.764614],[-80.0715289,26.7646413],[-80.0716599,26.762495],[-80.0770597,26.7533396],[-80.0794961,26.7499621],[-80.0821868,26.7508016],[-80.083297,26.751928],[-80.08551,26.752966],[-80.0883673,26.7504284],[-80.0894554,26.7437942],[-80.0836614,26.7135511],[-80.08505,26.711955],[-80.0935746,26.7066406],[-80.1080455,26.7030554],[-80.111299,26.703129],[-80.1138031,26.7008569],[-80.1388124,26.7111411],[-80.1738739,26.6121567],[-80.1726864,26.4966303],[-80.1712321,26.3939527],[-80.1867222,26.3483415],[-80.1864585,26.3089748],[-80.1839404,26.226392],[-80.2456607,26.1658127],[-80.2604044,26.131708],[-80.2597269,26.1289573],[-80.2547859,26.1207345],[-80.2525431,26.1207099],[-80.2270915,26.0931851],[-80.1651189,26.0334378],[-80.1757109,26.0135541],[-80.1756507,26.00637],[-80.1711858,25.9956986],[-80.1710705,25.9922492],[-80.1709364,25.9885351],[-80.1844959,25.9483301],[-80.2071859,25.9282791],[-80.2101047,25.9260446],[-80.2039144,25.9184375],[-80.2038321,25.9166467],[-80.2029536,25.9145471],[-80.1989271,25.895355],[-80.1986813,25.8900666],[-80.1935067,25.8899533],[-80.1908741,25.8873447],[-80.1925168,25.8849181],[-80.191684,25.884948],[-80.191668,25.882392],[-80.1942543,25.8822994],[-80.194067,25.8780121],[-80.1938681,25.8733534],[-80.1937669,25.8711234],[-80.1935044,25.865283],[-80.1930565,25.8540985],[-80.1929692,25.8519647],[-80.1927043,25.8452599],[-80.1923724,25.8364656],[-80.1922308,25.8326253],[-80.188178,25.8325701],[-80.187955,25.827972],[-80.1959435,25.8252818],[-80.2037567,25.8176399],[-80.2078685,25.8175311],[-80.2149773,25.8098298],[-80.215754,25.805704],[-80.219655,25.8055745],[-80.2195531,25.8031182],[-80.2192093,25.7948788],[-80.223157,25.7910934],[-80.2230775,25.7887744],[-80.2229302,25.7841764],[-80.2225909,25.779705],[-80.2230015,25.7761459],[-80.2223156,25.7752272],[-80.2213336,25.7726886],[-80.2226546,25.7693841],[-80.2195043,25.763334],[-80.2175278,25.7631005],[-80.2143394,25.763198],[-80.2143269,25.7658637],[-80.2103616,25.7659535],[-80.2083075,25.765975],[-80.2062569,25.7660335],[-80.2025934,25.7661433],[-80.1996433,25.7662423],[-80.197863,25.7662829]],"alt":[-80.19568,25.765377]}];
function candidatePath(a,b){
 const A=xy(a),B=xy(b);
 if(A[1]>28.157&&A[1]<28.18&&Math.abs(A[0]+82.33)<.02&&!near(A)){
  for(const path of longerRoads){
   if(dist(path.end,B)>(path.alt?450:1300))continue;
   const partial=near(B);
   if(partial&&(!path.alt||dist(path.alt,B)>1000))continue;
   const target=partial?path.alt:B;
   if(near(target))continue;
   return {origin:A,target,via:path.via,preview:false,partial}
  }
 }
 const newTampa=p=>p[1]>28.157&&p[1]<28.18&&Math.abs(p[0]+82.33)<.02;
 const onMLK=p=>p[0]>=-82.502&&p[0]<=-82.477&&Math.abs(p[1]-27.9814)<.0035;
 const inbound=onMLK(A)&&newTampa(B);
 if((newTampa(A)||inbound)&&!near(A)&&!near(B)){
  const westshore=Math.abs(B[0]+82.535)<.006&&Math.abs(B[1]-27.946)<.004;
  const westMLK=inbound||onMLK(B);
  if(westshore||westMLK){
   const via=[[-82.352317, 28.162663], [-82.3533052, 28.2091821], [-82.3768769, 28.2072042], [-82.408777, 28.1465587], [-82.4523839, 28.0961176], [-82.4597137, 28.087863], [-82.4675956, 28.0690552], [-82.474614, 28.043167], [-82.5006591, 28.0363063]];
   if(westMLK)via.push([-82.505433,27.983418]);
   if(inbound)via.reverse();
   return {origin:A,target:B,via,preview:false,partial:false,westMLK,inbound}
  }
 }
 // Southbound New Tampa / I-75. Use public road waypoints only.
 if(A[1]>28.157 && A[1]<28.19 && B[1]<28.001 && B[1]>27.956 &&
    Math.abs(A[0]+82.33)<.021 && Math.abs(B[0]+82.35)<.05 && !near(A)&&!near(B))
   return {origin:A,target:B,via:[[-82.352317, 28.162663], [-82.3533052, 28.2091821], [-82.3768769, 28.2072042], [-82.381542, 28.1411816], [-82.3541191, 28.0857591], [-82.3564765, 28.0325115], [-82.3515493, 28.0319244]],preview:false,partial:false};
 if(dist(A,B)<30000)return null;
 for(const path of corridors){
  const start=closestIndex(path,A),end=closestIndex(path,B);
  if(end-start<5||dist(path[start],A)>28000||dist(path[end],B)>28000)continue;
  if(dist(path[start],A)+dist(path[end],B)>dist(A,B)*.55)continue;
  const preview=!!a.cityOnly&&!a.fix&&(near(A)||(start===0&&dist(A,path[0])>5&&dist(A,path[0])<150));
  if(preview&&(start!==0||dist(A,path[0])>2000))continue;
  const origin=preview?path[0]:A;
  const partial=near(B);
  let target=B;
  if(partial){
   if(dist(B,path[end])>1400)continue;
   target=path[end]
  }
  if(near(origin)||near(target))continue;
  const via=path.slice(start,end+1).filter(x=>dist(origin,x)>150&&dist(target,x)>150);
  return {origin,target,via,preview,partial}
 }
 return null
}
async function corridorRoute(spec,alive,deadline){
 const {origin,target,via,preview,partial}=spec;
 const points=[origin,...via,target];
 const path=points.map(p=>p.map(v=>v.toFixed(6)).join(',')).join(';');
 let query=path+'?overview=full&geometries=geojson&steps=true&alternatives=false&continue_straight=true';
 if(spec.inbound){
  // Snap divided-road guide points to the return carriageway.
  const bearings=via.map((p,i)=>{
   const a=points[i],b=points[i+2];
   return Math.round((Math.atan2((b[0]-a[0])*Math.cos(p[1]*Math.PI/180),b[1]-a[1])*180/Math.PI+360)%360)%360+',85'
  });
  query+='&bearings=;'+bearings.join(';')+';'
 }
 progress(39,'Checking the Florida road network',via.length+' intermediate points · full route check');
 function validated(r){
  const c=r?.geometry?.coordinates;
  if(!c?.length||r.legs?.length!==points.length-1||!r.legs.every(l=>l.steps?.length))return null;
  if(spec.inbound&&retracesRoad(c))return null;
  if(spec.westMLK&&(
     r.distance>2.55*dist(origin,target)||
     r.legs.slice(1).some(leg=>leg.steps.some(step=>step.maneuver?.modifier==='uturn'))
  ))return null;
  if(overshootsWestshore(c,origin,target)||dist(c[0],origin)>70||dist(c.at(-1),target)>70)return null;
  progress(87,'Checking all road segments','Florida · public and private school points');
  const hits=check(r);
  if(hits.length)return null;
  return {...r,strict:true,conflicts:0,preview,partial,corridor:true}
 }
 
 for(const prefix of ['https://router.project-osrm.org/route/v1/driving/','https://routing.openstreetmap.de/routed-car/route/v1/driving/']){
  if(!alive())throw Error('Cancelled');
  try{
   if(Date.now()>=deadline)return null;
   const data=await j(prefix+query,{},Math.min(3500,deadline-Date.now()));
   for(const r of data.routes||[]){
    if(!alive())throw Error('Cancelled');
    const result=validated(r);
    if(result)return result
   }
  }catch(e){if(!alive())throw Error('Cancelled')}
 }
 return null
}
function routeSteps(r){
 if(r.guide)return r.guide;
 const last=r.legs.length-1;
 r.guide=r.legs.flatMap((leg,i)=>leg.steps.filter(s=>s.maneuver?.type!=='arrive'||i===last));
 return r.guide
}

// Only for a deviation during active guidance. Never waive another
// circle, a return to the same circle or a path leading deeper inside.
function remainingHits(r,origin,hits=check(r)){
 if(!origin)return hits;
 const c=r.geometry.coordinates;
 return hits.filter(({s})=>{
  const center=xy(s),start=dist(origin,center);
  if(start>310||dist(c[0],origin)>40||dist(c[0],center)<start-3)return true;
  let outside=dist(c[0],center)>310,length=0;
  for(let i=1;i<c.length;i++){
   const a=c[i-1],b=c[i],d=segment(center,a,b);
   if(outside){if(d<=310)return true;continue}
   if(d<dist(a,center)-2||d<start-3)return true;
   const q=dist(b,center),step=dist(a,b);
   if(q>310){
    let lo=0,hi=1;
    for(let k=0;k<16;k++){const t=(lo+hi)/2;if(dist([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])],center)>310)hi=t;else lo=t}
    length+=step*hi;outside=true
   }else length+=step;
   if(length>550)return true
  }
  return !outside
 })
}
async function plan(a,b,strict,alive,pool,repairing=false){
 const exitOrigin=repairing&&strict&&near(xy(a))?xy(a):null;
 const evaluate=r=>remainingHits(r,exitOrigin);
 const finishBy=Date.now()+18000;
 let deadline=finishBy;
 const canOfferStop=strict&&!repairing;
 const ensure=()=>{
  if(!alive())throw Error('Cancelled');
  if(Date.now()>=deadline)throw Error('Routing timed out. No verified route yet. Tap Directions to retry.')
 };
 if(!covered(xy(a))||!covered(xy(b)))throw Error('Only Florida routes are supported.');
 const spec=strict&&!repairing&&!roadPreferences()&&candidatePath(a,b);
 if(spec){
  const result=await corridorRoute(spec,alive,Math.min(deadline,Date.now()+5000));
  if(result){
   // Offer alternatives after showing the verified route.
   return result
  }
  ensure();
 }
 if(strict&&!exitOrigin&&near(xy(a)))throw Error('Start is inside or too close to a mapped zone. Strict navigation is blocked.');
 let options;
 try{options=await route(a,b,[],true,deadline)}
 catch(e){
  ensure();
  if(roadPreferences())throw e;
  options=await preferredRoads([a,b],true,null,deadline)
 }
 ensure();
 const rows=options.map(r=>({r,h:evaluate(r)})).sort((a,b)=>a.r.duration-b.r.duration);
 const valid=rows.find(({r,h})=>(!strict||(!retracesRoad(r.geometry.coordinates)&&r.legs?.length&&r.legs.every(l=>l.steps?.length)))&&!overshootsWestshore(r.geometry.coordinates,xy(a),xy(b))&&dist(r.geometry.coordinates[0],xy(a))<120&&dist(r.geometry.coordinates.at(-1),xy(b))<120&&(!strict||!h.length));
 if(valid&&(!strict||!near(xy(b))))pool?.push(...options);
 if(valid&&(!strict||!near(xy(b))))return {...valid.r,partial:false,strict,conflicts:valid.h.length};
 if(!strict)throw Error('No road close enough to the requested points.');
 const blockedEnd=near(xy(b));
 const seeds=rows.filter(({r,h})=>h.length||blockedEnd).sort((a,b)=>a.h.length-b.h.length||a.r.duration-b.r.duration);
 if(!seeds.length)throw Error('No verified route connects the requested endpoints.');
 const stops=canOfferStop?approachStops(seeds,a,b):[];
 const reserve=stops.length?2:0;
 if(reserve)deadline=Math.max(Date.now(),finishBy-5200);
 const goal=b;
 let count=0,last=0;
 const allZones=new Map();
 for(const seed of seeds)for(const {s} of seed.h)allZones.set(s.id,s);
 let firstAttempt=true;
 async function repair(from,to,seed,hits,depth=0){
  const blocked=new Map(firstAttempt&&depth===0&&allZones.size<=16?allZones:[]);
  firstAttempt=false;
  let splitNeeded=false;
  for(let pass=0;pass<10;pass++){
   ensure();
   const c=seed.geometry.coordinates;
   for(const {s} of hits){blocked.set(s.id,s);allZones.set(s.id,s)}
   if((blocked.size>12||splitNeeded)&&depth<5&&hits.length>1){
    let gap=-1,mid=0;
    for(let j=1;j<hits.length;j++){
      const w=dist(c[hits[j].i],c[hits[j-1].i])*Math.min(j,hits.length-j);
      if(w>gap){gap=w;mid=(hits[j].i+hits[j-1].i)/2}
    }
    let split=-1,score=Infinity;
    for(let k=1;k<c.length-1;k++){
     if(Math.abs(k-mid)>=score||dist(c[k],xy(from))<650||dist(c[k],xy(to))<650||near(c[k],490))continue;
     if(k<=hits[0].i||k>=hits.at(-1).i)continue;
     split=k;score=Math.abs(k-mid)
    }
    if(split>0){
     const pivot=pos(c[split]),part=coords=>({...seed,geometry:{type:'LineString',coordinates:coords}});
     const l=part(c.slice(0,split+1)),r=part(c.slice(split));
     const one=await repair(from,pivot,l,evaluate(l),depth+1);
     const two=await repair(pivot,to,r,check(r),depth+1);
     if(dist(one.geometry.coordinates.at(-1),two.geometry.coordinates[0])>3)throw Error('Road segments did not connect. Try a different destination.');
     return {geometry:{type:'LineString',coordinates:one.geometry.coordinates.concat(two.geometry.coordinates)},distance:one.distance+two.distance,duration:one.duration+two.duration,legs:[...one.legs,...two.legs]}
    }
   }
   if(count>=10-reserve||Date.now()>=deadline)throw Error('Detour search limit reached. Navigation has not started. Please retry.');
   if(blocked.size>32)break;
   if(depth===0&&count>=8-reserve&&seeds.length>1&&tried.size===1)break;
   progress(Math.min(91,40+4*count),'Checking road detours','Section '+(++count)+' · '+blocked.size+' zones');
   await new Promise(res=>setTimeout(res,Math.max(0,Math.min(deadline-Date.now(),1050+last-Date.now()))));
   ensure();last=Date.now();
   try{seed=await bypass(from,to,blocked,deadline,from===a?exitOrigin:null)}
   catch(e){
    ensure();
    if(!splitNeeded&&hits.length>1&&depth<5&&pass<9){
     splitNeeded=true;
     continue
    }
    let received=false,improvement=null;
    const pivot=hits[Math.floor(hits.length/2)];
    if(pivot){
     const p=xy(pivot.s),u=c[Math.max(0,pivot.i-5)],v=c[Math.min(c.length-1,pivot.i+5)];
     const bearing=Math.atan2((v[1]-u[1])*111195,(v[0]-u[0])*98000);
     for(const side of [1,-1]){
      ensure();
      const via=[p[0]-side*Math.sin(bearing)*.009,p[1]+side*Math.cos(bearing)*.008];
      if(near(via,380)||!covered(via))continue;
      progress(82,'Trying a different road','Checking every segment');
      try{
       if(count>=10-reserve||Date.now()>=deadline)break;
       count++;
       const alt=await route(from,to,[pos(via)],false,deadline);
       received=received||alt.length>0;
       ensure();
       for(const x of alt){
        const line=x.geometry?.coordinates;
        if(!line?.length||x.legs?.length!==2||!x.legs.every(l=>l.steps?.length)||
           overshootsWestshore(line,xy(from),xy(to))||dist(line[0],xy(from))>=70||
           dist(line.at(-1),xy(to))>=70||retracesRoad(line))continue;
        const left=evaluate(x);
        if(!left.length)return x;
        if(left.length<(improvement?.left.length??hits.length))improvement={x,left}
       }
      }catch(_){ensure()}
     }
    }
    if(improvement){
     seed=improvement.x;hits=improvement.left;splitNeeded=false;
     continue
    }
    if(received)throw Error('Alternate roads failed the school zone or endpoint check. Navigation has not started.');
    if(count>=10-reserve||Date.now()>=deadline)throw Error('Detour search limit reached. Navigation has not started. Please retry.');
    throw Error('No usable detour returned by routing services. Navigation has not started. Please retry.')
   }
   ensure();
   hits=evaluate(seed);
   if(!hits.length)return seed;
   // Keep a failed full-route request from consuming the entire retry budget.
   if(pass>=1&&hits.length>1)splitNeeded=true;
   
  }
  throw Error('No verified detour around all mapped school zones. Navigation has not started.')
 }
 let r,lastError;
 const tried=new Set();
 for(const seed of seeds){
  if(blockedEnd||Date.now()>=deadline)break;
  ensure();
  const key=seed.h.map(h=>h.s.id).sort().join('|');
  if(tried.has(key))continue;
  tried.add(key);
  try{
   const candidate=await repair(a,goal,seed.r,seed.h);
   ensure();
   const line=candidate.geometry.coordinates;
   if(retracesRoad(line)||overshootsWestshore(line,xy(a),xy(goal))||evaluate(candidate).length||
      dist(line[0],xy(a))>120||dist(line.at(-1),xy(goal))>120){
    lastError=Error('Detour failed the final route check. Navigation has not started.');
    continue
   }
   r=candidate;
   break
  }catch(e){
   if(!alive())throw Error('Cancelled');
   lastError=e;
   if(count>=10-reserve||Date.now()>=deadline)break
  }
 }
 if(r)return {...r,partial:false,strict,conflicts:0};
 deadline=finishBy;
 ensure();
 // A reroute must keep the driver's confirmed target. Only preview can offer a new stop.
 if(blockedEnd&&!canOfferStop)throw Error('Destination inside a mapped school zone.');
 const targets=stops.length?[stops[0],stops.find(p=>dist(xy(p),xy(stops[0]))>400)||stops[1]].filter(Boolean):[];
 for(const stop of targets){
  if(count>=10||Date.now()>=deadline)break;
  ensure();
  progress(92,'Checking a nearby arrival','Verifying the road to the pin');
  const wait=Math.max(0,last+1050-Date.now());
  if(Date.now()+wait>=deadline)break;
  if(wait)await new Promise(resolve=>setTimeout(resolve,wait));
  ensure();last=Date.now();count++;
  try{
   const roads=await preferredRoads([a,stop],true,allZones.size<=32?allZones:null,deadline);
   ensure();
   for(const road of roads){
    const line=road.geometry.coordinates,end=line.at(-1);
    if(!road.legs?.length||!road.legs.every(l=>l.steps?.length)||!(road.duration>0)||
       dist(line[0],xy(a))>70||dist(end,xy(stop))>70||dist(end,xy(b))>3000||
       near(end,345)||retracesRoad(line)||overshootsWestshore(line,xy(a),xy(stop))||check(road).length)continue;
    return {...road,partial:true,strict:true,conflicts:0}
   }
  }catch(e){ensure();lastError=e}
 }
 if(canOfferStop)throw Error((blockedEnd?'Destination inside a mapped school zone. ':'')+'Could not verify a route or nearby arrival. Try another location or retry.');
 throw lastError||Error('No verified detour found.');
}
const geo='https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/';
let selected={o:null,d:null};
const pending={};
function extent(){
 const p=selected.o||activeOrigin||{lon:-82.45,lat:27.95};
 return {location:p.lon+','+p.lat,searchExtent:[p.lon-2,p.lat-1.2,p.lon+2,p.lat+1.2].join(',')}
}
async function suggestions(q,signal){
 const params=new URLSearchParams({text:q,countryCode:'USA',maxSuggestions:10,f:'json',...extent()});
 const data=await Promise.any([
  fetch('/suggest',{method:'POST',body:params,signal}).then(r=>r.json()).then(d=>{if(!d.suggestions)throw Error();return d}),
  new Promise(res=>setTimeout(res,3200)).then(()=>{if(signal.aborted)throw Error();return fetch(geo+'suggest?'+params,{signal})}).then(r=>r.json())
 ]);
 return (data.suggestions||[]).filter(v=>!v.isCollection&&/, (FL|Florida)(,|$)/i.test(v.text))
}
async function locate(q,key){
 const args=new URLSearchParams({SingleLine:q,sourceCountry:'USA',outSR:4326,f:'json',maxLocations:6,location:extent().location});
 if(key)args.set('magicKey',key);
 let candidates=[];
 try{candidates=(await j('/locate',{method:'POST',body:args},8500)).candidates||[]}catch(_){}
 if(!candidates.length)try{candidates=(await j(geo+'findAddressCandidates?'+args,{},9500)).candidates||[]}catch(_){}
 const num=q.match(/^\d+\b/)?.[0];
 const v=candidates.find(x=>x.score>=80&&(!num||x.address.startsWith(num+' '))&&covered([x.location.x,x.location.y]));
 if(v)return {lon:v.location.x,lat:v.location.y,label:v.address};
 throw Error('No reliable Florida match. Include city or ZIP and select a suggestion.')
}
const normText=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
// Verified public office listing https://www.jacobs.com/locations/americas/united-states
const localOffices=[{name:'Jacobs',street:'5401 W Kennedy Blvd, Suite 300, Tampa, FL 33609',lon:-82.534730565983,lat:27.945614377011,aliases:['jacobs','jacobs engineering','jacobs engineering group','jacobs solutions']}];
function officeMatches(q){
 const key=normText(q).replace(/ (florida|fl)$/,'').replace(/ tampa$/,'');
 return localOffices.filter(x=>key.length>=3&&(x.aliases.some(a=>a.startsWith(key))||key.length>=8&&normText(x.street).startsWith(key))).map(x=>({...x,verified:true}))
}
async function businesses(q,signal){
 const r=await fetch('/businesses',{method:'POST',signal,body:new URLSearchParams({text:q,location:extent().location})});
 if(!r.ok)return [];
 const data=await r.json(),out=[];
 const tokens=normText(q).split(' ').filter(t=>t.length>1);
 const city=normText(q).replace(/ (fl|florida)$/,'').match(/ (tampa|orlando|miami|jacksonville|clearwater|wesley chapel|st petersburg|brandon|lakeland|sarasota|lutz|riverview|st pete)$/)?.[1];
 for(const v of data.candidates||[]){
  const a=v.attributes||{},name=a.PlaceName||v.address,street=a.Place_addr||'',{x:lon,y:lat}=v.location||{};
  if(!name||!street||a.RegionAbbr!=='FL'||v.score<75||!Number.isFinite(lon)||!Number.isFinite(lat)||!covered([lon,lat]))continue;
  const n=normText(name),loc=normText(a.City||'');
  if(city&&loc!==city&&!loc.includes(city)&&!(city==='st pete'&&loc.includes('petersburg')))continue;
  const matched=tokens.some(w=>n.split(' ').some(t=>t.startsWith(w))&&w!==loc&&w!=='fl');
  if(!matched)continue;
  const rank=normText(q).startsWith(n)?3:n.startsWith(tokens[0])?2:1;
  out.push({name,street:street.replace(/, Florida,? /,', FL '),lat,lon,rank,score:v.score,meters:dist(xy(activeOrigin||{lon:-82.45,lat:27.95}),[lon,lat])})
 }
 return out.sort((a,b)=>b.rank-a.rank||b.score-a.score||a.meters-b.meters)
}
function hideList(k){clearTimeout(timers[k]);pending[k]?.abort();$(k+'s').style.display='none'}
function searchField(k){
 const el=$(k),box=$(k+'s'),q=el.value.trim();
 hideList(k);box.replaceChildren();
 if(q.length<3)return;
 const controller=pending[k]=new AbortController(),signal=controller.signal;
 const isAddress=/^\d/.test(q);
 const direct=officeMatches(q);
 const stale=()=>signal.aborted||el.value.trim()!==q;
 let places=[],general=[],busy=true;
 function render(){
  if(stale())return;
  const seen=new Set(),frag=document.createDocumentFragment();
  const all=[...direct,...places.slice(0,8),...general.map(x=>{
    const [name,...rest]=x.text.replace(/, USA$/,'').split(', ');
    return {name,street:rest.join(', '),suggestion:x}
  })];
  for(const item of all){
   const key=normText(item.name)+'|'+normText(item.street).split(' ').slice(0,3).join(' ');
   if(seen.has(key))continue;
   seen.add(key);
   const row=document.createElement('button');row.type='button';row.className='item';
   const badge=document.createElement('span'),lines=document.createElement('span'),title=document.createElement('strong'),addr=document.createElement('span');
   badge.className='badge';lines.className='placeLines';addr.className='placeStreet';
   const known=item.lat!=null;
   badge.innerHTML=known?'<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 12h18m-9-1v3"/></svg>':'<svg viewBox="0 0 24 24"><path d="M12 22S4 14 4 9a8 8 0 1116 0c0 5-8 13-8 13Z"/><circle cx="12" cy="9" r="2.5"/></svg>';
   if(known&&activeOrigin){const miles=dist(xy(activeOrigin),xy(item))/1609.344;badge.append((miles<10?miles.toFixed(1):Math.round(miles))+' mi')}
   title.textContent=item.name;addr.textContent=item.street;lines.append(title,addr);row.append(badge,lines);
   row.onclick=()=>{
    hideList(k);const label=known?item.name+' · '+item.street:item.suggestion.text.replace(/, USA$/,'');
    el.value=label;selected[k]=known?{lat:item.lat,lon:item.lon,label}:{query:item.suggestion.text,key:item.suggestion.magicKey};
    invalidate();build()
   };
   frag.append(row);
   if(seen.size===11)break
  }
  if(!seen.size){const msg=document.createElement('div');msg.className='hint';msg.textContent=busy?'Searching…':'Try the business name with a city or ZIP.';frag.append(msg)}
  box.replaceChildren(frag);box.style.display='block'
 }
 if(direct.length)render();
 timers[k]=setTimeout(async()=>{
  if(stale())return;
  render();
  const timeout=setTimeout(()=>{if(!stale()){busy=false;render();controller.abort()}},11000);
  const tasks=[suggestions(q,signal).then(r=>{general=r;if(isAddress||!places.length&&!direct.length)render()})];
  if(!isAddress||/^[0-9]\w*\s+([a-z]+\s+)?(fitness|eleven|bank|cafe|store)\b/i.test(q))tasks.push(businesses(q,signal).then(r=>{places=r;render()}));
  await Promise.allSettled(tasks);clearTimeout(timeout);busy=false;render()
 },280)
}
for(const k of ['o','d']){
 const el=$(k);
 el.onfocus=()=>{hideList(k==='o'?'d':'o');if(el.value.trim().length>=3&&!selected[k])searchField(k)};
 el.oninput=()=>{selected[k]=null;invalidate();searchField(k)};
 el.onkeydown=e=>{if(e.key==='Escape'){hideList(k);el.blur()}if(e.key==='Enter'){e.preventDefault();submitDestination()}}
}
function submitDestination(){
 const q=$('d').value.trim();
 if(!q||selected.d||/^\d/.test(q))return build();
 const first=$('ds').querySelector('button');
 if($('ds').style.display!=='block'||!first){searchField('d');$('d').blur();return}
 $('d').blur();
 if(officeMatches(q).length||$('ds').querySelectorAll('button').length===1)first.click()
}
document.addEventListener('click',e=>{for(const k of ['o','d'])if(!$(k).parentNode.contains(e.target)&&!e.target.closest('#go'))hideList(k)});
async function resolveField(k){
 const s=selected[k],q=$(k).value.trim();
 if(k==='o'&&(!q||q==='Current location'))return gpsOnce();
 if(!q)throw Error('Enter a destination.');
 if(s?.lat!=null)return s;
 const result=await locate(s?.query||q,s?.key);
 if($(k).value.trim()!==q)throw Error('Address changed.');
 result.cityOnly=/^(tampa|orlando)(,? +(?:fl|florida))?(,? +usa)?$/i.test(q.trim())&&/^(tampa|orlando), (fl|florida)$/i.test(result.label);
 selected[k]=result;$(k).value=result.label;
 return result
}
/* ZonePilot GPS v12 app controller */
let NAV_DEST=null;

function restrictedBBox(r,padKm=1.2){return routeBox(r,padKm)}
async function overpassRestricted(r){
  if(!$('restricted').checked)return[];
  const b=restrictedBBox(r),q=`[out:json][timeout:8];(nwr["amenity"~"^(police|courthouse|prison|university|college)$"](${b.ymin},${b.xmin},${b.ymax},${b.xmax});nwr["aeroway"="terminal"](${b.ymin},${b.xmin},${b.ymax},${b.xmax}););out center tags;`;
  const body='data='+encodeURIComponent(q),eps=['https://overpass-api.de/api/interpreter'];
  let data=null;
  for(const ep of eps){
    try{
      data=await j(ep,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body},9000);
      break;
    }catch(_){}
  }
  if(!data||data.remark)throw Error('Unavailable');
  return(data.elements||[]).map(e=>{
    const lat=e.lat??e.center?.lat,lon=e.lon??e.center?.lon,t=e.tags||{};
    if(lat==null||lon==null)return null;
    return{name:t.name||(t.amenity||t.aeroway||'restricted'),lat,lon,kind:t.amenity||t.aeroway||'restricted'};
  }).filter(Boolean);
}
function restrictedLabel(k){
  return({police:'Police facility',courthouse:'Courthouse',prison:'Jail / prison',university:'University',college:'College',terminal:'Airport terminal'})[k]||'Potential restricted location';
}
function drawRestricted(list){
  restrictedLayer.clearLayers();
  for(const p of list){
    L.circleMarker([p.lat,p.lon],{radius:5,color:'#fff',weight:2,fillColor:'#8b1e1e',fillOpacity:1})
      .bindPopup('<b>'+p.name.replace(/[<>]/g,'')+'</b><br>'+restrictedLabel(p.kind)+'<br><small>Potential firearm-restricted location. No distance buffer applied; verify current law and site rules.</small>')
      .addTo(restrictedLayer);
  }
}
function destinationWarning(dest,list){
  let nearest=null,dist=Infinity;
  for(const p of list){
    const d=Math.hypot((dest.lat-p.lat)*111195,(dest.lon-p.lon)*111195*Math.cos(dest.lat*Math.PI/180));
    if(d<dist){dist=d;nearest=p}
  }
  return nearest&&dist<180
    ?'Destination is near '+nearest.name+' ('+restrictedLabel(nearest.kind)+'). Verify firearm restrictions before entering.'
    :'';
}
let progressLines=[],progressRoute=null,progressIndex=1;
function paintSelected(ll){
 routeLayer.clearLayers();progressLines=[];progressRoute=null;
 const stroke=(pts,color,weight,opacity=1)=>L.polyline(pts,{color,weight,opacity,lineCap:'round',lineJoin:'round'}).addTo(routeLayer);
 if(tracking&&window.__SZ_MAP_MODE==='google'){
  const width=Math.max(11,Math.min(15,Math.round(innerWidth*.033)));
  stroke(ll,'#72baff',width+3);stroke(ll,'#087fff',width);
  progressLines=[stroke([ll[0]],'#5d7088',width)];
  return
 }
 if(tracking){stroke(ll,'#fff',16);stroke(ll,'#64758c',12)}
 progressLines=tracking?[stroke(ll,'#143d88',16,.86),stroke(ll,'#fff',14),stroke(ll,'#1066ff',12)]:[stroke(ll,'#192199',10),stroke(ll,'#5065ff',6)]
}
// Match controls once per route and tile. Distances follow the driving direction.
function matchRoadSigns(route,points){
 const line=route.geometry.coordinates, lengths=[0], hits=[];
 for(let i=1;i<line.length;i++)lengths.push(lengths[i-1]+dist(line[i-1],line[i]));
 // Only the reported approach, never the cross street or the return trip.
 const extra=[],steps=route.legs?.flatMap(l=>l.steps||[])||[];
 for(let i=1;i<steps.length;i++){
  const prev=steps[i-1],next=steps[i],pt=next.maneuver?.location||prev.geometry?.coordinates?.at(-1);
  if(pt&&pt[1]>28.14&&pt[1]<28.19&&pt[0]>-82.36&&pt[0]<-82.28&&
     /^Oak Glade Ave(?:nue)?$/i.test(prev.name)&&/^Oak Preserve (?:Blvd|Boulevard)$/i.test(next.name))
   extra.push([pt[1],pt[0],1,true])
 }
 for(const [lat,lng,type,reported] of points.concat(extra)){
  const p=[lng,lat],q=[];
  let best=type?10:7,match;
  for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i];
   if(lat<Math.min(a[1],b[1])-.0001||lat>Math.max(a[1],b[1])+.0001||
      lng<Math.min(a[0],b[0])-.00012||lng>Math.max(a[0],b[0])+.00012)continue;
   const gap=segment(p,a,b,q);
   if(gap>=best)continue;
   best=gap;match={lat:q[1],lng:q[0],type,gap,at:lengths[i-1]+dist(a,q),reported}
  }
  if(match)hits.push(match)
 }
 hits.sort((a,b)=>a.at-b.at||a.gap-b.gap);
 const signs=[];
 for(const hit of hits){
  const last=signs.at(-1);
  if(last&&last.type===hit.type&&hit.at-last.at<(hit.type?24:62))continue;
  signs.push(hit)
 }
 return {signs,lengths}
}
function syncRoadSigns(index=1,point=null){
 window.zpRoadState={route:tracking?AR:null,index,point};
 window.dispatchEvent(new Event('zp-road-change'))
}
function roadProgress(r,idx,x,off,accuracy){
 if(off>35||accuracy>40)return;
 const c=r.geometry.coordinates;
 if(progressRoute!==r){
  paintSelected(c.map(([lng,lat])=>[lat,lng]));
  progressRoute=r;progressIndex=1
 }
 if(idx<progressIndex)return;
 progressIndex=idx;
 const q=[];segment(x,c[idx-1],c[idx],q);syncRoadSigns(idx,q);
 // Extend the gray prefix in place instead of rebuilding three full paths per fix.
 const path=progressLines[0]?.path;
 if(path){
  const point=p=>new window.google.maps.LatLng(p[1],p[0]);
  if(path.getLength()>1)path.pop();
  for(let i=path.getLength();i<idx;i++)path.push(point(c[i]));
  path.push(point(q));return
 }
 const rest=[q,...c.slice(idx)].map(([lng,lat])=>[lat,lng]);
 if(progressLines.every(l=>typeof l.setLatLngs==='function')){
  for(const l of progressLines)l.setLatLngs(rest)
 }else{
  routeLayer.clearLayers();
  L.polyline(c.map(([x,y])=>[y,x]),{color:'#64748b',weight:6}).addTo(routeLayer);
  L.polyline(rest,{color:'#1066ff',weight:7}).addTo(routeLayer)
 }
}
function drawRoute(r,a,b){
  routeLayer.clearLayers();
  markerLayer.clearLayers();
  if(!r)return;
  const ll=r.geometry.coordinates.map(p=>[p[1],p[0]]);

  paintSelected(ll);
  if(!tracking)L.circleMarker([a.lat,a.lon],{
    radius:8,color:'#fff',weight:3,fillColor:'#0b69ff',fillOpacity:1
  }).addTo(gpsLayer);

  const end=b;
  L.marker([end.lat,end.lon]).bindPopup(
    r.partial
      ?'<b>Alternate endpoint</b><br>Check parking before stopping.'
      :'Destination'
  ).addTo(markerLayer);

  if(!tracking&&!choices?.manualCamera&&window.__SZ_MAP_MODE!=='google')map.fitBounds(ll,{padding:[40,40]});
  drawFloridaSchools(r);
}
let gpsTimer,version=0,tracking=false,navGoal=null,rerouting=false;
function stop(){
 guideRoute=null;guideData=null;lastMatch=-1;
 journal.finish();cancelRepair();watchEpoch++;gpsLayer.clearLayers();
 $('schoolAlert').textContent='';$('prog').style.display='none';followCenter=true;
 tracking=false;syncVoice();syncRoadSigns();clearTimeout(gpsTimer);gpsTimer=null;
 if(watch!==null)navigator.geolocation.clearWatch(watch);
 watch=null;window.__exitNavVisual();$('nav').style.display='none';
 if(AR)paintSelected(AR.geometry.coordinates.map(([x,y])=>[y,x]));
 if(AR?.strict&&AR.exitingZone){$('sumSub').textContent='Route starts in a mapped zone. Recalculate from your current position.';AR.preview=true;$('navBtn').textContent='Use GPS'}
 window.webkit?.messageHandlers?.carRoute?.postMessage({end:true});sentRoute=null;
 $('sum').style.display=AR?'block':'none';
 if(AR){updateDrive(AR);drawFloridaSchools(AR)}
 $('navBtn').disabled=false;map.resize?.()
}
function invalidate(){
 resetChoices();
 document.body.classList.remove('placeView');driveTools.firstElementChild.textContent='Drive';
 document.body.classList.remove('preview');$('clear').hidden=!$('d').value;

 version++;if(tracking)stop();waitingStart=false;$('navBtn').disabled=false;
 AR=null;navGoal=null;DEST=null;syncRoadSigns();if(activeOrigin)markMe(activeOrigin);idleStart();$('sumMain').textContent='';$('sumSub').textContent='';
 for(const layer of [schoolLayer,restrictedLayer,routeLayer,markerLayer])layer.clearLayers();
 $('sum').style.display='none';$('prog').style.display='none';$('go').disabled=false;
 $('destWarning').textContent='';status($('avoid').checked?'Florida · 1,000 ft around mapped points only. Property lines not included.':'Standard route','warn')
}
$('avoid').onchange=invalidate;
for(const id of ['avoidFreeways','avoidTolls']){
 const input=$(id),key='zp.route.'+id;
 try{input.checked=localStorage.getItem(key)==='1'}catch{}
 input.onchange=()=>{
  try{localStorage.setItem(key,input.checked?'1':'0')}catch{}
  const refresh=!!AR&&!tracking;
  invalidate();
  if(refresh)build()
 }
}
function warning(e){
 if(e.code===2||e.code===3)return 'GPS signal unavailable. Move outside and try again.';
 const s=e.message||String(e);
 return e.code===1||/denied/i.test(s)?'GPS denied. Allow Location for this website, then try again.':s
}
async function places(){
 const r=AR;restrictedLayer.clearLayers();$('destWarning').textContent='';
 if(!r||!$('restricted').checked)return;
 $('destWarning').textContent='Checking other locations…';
 try{
  const list=await overpassRestricted(r);
  if(AR!==r||!$('restricted').checked)return;
  drawRestricted(list);$('destWarning').textContent=destinationWarning(navGoal,list)||'Other locations are markers only. Coverage varies.'
 }catch(e){if(AR===r&&$('restricted').checked)$('destWarning').textContent='Other location data unavailable.'}
}
$('restricted').onchange=places;
function durationText(seconds){
 const m=Math.ceil(seconds/60);
 return m>=60?Math.floor(m/60)+' h '+m%60+' min':m+' min'
}
const alternateLines=L.layerGroup().addTo(map);
let choices=null;
const previewStyle=document.createElement('style');
previewStyle.textContent=`
#tripEnds, #driveTools, #placeInfo{display:none}
body.preview:not(.navMode){--pv:#fff;--pt:#1f262c;--pa:#007987;--pc:#eef4f5;--pm:#55646e}
[data-theme=dark] body.preview:not(.navMode),body.preview[data-theme=dark]:not(.navMode){--pv:#182535;--pt:#f2f7ff;--pa:#71d6d7;--pc:#27394d;--pm:#bdcbd9}
body.preview:not(.navMode) .top{display:none!important}
body.preview:not(.navMode) #tripEnds{position:absolute;display:grid;grid-template-columns:34px minmax(0,1fr) 42px;align-items:center;top:calc(var(--top) + 9px);left:12px;right:12px;margin:auto;max-width:550px;z-index:798;border-radius:19px;padding:3px 6px;background:var(--pv);color:var(--pt);box-shadow:0 4px 13px #0003}
#tripEnds button,#driveTools button,#placeInfo button{background:transparent;color:inherit;border:0;height:44px;padding:0;display:grid;place-items:center;font:600 16px system-ui}
#tripEnds .endpoint{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:left;font:500 16px system-ui}
#tripEnds #pvOrigin{color:var(--pa);border-bottom:1px solid #8397a735}
#tripEnds i{justify-self:center;width:10px;height:10px;background:#2378ff;border-radius:50%;box-shadow:0 0 0 4px #2987ff22;position:relative}
#tripEnds i:after{content:'';position:absolute;left:4px;top:19px;height:14px;border-left:2px dotted #8595a4}
#tripEnds svg,#driveTools svg{width:21px;height:21px}
#tripEnds .destinationPin{justify-self:center;color:#e03f37}
body.preview:not(.navMode) #zpLayers{top:calc(var(--top) + 117px)!important}
body.preview:not(.navMode) #zpLayers>button{border-radius:50%}
body.preview:not(.navMode) .fab{bottom:calc(var(--bottom) + var(--sheetHeight,200px) + 48px)}
body.preview:not(.navMode) #sum{padding:8px 16px 15px!important;border-radius:26px 26px 16px 16px!important;border:0;left:4px!important;right:4px!important;max-height:47dvh;background:var(--pv)!important;color:var(--pt)!important}
#sum:before{content:'';display:block;height:4px;width:42px;margin:0 auto 4px;background:#91a0ac77;border-radius:4px}
body.preview #driveTools{display:flex;align-items:center;gap:5px;margin-bottom:4px}
#driveTools strong{font:650 23px system-ui;flex:1}
#driveTools button{border-radius:50%;width:42px;height:42px;background:var(--pc)}
#sum #routeHint{color:var(--pm);font-size:12px}
#sum #routes button{border-radius:15px;gap:2px;padding:7px}
#sum #routes .road{font-size:11px}
#sum #routes button[aria-pressed=true]{border-color:var(--pa)}
#sum #routes .routeNumber{width:17px;height:17px;font-size:11px}
#sum .srow{display:flex;align-items:center;gap:10px;margin-top:9px;padding-top:10px;border-top:1px solid #859bad40}
#sum .srow>div{flex:1}
#sum #sumMain{display:block;font:650 17px system-ui;color:var(--pa)}
#sum #sumSub,#sum #destWarning{font-size:12px;line-height:1.3;margin-top:3px}
#sum #arrivalLine{font:500 14px/1.4 system-ui;color:var(--pt)}
#sum #navBtn{background:#007b87;color:white;height:54px;min-height:54px;width:clamp(110px,32vw,155px);font-size:18px}
#sum #navBtn:before{content:'➤';display:inline-block;transform:rotate(-90deg);margin-right:6px;font-size:15px}
body.placeView.preview #placeInfo{display:block;padding:4px 0 8px}
#placeInfo h2{font:600 22px/1.18 system-ui;margin:0 0 5px;overflow-wrap:anywhere}
#placeInfo p{color:var(--pm);font-size:15px;margin:3px 0 12px}
#placeInfo button{border-radius:24px;padding:0 20px;background:var(--pc);color:var(--pa)}
body.placeView #routes,body.placeView #routeHint{display:none}
@media(max-height:560px){body.preview:not(.navMode) #tripEnds{right:51%;left:7px;grid-template-columns:26px minmax(0,1fr) 38px}body.preview:not(.navMode) #sum{left:51%!important;right:6px!important;max-height:calc(100dvh - var(--top) - var(--bottom) - 52px);padding:6px 9px!important}body.preview:not(.navMode) #zpLayers{right:52%}#sum #navBtn{width:96px;min-width:0}#sum .srow{position:static}}
`;
document.head.append(previewStyle);
const tripEnds=document.createElement('div'),driveTools=document.createElement('div'),placeInfo=document.createElement('section'),arrivalLine=document.createElement('div');
tripEnds.id='tripEnds';driveTools.id='driveTools';placeInfo.id='placeInfo';arrivalLine.id='arrivalLine';
const routeIcon=d=>'<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="'+d+'"/></svg>';
tripEnds.innerHTML='<i></i><button id="pvOrigin" class="endpoint" aria-label="Show departure"></button><button id="pvMore" aria-label="Route options">•••</button><span class="destinationPin">'+routeIcon('M12 22S5 14 5 9a7 7 0 1 1 14 0c0 5-7 13-7 13ZM12 7a2 2 0 1 0 .01 0')+'</span><button class="endpoint" id="pvDest"></button><button id="pvEdit" aria-label="Change destination">'+routeIcon('M4 20l4-1L20 7l-4-4L4 15zM13 6l4 4')+'</button>';
driveTools.innerHTML='<strong>Drive</strong><button id="pvOptions" aria-label="Map and route options">'+routeIcon('M5 4v5m0 4v7M3 9h4M12 4v10m0 4v2m-2-6h4M19 4v3m0 4v9m-2-9h4')+'</button><button id="pvShare" aria-label="Share destination">'+routeIcon('M12 14V2m-4 4 4-4 4 4M7 10H4v11h16V10h-3')+'</button><button id="pvClose" aria-label="Close preview">'+routeIcon('M5 5l14 14M5 19L19 5')+'</button>';
placeInfo.innerHTML='<h2></h2><p></p><button>Directions</button>';
document.body.append(tripEnds);$('sum').prepend(driveTools,placeInfo);$('sumMain').after(arrivalLine);
new ResizeObserver(()=>{if($('sum').offsetHeight)document.documentElement.style.setProperty('--sheetHeight',$('sum').offsetHeight+'px')}).observe($('sum'));
function updateDrive(r){
 const label=$('d').value.trim(),parts=label.split(' · ');
 $('pvOrigin').textContent=$('o').value==='Current location'?'Your location':$('o').value;
 $('pvDest').textContent=parts[0];
 placeInfo.firstElementChild.textContent=parts[0];
 placeInfo.querySelector('p').textContent=parts.slice(1).join(' · ')||[DEST?.label,DEST?.address].find(v=>v&&v!==label)||'';
 arrivalLine.textContent=(r.preview?'City preview':r.partial?'Alternate stop':'Arrive')+' · '+new Date(Date.now()+r.duration*1000).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})
}
function previewPadding(){
 const height=$('map').clientHeight;
 if(innerHeight<=560)return {left:40,right:Math.round(innerWidth*.52),top:Math.min(height*.45,tripEnds.getBoundingClientRect().bottom+32),bottom:32};
 return {left:52,right:64,top:tripEnds.getBoundingClientRect().bottom+34,bottom:Math.max(60,Math.min(height*.52,height-$('sum').getBoundingClientRect().top+30))}
}
function focusPreview(point){
 if(!AR||tracking)return;
 if(choices){choices.manualCamera=true;choices.picked=true}
 map.setView([point.lat,point.lon],16)
}
$('pvDest').onclick=()=>{
 if(!DEST||tracking)return;
 document.body.classList.add('placeView');driveTools.firstElementChild.textContent='Destination';focusPreview(DEST)
};
placeInfo.querySelector('button').onclick=()=>{
 document.body.classList.remove('placeView');driveTools.firstElementChild.textContent='Drive';
 if(choices){choices.manualCamera=false;renderChoices()}
 else if(AR)map.fitBounds(AR.geometry.coordinates.map(([x,y])=>[y,x]),{padding:previewPadding()})
};
$('pvOrigin').onclick=()=>{if(AR){const overview=choices?.manualCamera;placeInfo.querySelector('button').click();if(!overview)focusPreview(pos(AR.geometry.coordinates[0]))}};
$('pvEdit').onclick=()=>{invalidate();$('d').focus();$('d').select()};
$('pvMore').onclick=$('pvOptions').onclick=()=>{const layers=document.querySelector('#zpLayers>button');if(layers)layers.click();else $('settings').click()};
$('pvClose').onclick=()=>$('clear').click();
$('pvShare').onclick=async()=>{
 if(!DEST||tracking)return;
 const text=$('d').value.trim(),url='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(DEST.lat+','+DEST.lon);
 try{
  if(navigator.share)await navigator.share({text,url});
  else{await navigator.clipboard.writeText(text+' '+url);$('routeHint').textContent='Destination copied'}
 }catch(e){if(e.name!=='AbortError')window.prompt('Copy destination',text+' '+url)}
};
function resetChoices(){
 choices?.controller.abort();choices=null;
 alternateLines.clearLayers();$('routes').replaceChildren();$('routeHint').textContent='';
 document.body.classList.remove('hasChoices')
}
function roadNames(r){
 const roads=new Map();
 for(const leg of r.legs||[])for(const s of leg.steps||[]){
  const name=(s.name||s.ref||'').trim();
  if(name)roads.set(name,(roads.get(name)||0)+(s.distance||0))
 }
 return [...roads].sort((a,b)=>b[1]-a[1]).map(x=>x[0])
}
function previewBadges(list){
 // Sample by distance so dense turns don't dominate badge placement.
 const paths=list.map(r=>{
  const c=r.geometry.coordinates,pts=[c[0]];
  let left=r.distance/80;
  for(let i=1;i<c.length&&pts.length<100;i++){
   const a=c[i-1],b=c[i],len=dist(a,b);
   while(left<len&&pts.length<100){
    pts.push([a[0]+(b[0]-a[0])*left/len,a[1]+(b[1]-a[1])*left/len]);
    left+=r.distance/80
   }
   left-=len
  }
  pts.push(c.at(-1));return pts
 });
 const used=[];
 paths.forEach((path,i)=>{
  let best=-Infinity,point=path[Math.floor(path.length/2)];
  for(let j=1;j<path.length-1;j++){
   const p=path[j],f=j/(path.length-1);
   if(f<.09||f>.91)continue;
   let gap=Infinity;
   paths.forEach((other,k)=>{
    if(i!==k)for(let t=1;t<other.length;t++)gap=Math.min(gap,segment(p,other[t-1],other[t]))
   });
   const separation=Math.min(...used.map(q=>dist(p,q)),dist(p,path[0]),dist(p,path.at(-1)));
   const score=Math.min(gap,separation)+.25*separation-list[i].distance*.015*Math.abs(f-.5);
   if(score>best){best=score;point=p}
  }
  used.push(point)
 });
 return used
}
function renderChoices(){
 const group=choices;
 if(!group||tracking)return;
 const list=group.items,box=$('routes');
 box.replaceChildren();alternateLines.clearLayers();
 document.body.classList.toggle('hasChoices',list.length>1);
 $('routeHint').textContent=group.busy?'Checking other routes…':list.length===1?'Only one route verified':list.length+' routes · select to preview';
 if(list.length===1){
  const r=list[0],q=previewBadges(list)[0];
  if(L.routeBadge)L.routeBadge([q[1],q[0]],1,'#2139b6',()=>$('pvDest').click(),Math.ceil(r.duration/60),true).addTo(alternateLines);
  if(!group.manualCamera&&window.__SZ_MAP_MODE==='google')map.fitBounds(r.geometry.coordinates.map(([x,y])=>[y,x]),{padding:previewPadding()});
  return
 }
 const roads=list.map(roadNames),badges=previewBadges(list),otherColors=['#7838bb','#b74a00'];
 const bounds=[];
 list.forEach((r,i)=>{
  const button=document.createElement('button'),title=document.createElement('b'),time=document.createElement('strong'),miles=document.createElement('span'),road=document.createElement('span');
  button.type='button';button.setAttribute('aria-pressed',String(r===AR));
  const color=r===AR?'#1066ff':otherColors.shift();
  button.style.setProperty('--route',color);
  const badge=document.createElement('span');badge.className='routeNumber';badge.textContent=String(i+1);
  title.append(badge,i?'Route':'Fastest');
  button.setAttribute('aria-label','Route '+(i+1)+(i?'':', fastest')+', '+durationText(r.duration)+', '+(r.distance/1609.344).toFixed(1)+' miles');
  time.textContent=durationText(r.duration);
  miles.textContent=(r.distance/1609.344).toFixed(1)+' mi';
  const via=roads[i].slice(0,4).find(n=>!roads.some((names,k)=>i!==k&&names.includes(n)))||roads[i][0];
  road.textContent=via?'Via '+via:'';road.className='road';
  button.append(title,time,miles,road);
  button.onclick=()=>{
   if(group!==choices||tracking||$('navBtn').disabled)return;group.picked=true;if(AR===r)return;
   group.manualCamera=false;
   show(r,group.a);renderChoices()
  };
  box.append(button);
  const points=r.geometry.coordinates.map(([x,y])=>[y,x]);
  for(const point of points)bounds.push(point);
  if(r!==AR){
   L.polyline(points,{color:'#fff',weight:10,opacity:.9}).addTo(alternateLines);
   L.polyline(points,{color,weight:6,opacity:1}).addTo(alternateLines)
  }
  if(L.routeBadge)L.routeBadge([badges[i][1],badges[i][0]],i+1,color,button.onclick,Math.ceil(r.duration/60),r===AR).addTo(alternateLines)
 });
 if(!group.manualCamera&&window.__SZ_MAP_MODE==='google')map.fitBounds(bounds,{padding:previewPadding()});
 // Keep shared roads blue.
 paintSelected(AR.geometry.coordinates.map(([x,y])=>[y,x]))
}
function different(r,other){
 const c=r.geometry.coordinates,d=other.geometry.coordinates;
 let samples=0,away=0;
 const stride=Math.max(35,r.distance/80);
 let next=stride/2;
 for(let i=1;i<c.length;i++){
  const a=c[i-1],b=c[i],len=dist(a,b);
  for(;next<len;next+=stride){
   const p=[a[0]+(b[0]-a[0])*next/len,a[1]+(b[1]-a[1])*next/len];
   samples++;
   if(!d.some((q,j)=>j&&segment(p,d[j-1],q)<55))away++
  }
  next-=len
 }
 return away>=2&&away>=samples*.045
}
function includeRoute(group,r){
 if(!r||group.items.length>=3)return;
 try{
  const {first,origin,target}=group,c=r.geometry.coordinates;
  if(r.legs?.length!==1||retracesRoad(c)||!r.legs.every(l=>l.steps?.length)||!(r.duration>0)||r.duration>first.duration*1.65||r.distance>first.distance*1.65)return;
  if(dist(origin,c[0])>70||dist(target,c.at(-1))>70||overshootsWestshore(c,origin,target))return;
  if(r.legs.some(l=>l.steps.some(s=>s.maneuver?.modifier==='uturn')))return;
  const hits=check(r);
  if(first.strict&&hits.length||group.items.some(old=>!different(r,old)))return;
  group.items.push({...r,strict:first.strict,partial:first.partial,preview:first.preview,conflicts:hits.length});
  group.items.sort((a,b)=>a.duration-b.duration)
 }catch{ /* A malformed alternative cannot replace a verified route. */ }
}
// Reject substantial out-and-back spurs even when no U-turn was announced.
function retracesRoad(c){
 const key=p=>p[0].toFixed(5)+','+p[1].toFixed(5);
 const edges=new Set();
 let back=0;
 for(let i=1;i<c.length;i++){
  const a=key(c[i-1]),b=key(c[i]);
  if(a===b)continue;
  if(edges.has(b+'>'+a)){
   back+=dist(c[i-1],c[i]);
   if(back>=120)return true
  }else back=0;
  edges.add(a+'>'+b)
 }
 return false
}
async function offerRoutes(first,a,b,pool){
 resetChoices();
 const origin=first.preview?first.geometry.coordinates[0]:xy(a),target=first.partial?first.geometry.coordinates.at(-1):xy(b);
 const group=choices={items:[first],first,a,origin,target,busy:true,controller:new AbortController()};
 for(const r of pool)if(r.geometry!==first.geometry)includeRoute(group,r);
 show(group.items[0],a);renderChoices();
 if(first.partial||pool.length||roadPreferences()){group.busy=false;renderChoices();return}
 const current=()=>choices===group&&!tracking&&!group.controller.signal.aborted;
 const timer=setTimeout(()=>group.controller.abort(),14500);
 try{
  if(first.distance<400||!current())return;
  const points=[origin,target].map(p=>p.map(n=>n.toFixed(6)).join(',')).join(';');
  const url='https://router.project-osrm.org/route/v1/driving/'+points+'?overview=full&geometries=geojson&steps=true&alternatives=true';
  const response=await fetch(url,{signal:group.controller.signal});
  if(!response.ok)return;
  const data=await response.json();
  if(!current())return;
  for(const r of data.routes||[])includeRoute(group,r);
  if(!group.picked&&!$('navBtn').disabled&&group.items[0].duration<AR.duration)show(group.items[0],group.a);
 }catch{ // Keep the verified route if the alternatives service is unavailable.

 }finally{
  clearTimeout(timer);group.busy=false;
  if(group===choices&&!tracking)renderChoices()
 }
}

function show(r,a){
 const conflicts=check(r);
 if(r.strict&&remainingHits(r,tracking?xy(a):null,conflicts).length)throw Error('Route blocked by a mapped zone.');
 r.exitingZone=!!(r.strict&&conflicts.length);
 const end=pos(r.geometry.coordinates.at(-1));
 idleStop();document.body.classList.add('preview');$('clear').hidden=false;gpsLayer.clearLayers();
 drawRoute(r,r.preview?pos(r.geometry.coordinates[0]):a,end);AR=r;navGoal=end;syncRoadSigns();
 $('sumMain').textContent=durationText(r.duration)+' · '+(r.distance/1609.344).toFixed(1)+' mi';
 $('sumSub').textContent=r.strict&&conflicts.length?'Exiting the current mapped zone.':r.strict?(r.partial?alternateDescription(r,end,DEST):'No mapped circles crossed. Property lines unknown.'):conflicts.length+' mapped school zones on route';
 const preferred=[$('avoidFreeways').checked?'freeways':'',$('avoidTolls').checked?'tolls':''].filter(Boolean);
 if(preferred.length)$('sumSub').textContent+=' · Prefer to avoid '+preferred.join(' & ');
 $('sumSub').className='small '+(!r.strict||r.partial?'err':'');
 if(r.preview)$('sumSub').textContent='City preview · starts '+Math.round(dist(xy(a),r.geometry.coordinates[0])*3.28084)+' ft from city center. '+$('sumSub').textContent;
 $('navBtn').textContent=r.preview?'Use GPS':r.partial?'Start to pin':'Start';
 $('sum').style.display=tracking?'none':'block';$('prog').style.display='none';
 if(!tracking)updateDrive(r);
 status(r.preview?'City preview. Use GPS to calculate from your actual position.':r.strict?'School points only · property boundaries unknown. No legal clearance.':'Standard route','warn');places()
}
async function build(){
 if(!$('d').value.trim()){$('d').focus();return}
 $('d').blur();panel(false);
 hideList('o');hideList('d');invalidate();if(!$('d').value.trim())return status('Enter a destination.','err');
 const id=version,alive=()=>id===version;
 const strict=$('avoid').checked;
 idleStop();gpsSeq++;$('loc').disabled=false;$('go').disabled=true;
 try{
  progress(8,'Finding locations');
  const [a,b,list]=await Promise.all([resolveField('o'),resolveField('d'),loadSchools()]);
  if(!alive())return;
  schools=list;activeOrigin=a;DEST=b;
  if(!$('o').value.trim())$('o').value='Current location';
  if(strict&&a.fix&&near(xy(a))){
   waitingStart=true;$('prog').style.display='none';markMe(a);idleStart();
   return status((zoneAt(xy(a))||'Near mapped zone')+'. Route will retry when you leave.','err')
  }
  progress(25,'Comparing road routes');
  const pool=[],r=await plan(a,b,strict,alive,pool);if(alive())offerRoutes(r,a,b,pool).catch(()=>resetChoices())
 }catch(e){
  if(alive()){
   invalidate();status(warning(e),'err');if(e.code===1)pilotScreen('denied');
   if(activeOrigin&&DEST&&covered(xy(activeOrigin))&&covered(xy(DEST))){
    const c=[xy(activeOrigin),xy(DEST)];drawFloridaSchools({geometry:{coordinates:c}});map.fitBounds(c.map(([x,y])=>[y,x]),{padding:[45,45]})
   }
  }
 }finally{if(alive())$('go').disabled=false}
}
$('go').onclick=submitDestination;
const nativeMenu=window.webkit?.messageHandlers?.mapMenu;
const pilotScreen=name=>{if(window.zonePilotScreens&&nativeMenu&&!tracking)nativeMenu.postMessage(name)};
if(window.zonePilotScreens){
 $('about').textContent='Settings';
 window.zpPlaceSearch=async(q,signal)=>{
  const [general,shops]=await Promise.allSettled([suggestions(q,signal),/^\d+\s/.test(q)?[]:businesses(q,signal)]);
  const rows=[...officeMatches(q),...(shops.value||[]),...(general.value||[]).map(v=>({street:v.text.replace(/, USA$/,''),query:v.text,key:v.magicKey}))];
  return Array.from(new Map(rows.map(r=>[r.street,r])).values()).slice(0,8)
 };
 window.zpPlaceResolve=row=>row.query?locate(row.query,row.key):Promise.resolve(row);
 window.pilotPreview=(origin,destination,place)=>{
  if(tracking||!origin.trim()||!destination.trim())return;
  selected.o=selected.d=activeOrigin=null;
  if(Number.isFinite(place?.lat)&&Number.isFinite(place?.lon)&&covered([place.lon,place.lat])){
   destination=place.name+' · '+place.address;
   selected.d={lat:place.lat,lon:place.lon,label:destination}
  }
  $('o').value=origin.trim();$('d').value=destination.trim();build()
 };
 window.pilotFlorida=()=>{if(!tracking){idleStop();followCenter=false;map.setView([27.97,-82.46],10)}};
}
if(window.zonePilotAlerts===true&&nativeMenu){
 const button=document.createElement('button');
 button.id='googleTrafficAlerts';
 button.type='button';
 button.textContent='Google traffic alerts';
 button.style.cssText='display:block;width:100%;min-height:44px;margin-top:6px;background:transparent;color:inherit;font:600 15px system-ui;border:1px solid #8396a990;border-radius:18px';
 const note=document.createElement('div');
 note.className='small';
 note.setAttribute('role','status');
 $('sum').append(button,note);
 button.onclick=()=>{
  if(!AR||!DEST||tracking||$('navBtn').disabled)return;
  if(AR.strict||$('avoid').checked){
   note.textContent='Google navigation cannot avoid school zones. Keep Start for ZonePilot, or turn off Avoid schools in Route options and recalculate.';
   return
  }
  if(AR.partial||AR.preview){
   note.textContent='Select a specific destination and calculate from your GPS location first.';
   return
  }
  note.textContent='';
  nativeMenu.postMessage({command:'trafficAlerts',strict:false,lat:Number(DEST.lat),lon:Number(DEST.lon),title:$('d').value.trim()||'Destination',highways:$('avoidFreeways').checked,tolls:$('avoidTolls').checked})
 };
 new MutationObserver(()=>{note.textContent=''}).observe($('sumMain'),{childList:true});
}
function panel(open){
 $('panel').hidden=!open;$('settings').setAttribute('aria-expanded',String(open));
 if(open){hideList('d');$('d').blur()}
}
$('settings').onclick=()=>panel($('panel').hidden);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#settings,#panel'))panel(false)});
$('refresh').onclick=()=>nativeMenu?nativeMenu.postMessage('reload'):location.reload();
$('about').hidden=!nativeMenu;
$('about').onclick=()=>{panel(false);nativeMenu?.postMessage('about')};
$('clear').onclick=()=>{hideList('d');$('d').value='';selected.d=null;invalidate();$('loc').click()};
$('st').onclick=()=>{if(nativeMenu&&$('st').textContent.includes('Allow location'))nativeMenu.postMessage('about');status('')};
let gpsSeq=0,idleWatch=null,followCenter=true;
function idleStop(){
 if(idleWatch!==null)navigator.geolocation.clearWatch(idleWatch);
 idleWatch=null
}
let manualView=false;
function exploreMap(){
 followCenter=false;
 if(choices)choices.manualCamera=true;
 if(window.__navFollowing){
  manualView=true;document.body.classList.add('manualNav')
 }
}
map.on('dragstart',exploreMap);
// Leave simultaneous pinch and rotation to the map renderer.
function beginTwist(e){
 if(e.touches.length>=2)exploreMap()
}
$('map').addEventListener('touchstart',beginTwist,{capture:true,passive:true});
if(window.__SZ_MAP_MODE&&window.__SZ_MAP_MODE!=='google'){
 map.on('rotatestart',e=>{if(e?.originalEvent)exploreMap()})
}
let idleCourse=0,idleAnchor;
function markMe(a){
 gpsLayer.clearLayers();
 const f=recentFix?.coords,point=xy(a);
 if(Number.isFinite(f?.heading)&&f.heading>=0&&f.heading<360&&f.speed>=1)idleCourse=f.heading;
 else if(idleAnchor&&dist(idleAnchor,point)>6)idleCourse=Math.atan2((point[0]-idleAnchor[0])*Math.cos(point[1]*Math.PI/180),point[1]-idleAnchor[1])*180/Math.PI;
 else if(!idleAnchor&&Number.isFinite(window.zpCompass))idleCourse=window.zpCompass;
 if(!idleAnchor||dist(idleAnchor,point)>6)idleAnchor=point;
 if(L.courseMarker)L.courseMarker([a.lat,a.lon],idleCourse).addTo(gpsLayer);
 else L.marker([a.lat,a.lon],{icon:L.divIcon({className:'navArrow',iconSize:[44,44],html:'<div style="transform:rotate('+idleCourse+'deg)"><svg viewBox="0 0 56 56"><path d="M28 4L50 49L28 40L6 49Z" fill="#087bff" stroke="#fff" stroke-width="4"/></svg></div>'})}).addTo(gpsLayer)
}
function idleStart(){
 if(idleWatch!==null||tracking||AR||document.hidden||!navigator.geolocation||(window.zonePilotScreens&&$('o').value&&$('o').value!=='Current location'))return;
 idleWatch=navigator.geolocation.watchPosition(p=>{
  if(idleWatch===null||tracking||AR||document.hidden||$('go').disabled)return;
  recentFix=p;const a={lat:p.coords.latitude,lon:p.coords.longitude,label:'Current location'};
  if(waitingStart&&p.coords.accuracy<=60&&!near(xy(a),310+p.coords.accuracy)){
   waitingStart=false;activeOrigin=a;build();return
  }
  if(activeOrigin&&dist(xy(activeOrigin),xy(a))<3){markMe(a);return}
  activeOrigin=selected.o=a;markMe(a);
  if(followCenter)map.setView([a.lat,a.lon],map.getZoom())
 },()=>{}, {enableHighAccuracy:true,maximumAge:5000,timeout:20000})
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)idleStop();else if(!AR&&!tracking)idleStart()});

async function centerMe(auto=false){
 const seq=++gpsSeq;idleStop();
 $('loc').disabled=true;
 try{
  const a=await gpsOnce();if(seq!==gpsSeq||tracking)return;
  activeOrigin=a;selected.o=a;
  if(auto&&(AR||$('go').disabled||!followCenter))return;
  if(window.zonePilotScreens&&!covered(xy(a))){pilotScreen('outside');return}
  if(window.zonePilotScreens){$('o').value='Current location'}
  followCenter=true;markMe(a);idleStart();
  map.setView([a.lat,a.lon],16);
  if(!auto)status('')
 }catch(e){if(seq===gpsSeq&&!tracking&&!AR&&!$('go').disabled){if(window.zonePilotScreens&&e.code===1)pilotScreen('denied');else status(e.code===1?'Allow location access to center the map.':warning(e),'err')}}
 finally{if(seq===gpsSeq)$('loc').disabled=false}
}
$('loc').onclick=()=>{
 manualView=false;document.body.classList.remove('manualNav');followCenter=true;
 const p=window.__lastNavPos;
 if(window.__navFollowing){if(p)window.__updateNavCamera(p.lat,p.lon,p.chosen,p.speed);return}
 window.__szMap?.easeTo?.({bearing:0});
 centerMe()
};
const voiceBridge=window.webkit?.messageHandlers?.voiceNav;
const voiceToggle=$('zpSpeak');
let voiceOn=false,lastCue=null,spokenIndex=-1,spokenStage=-1;
try{voiceOn=localStorage.getItem('zp.spoken')==='on'}catch{}
function quietVoice(){
 if(lastCue||spokenIndex>=0){voiceBridge?.postMessage({op:'pause'});if(!voiceBridge)window.speechSynthesis?.cancel()}
 lastCue=null
}
function syncVoice(){
 quietVoice();spokenIndex=spokenStage=-1;
 voiceToggle.setAttribute('aria-pressed',String(voiceOn));
 voiceToggle.setAttribute('aria-label',voiceOn?'Mute directions':'Enable voice directions');
 voiceBridge?.postMessage({op:'enable',on:voiceOn&&tracking})
}
function sayTurn(cue){
 lastCue=cue;
 if(!voiceOn||!tracking||document.hidden||!cue||cue.index<spokenIndex)return;
 const {index,action,feet,speed}=cue;
 const stage=feet<=Math.max(95,Math.min(340,speed*13))?3:feet<=550?2:feet<=1500?1:0;
 if(index===spokenIndex&&stage<=spokenStage)return;
 if(!voiceBridge&&window.speechSynthesis?.speaking&&index===spokenIndex&&stage<3)return;
 spokenIndex=index;spokenStage=stage;
 if(voiceBridge){voiceBridge.postMessage({op:'cue',...cue});return}
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;
 const distance=feet>=1056?(feet/5280).toFixed(1)+' miles':Math.round(feet/50)*50+' feet';
 const u=new SpeechSynthesisUtterance((stage===3?'':'In '+distance+', ')+action);
 u.lang='en-US';u.rate=1;
 speechSynthesis.cancel();speechSynthesis.speak(u)
}
voiceToggle.onclick=()=>{
 const cue=lastCue;voiceOn=!voiceOn;
 try{localStorage.setItem('zp.spoken',voiceOn?'on':'off')}catch{}
 syncVoice();if(cue)sayTurn(cue)
};
syncVoice();

let guideRoute,guideData,lastMatch=-1;
function navGuide(r){
 const steps=routeSteps(r),points=[],commands=[];
 let walked=0,time=0;
 for(let i=0;i<steps.length;i++){
  const step=steps[i],c=step.geometry?.coordinates||[];
  if(c.length<2||!(step.distance>0))continue;
  const next=steps.slice(i+1).find(v=>v.maneuver?.type!=='depart');
  const m=next?.maneuver||{},turn=m.modifier||'straight';
  let action=m.type==='arrive'||!next?(r.partial?'Approach endpoint':'Arrive at destination'):m.type==='roundabout'?'Enter roundabout':m.type==='exit roundabout'?'Exit roundabout':m.type==='merge'?'Merge '+turn:m.type==='fork'?'Keep '+turn:turn==='straight'?'Continue':turn==='uturn'?'Make a U-turn':'Turn '+turn;
  if(next?.name&&m.type!=='arrive')action+=' onto '+next.name;
  let lengths=[0];for(let j=1;j<c.length;j++)lengths.push(lengths[j-1]+dist(c[j-1],c[j]));
  if(!lengths.at(-1))continue;
  const duration=step.duration||step.distance*r.duration/r.distance;
  const through=step.maneuver?.type==='depart'&&commands.length>0;
  const cmd=through?commands.length-1:commands.length;
  if(through)commands[cmd].end=walked+step.distance;
  else commands.push({action,turn:m.type==='arrive'?'arrive':turn,end:walked+step.distance});
  for(let j=1;j<c.length;j++){
   if(lengths[j]===lengths[j-1])continue;
   let f=lengths[j-1]/lengths.at(-1),g=lengths[j]/lengths.at(-1);
   points.push([...c[j-1].slice(0,2),...c[j].slice(0,2),walked+f*step.distance,walked+g*step.distance,time+f*duration,time+g*duration,cmd])
  }
  walked+=step.distance;time+=duration
 }
 if(walked>0&&time>0&&r.distance>0&&r.duration>0){
  const dm=r.distance/walked,dt=r.duration/time;
  for(const p of points){p[4]*=dm;p[5]*=dm;p[6]*=dt;p[7]*=dt}
  for(const cmd of commands)cmd.end*=dm;
  walked=r.distance;time=r.duration
 }
 return {points,commands,meters:walked,seconds:time,partial:!!r.partial,startRoad:steps[0]?.name||''}
}
function liveGuide(r){
 if(guideRoute===r)return guideData;
 syncVoice();guideRoute=r;lastMatch=-1;guideData=navGuide(r);
 window.webkit?.messageHandlers?.routeLive?.postMessage(JSON.stringify(guideData));
 return guideData
}
function routeReportMatch(c,r,index,point){
 const p=[r.lon,r.lat];
 let distance=0,best=Infinity,at=0;
 for(let i=Math.max(1,index);i<c.length;i++){
  const a=i===index&&point?point:c[i-1],b=c[i];
  if(Math.min(a[1],b[1])-.001<p[1]&&Math.max(a[1],b[1])+.001>p[1]){
   const q=[],gap=segment(p,a,b,q);
   if(gap<best){best=gap;at=distance+dist(a,q)}
  }
  distance+=dist(a,b)
 }
 return best<=65&&!(point&&at===0&&best>40)?at:null
}
function installReports(){
 const types={
  police:['Police','#a0b7ff','M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M9 11l2 2 4-5'],
  crash:['Crash','#ff9998','M2 17V9h6l4 5h6v3H9m-5 0H2 M9 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0 M12 8l1-5 3 4 5-3-2 6 3 2'],
  slow:['Slowdown','#ff9998','M3 19v-5l2-5h10l2 5v5M3 14h14M6 17h.1m7 0h.1M8 6h10l2 5M11 3h9l2 4'],
  work:['Construction','#ffdb92','M8 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4M4 21l3-8 4 2 1 6M7 13l3-6 4 5M3 7l17 13M15 20h7l-1-4z'],
  closed:['Lane closure','#ffdb92','M2 7h20v9H2zM5 16v5m14-5v5M3 14l6-7m0 9 8-9m-1 9 6-7'],
  object:['Object on road','#ffdb92','M6 3L1 21M18 3l5 18M12 7l-5 10h10zM12 20v1'],
  vehicle:['Stopped car','#ffdb92','M4 18V12l2-6h12l2 6v6zM4 12h16M7 15h1m8 0h1M6 18v2m12-2v2'],
  flood:['Flooding','#95dbff','M3 10q3-4 6 0t6 0 6 0M3 15q3-4 6 0t6 0 6 0M3 20q3-4 6 0t6 0 6 0M12 2v3']
 };
 const icon=kind=>'<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="'+types[kind][1]+'" stroke="#152333" stroke-width="2"/><path transform="translate(8 8)" d="'+types[kind][2]+'" stroke="#172132" stroke-linejoin="round" stroke-linecap="round" stroke-width="2" fill="none"/></svg>';
 const style=document.createElement('style');
 style.textContent=`
 #zpReport,#incidentNote{display:none}
 body.navMode #zpReport{position:fixed;z-index:809;right:4vw;bottom:calc(var(--bottom) + 148px);display:flex;align-items:center;justify-content:center;gap:6px;border:0;border-radius:32px;padding:0;width:56px;height:56px;border-radius:50%;background:#15181dfa;box-shadow:0 3px 10px #0003;color:white;font:600 16px system-ui}
 #zpReport svg{width:28px;height:28px;color:#ffc266}
 body.manualNav #zpReport{right:88px}
 #incidentSheet{box-sizing:border-box;position:fixed;inset:auto 0 0;margin:0 auto;width:min(100%,520px);max-height:85dvh;overflow:auto;border:0;border-radius:28px 28px 0 0;padding:20px 19px max(22px,env(safe-area-inset-bottom));background:#141516;color:white;font:16px system-ui}
 #incidentSheet::backdrop{background:#0008}
 #incidentSheet h2{font:500 23px system-ui;margin:0 0 4px}
 #incidentSheet p{color:#c1c7ce;font-size:14px;margin:0 0 16px}
 #incidentSheet button{background:#202628;color:white;border:0;border-radius:22px;font:550 16px system-ui;min-height:48px;display:flex;align-items:center;justify-content:center;gap:6px}
 #incidentSheet .dismiss{float:right;width:48px;background:#323538;font-size:28px;border-radius:50%}
 #incidentSheet section{display:grid;grid-template-columns:1fr 1fr;gap:12px;clear:both}
 #incidentSheet [hidden]{display:none!important}
 #incidentSheet section button{flex-direction:column;min-height:clamp(85px,12.8dvh,120px)}
 #incidentSheet section svg{width:50px;height:50px}
 #incidentSheet #reportConfirm{width:100%;background:#087d80}
 #incidentNote:not(:empty){position:fixed;display:block;bottom:calc(var(--bottom) + 149px);left:12px;max-width:48vw;border-radius:15px;background:#142437f5;color:white;padding:10px 13px;z-index:807;font:600 14px system-ui;pointer-events:none}
 body.preview:not(.navMode) #incidentNote{display:none}
 @media(max-height:700px){body.navMode #zpReport{right:auto;left:12px;bottom:calc(var(--bottom) + 132px);width:48px;min-height:48px;padding:0;font-size:0;gap:0}#incidentNote:not(:empty){left:68px;bottom:calc(var(--bottom) + 135px)}}
 @media(orientation:landscape){#incidentSheet section{grid-template-columns:repeat(4,1fr)}#incidentSheet section button{font-size:13px}body.navMode #zpReport{bottom:calc(var(--bottom) + 108px)}}
 `;
 document.head.append(style);
 const trigger=document.createElement('button'),sheet=document.createElement('dialog'),note=document.createElement('div');
 trigger.id='zpReport';trigger.setAttribute('aria-label','Report a road incident');
 trigger.innerHTML=routeIcon('M12 3L2 21h20zM12 9v5m0 3v.1');
 note.id='incidentNote';note.setAttribute('role','status');
 sheet.id='incidentSheet';sheet.setAttribute('aria-label','Add a report');
 sheet.innerHTML='<button class="dismiss" aria-label="Close">×</button><h2>Add a report</h2><p>Only tap if it’s safe to do so.</p><section></section><button id="reportConfirm" hidden>Share report</button>';
 document.body.append(trigger,sheet,note);
 const grid=sheet.querySelector('section'),confirm=sheet.lastElementChild,caption=sheet.querySelector('p');
 const layer=L.layerGroup().addTo(map);
 let route,entries=[],refreshAt=0,loading=false,signature='',paintAt=0,pending,messageUntil=0,sending=false;
 function message(text){note.textContent=text;messageUntil=Date.now()+5000}
 function paint(force=false){
  const now=Date.now();
  if(route!==AR){route=AR;signature='';layer.clearLayers();note.textContent='';messageUntil=paintAt=0;sheet.close()}
  if(!tracking&&sheet.open)sheet.close();
  if(!route||document.hidden||(!force&&now<paintAt))return;
  paintAt=now+4000;
  const state=tracking&&window.zpRoadState?.route===AR?window.zpRoadState:null;
  const hits=[];
  for(const r of entries){
   if(!Object.hasOwn(types,r.kind)||r.expires<=now)continue;
   if(state?.point&&dist(state.point,[r.lon,r.lat])>6000)continue;
   const at=routeReportMatch(route.geometry.coordinates,r,state?.index||1,state?.point);
   if(at!==null)hits.push({...r,atMeters:at})
  }
  hits.sort((a,b)=>a.atMeters-b.atMeters);
  const nearby=hits.slice(0,40),first=nearby[0];
  if(now>=messageUntil)note.textContent=tracking&&first&&first.atMeters<1200&&!$('schoolAlert').textContent?'Reported · '+types[first.kind][0]+' · '+Math.max(50,Math.round(first.atMeters*3.28084/50)*50)+' ft':'';
  const key=nearby.map(r=>[r.kind,r.lat,r.lon,r.at].join(':')).join('|');
  if(signature!==key){
   signature=key;layer.clearLayers();
   for(const r of nearby){
    const label=types[r.kind][0]+' · Community report · '+new Date(r.at).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
    const pin=L.reportPin?L.reportPin([r.lat,r.lon],icon(r.kind),label):L.marker([r.lat,r.lon],{icon:L.divIcon({html:icon(r.kind),iconSize:[40,40]})});
    pin.bindPopup(label).addTo(layer)
   }
  }
  if(now>=refreshAt&&!loading){
   loading=true;refreshAt=now+60000;
   fetch('/road-reports',{cache:'no-store',signal:AbortSignal.timeout(10000)}).then(res=>{if(!res.ok)throw Error();return res.json()}).then(rows=>{
    if(!Array.isArray(rows))return;
    const merged=new Map();
    for(const r of [...entries,...rows])if(r.expires>Date.now())merged.set([r.kind,r.lat,r.lon].join(','),r);
    entries=[...merged.values()];paint(true)
   }).catch(()=>{refreshAt=Date.now()+30000}).finally(()=>loading=false)
  }
 }
 sheet.querySelector('.dismiss').onclick=()=>sheet.close();
 trigger.onclick=()=>{
  if(!tracking||sending)return;
  pending=null;grid.hidden=false;confirm.hidden=true;caption.textContent='Only tap if it’s safe to do so.';sheet.showModal()
 };
 for(const [kind,[label]] of Object.entries(types)){
  const button=document.createElement('button');button.innerHTML=icon(kind);button.append(label);grid.append(button);
  button.onclick=()=>{
   const fix=recentFix;
   if(!tracking||!fix||Date.now()-fix.timestamp>15000||fix.coords.accuracy>50||!covered([fix.coords.longitude,fix.coords.latitude])){
    caption.textContent='Waiting for a precise GPS location. Try again.';return
   }
   const round=v=>Math.round(v*2000)/2000;
   pending={kind,lat:round(fix.coords.latitude),lon:round(fix.coords.longitude)};
   grid.hidden=true;confirm.hidden=false;confirm.textContent='Share · '+label;
   caption.textContent='Share this approximate location with ZonePilot users? Your name and route are not included.';
   confirm.focus()
  }
 }
 confirm.onclick=async()=>{
  if(!pending||!tracking||sending)return;
  const data=pending;pending=null;sending=true;sheet.close();
  try{
   const res=await fetch('/road-reports',{method:'POST',headers:{'Content-Type':'application/json','X-ZP-Report':'1'},body:JSON.stringify(data),signal:AbortSignal.timeout(10000)});
   if(!res.ok)throw Error(res.status===429?'Please wait a minute.':'Report not sent.');
   const row=await res.json();
   entries=entries.filter(r=>r.kind!==row.kind||r.lat!==row.lat||r.lon!==row.lon);entries.push(row);
   if(tracking)message('Report shared');paint(true)
  }catch(e){if(tracking)message(e.message==='Please wait a minute.'?e.message:'Could not confirm report.')}
  finally{sending=false}
 };
 window.addEventListener('zp-road-change',()=>paint());
 document.addEventListener('visibilitychange',()=>paint(true));
 setInterval(()=>paint(),4000)
}
installReports();
const driveStyle=document.createElement('style');
driveStyle.textContent=`
#nextTurn{display:none}
body.navMode{--driveBtn:clamp(48px,14.5vw,60px);--drivePanel:#102237f2;--driveGap:clamp(8px,2.8vw,12px)}
body.navMode #turnCard,body.navMode #nav{background:var(--drivePanel)!important;color:white!important;border:1px solid #ffffff25!important;backdrop-filter:blur(18px)}
body.navMode #turnCard{background:linear-gradient(110deg,#003937f7,#112439f2)!important}
body.navMode #turnCard #turnGlyph{font-size:40px;line-height:1}
body.navMode #nav #etaBar span{color:#c1cede!important}
body.navMode #nav #etaBar b{color:white!important}
body.navMode #nav #exit{background:#d9322e!important;color:white!important}
body.navMode #zpLayers>button,body.navMode #zpSpeak,body.navMode .fab #loc{border-radius:50%!important;background:var(--drivePanel)!important;color:white!important}
body.navMode #zpSpeak[aria-pressed=true]{background:#006d63!important}
body.navMode #shareArrival{display:none}
@media(min-height:620px) and (orientation:portrait){
 body.navMode #turnCard,body.navMode #nav{left:2vw!important;right:2vw!important;border-radius:18px!important;box-sizing:border-box}
 body.navMode #turnCard{grid-template-columns:clamp(62px,17vw,80px) minmax(0,1fr);align-content:center;padding:10px 14px 10px 6px;min-height:clamp(76px,10dvh,100px);column-gap:6px;background:#005d60!important;border:0!important}
 body.navMode #turnCard #navTitle{font-size:15px!important}
 body.navMode #turnCard #navText{font-size:clamp(19px,5.5vw,25px)!important;line-height:1.12;overflow-wrap:anywhere}
 body.navMode #turnCard #turnGlyph{font-size:38px}
 body.navMode #turnCard.guiding #turnGlyph{grid-row:1;align-self:end;line-height:1}
 body.navMode #turnCard.guiding #navTitle{grid-column:1;grid-row:2;color:white!important;text-align:center;white-space:nowrap;font-size:clamp(15px,4.3vw,19px)!important}
 body.navMode #turnCard.guiding #navText{grid-row:1/3;align-self:center;font-weight:500;font-size:clamp(22px,6.65vw,30px)!important}
 body.navMode #turnCard.guiding:has(#navTitle:empty) #turnGlyph{grid-row:1/3;align-self:center}
 body.navMode #turnCard:has(+ #nextTurn:not([hidden])){border-bottom-left-radius:0!important}
 body.navMode #nextTurn:not([hidden]){display:flex;align-items:center;gap:10px;position:fixed;left:max(2vw,calc(50vw - 280px));top:calc(var(--top) + var(--turnH,90px) + 8px);padding:0 16px;height:clamp(42px,6dvh,54px);background:#004e51;color:white;border-radius:0 0 18px 18px;font:600 18px system-ui;z-index:1099;box-shadow:0 6px 12px #001b252b}
 #nextTurn b{font-size:28px}
 body.navMode #zpLayers,body.navMode #zpSpeak{right:4vw;top:46dvh!important}
 body.navMode #zpSpeak{top:calc(46dvh + var(--driveBtn) + var(--driveGap))!important}
 body.navMode #zpLayers>button,body.navMode #zpSpeak,body.navMode .fab #loc{width:var(--driveBtn);height:var(--driveBtn)}
 body.navMode #zpLayers>button svg,body.navMode #zpSpeak svg{width:48%;height:48%}
 body.navMode #nav{display:grid!important;grid-template-columns:clamp(46px,14vw,60px) 1fr auto;gap:5px!important;padding:10px 12px!important;min-height:clamp(78px,10dvh,94px)!important;background:#131416fa!important;border:0!important;border-radius:27px!important}
 body.navMode #nav #etaBar{grid-column:2;grid-row:1;display:flex;flex-wrap:wrap;justify-content:center;gap:2px 5px}
 body.navMode #nav #etaBar span{display:flex;align-items:baseline;justify-content:center;gap:4px;font-size:0;color:#c8c9cc!important}
 body.navMode #nav #etaBar span:nth-child(2){order:-2;flex-basis:100%;font-size:clamp(21px,6vw,27px);color:#71db95!important}
 body.navMode #nav #etaBar span:nth-child(3){order:-1;font-size:clamp(13px,3.8vw,17px)}
 body.navMode #nav #etaBar span:nth-child(3)::after{content:'·'}
 body.navMode #nav #etaBar b,body.navMode #nav #etaBar #etaTime{font-size:clamp(13px,3.8vw,17px);font-weight:500;color:inherit!important;letter-spacing:0}
 body.navMode #nav #etaBar #etaMin{font-size:clamp(24px,6.8vw,30px);font-weight:650}
 body.navMode #nav .navBtns{display:contents!important}
 body.navMode #nav #exit{grid-column:3;grid-row:1;min-width:clamp(65px,18vw,86px)!important;height:clamp(46px,6.4dvh,58px)!important;font-size:19px;border-radius:32px}
 body.navMode #nav #shareArrival,body.navMode #nav #retryNav{grid-column:1;grid-row:1;width:100%;min-width:0!important;padding:0!important;height:clamp(46px,6.4dvh,58px)!important;background:#303133;color:#68bdff;border:0;font:600 13px system-ui}
 body.navMode #nav #shareArrival{display:grid;place-items:center;border-radius:50%;font-size:0}
 body.navMode #nav #shareArrival::before{content:'↑';font:600 24px/1 system-ui;border:2px solid;border-top:0;border-radius:4px;width:21px;height:18px;line-height:6px}
 body.navMode #nav:has(#retryNav:not([hidden])) #shareArrival{display:none}
 body.navMode.manualNav .fab{bottom:calc(var(--bottom) + 140px);right:4vw}
}
`;
document.head.append(driveStyle);
const nextTurn=document.createElement('div');
nextTurn.id='nextTurn';nextTurn.hidden=true;
nextTurn.innerHTML='Then <b></b>';
$('turnCard').after(nextTurn);
function turnSymbol(turn){
 return turn==='uturn'||turn==='u-turn'?'↶':turn.includes('left')?'↰':turn.includes('right')?'↱':turn==='arrive'?'⚑':'↑'
}
function turnView(data,v){
 const short=name=>name.replace(/\b(Avenue|Boulevard|Street|Drive|Road|Parkway|Highway|Circle|Lane)\b/g,k=>({Avenue:'Ave',Boulevard:'Blvd',Street:'St',Drive:'Dr',Road:'Rd',Parkway:'Pkwy',Highway:'Hwy',Circle:'Cir',Lane:'Ln'})[k]);
 const i=data.points[v.i][8],cmd=v.cmd,next=data.commands[i+1];
 const start=i===0&&data.meters-v.m<25&&v.next>100&&data.startRoad&&cmd.turn!=='arrive';
 if(start)return {title:'',label:'Start on '+short(data.startRoad),symbol:'↑',then:cmd.turn==='straight'?'':turnSymbol(cmd.turn)};
 const simple=/^Turn (right|left) onto (.+)$/.exec(cmd.action);
 const then=next&&next.end-cmd.end<=180&&next.turn!=='straight'&&next.turn!=='arrive'?turnSymbol(next.turn):'';
 return {label:short(simple?simple[2]:cmd.action),symbol:turnSymbol(cmd.turn),then}
}
function drawManeuver(el,symbol){
 const turn=symbol==='↰'||symbol==='↱';
 if(!turn&&symbol!=='↑'){el.textContent=symbol;return}
 const path=turn?'M7 35V19Q7 11 15 11H33M26 4L33 11L26 18':'M20 25V5M9 16L20 5L31 16M20 31v1M20 37v1';
 el.innerHTML='<svg width="1em" height="1em" viewBox="0 0 40 40" style="display:block;margin:auto" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path transform="'+(symbol==='↰'?'translate(40 0) scale(-1 1)':'translate(0 0)')+'" d="'+path+'"/></svg>'
}
let upcomingView;
const shareArrival=document.createElement('button');
shareArrival.id='shareArrival';shareArrival.textContent='Share ETA';
$('nav').append(shareArrival);
shareArrival.onclick=async()=>{
 const eta=$('etaTime').textContent;
 if(!tracking||eta==='—')return;
 const text='Estimated arrival '+eta+' · '+$('etaMin').textContent+' min remaining';
 try{
  if(navigator.share)await navigator.share({text});
  else{await navigator.clipboard.writeText(text);shareArrival.textContent='ETA copied'}
 }catch(e){if(e.name!=='AbortError')shareArrival.textContent='Unable to share'}
 setTimeout(()=>shareArrival.textContent='Share ETA',2500)
};
function tripNumbers(m,s){
 if(carPosition)Object.assign(carPosition,{meters:m??-1,seconds:s??-1});
 const ok=Number.isFinite(s)&&Number.isFinite(m);
 shareArrival.disabled=!ok;shareArrival.style.visibility=ok?'visible':'hidden';
 $('etaTime').textContent=ok?new Date(Date.now()+s*1000).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):'—';
 $('etaMin').textContent=ok?String(Math.ceil(s/60)):'—';
 $('etaMi').textContent=ok?(m/1609.344).toFixed(m<16093.44?1:0):'—'
}
function progressAt(data,p,prev){
 let best=Infinity,result=null;
 for(let i=0;i<data.points.length;i++){
  const a=data.points[i],q=[],d=segment(p,[a[0],a[1]],[a[2],a[3]],q);
  if(d>best+0.5||Math.abs(d-best)<=0.5&&Math.abs(i-prev)>=Math.abs(result.i-prev))continue;
  const u=a[2]-a[0],v=a[3]-a[1],t=Math.max(0,Math.min(1,Math.abs(u)>Math.abs(v)?(q[0]-a[0])/u:(q[1]-a[1])/v));
  const at=a[4]+t*(a[5]-a[4]),cmd=data.commands[a[8]];
  best=d;result={i,off:d,m:Math.max(0,data.meters-at),s:Math.max(0,data.seconds-a[6]-t*(a[7]-a[6])),next:Math.max(0,cmd.end-at),cmd}
 }
 return result
}
function instruction(r,p){
 const data=liveGuide(r),v=progressAt(data,p,lastMatch);
 if(!v){quietVoice();tripNumbers();return 'Follow the highlighted route'}
 lastMatch=v.i;tripNumbers(v.m,v.s);
 const ft=v.next*3.28084;
 if(v.off<=30&&lastPosition?.coords.accuracy<=40)sayTurn({index:data.points[v.i][8],action:v.cmd.action,feet:ft,speed:Math.max(0,lastPosition.coords.speed||0)});
 else quietVoice();
 upcomingView=turnView(data,v);
 $('turnGlyph').textContent=turnSymbol(v.cmd.turn);
 return (ft>1000?(ft/5280).toFixed(1)+' mi':Math.round(ft/10)*10+' ft')+' · '+v.cmd.action
}
let rerouteToken=0,nextAttempt=0,anchorFix,lastCourse,watchEpoch=0,lastPosition,waitingStart=false;
function zoneAt(x,accuracy=0){
 let closest=null,meters=Infinity;
 for(const s of schools){
  if(Math.abs(s.lat-x[1])>.004||Math.abs(s.lon-x[0])>.005)continue;
  const d=dist(x,xy(s));
  if(d<meters){closest=s;meters=d}
 }
 if(meters>310+Math.min(100,accuracy))return '';
 return (meters<=R?'Inside school zone':'Near school zone')+' · '+closest.name
}
let repairTimer;
function cancelRepair(){
 clearTimeout(repairTimer);
 if(rerouting)rerouteToken++;
 rerouting=false
}
new ResizeObserver(([entry])=>document.documentElement.style.setProperty('--turnH',entry.target.offsetHeight+'px')).observe($('turnCard'));
let sentRoute=null,carPosition=null;
function syncDashboard(){
 const bridge=window.webkit?.messageHandlers?.carRoute;
 if(!bridge||!tracking||!AR||!carPosition)return;
 const payload={...carPosition,text:$('navText').dataset.guidance||$('navText').textContent,turn:$('turnGlyph').textContent||$('turnGlyph').dataset.turn,alert:$('schoolAlert').textContent};
 if(sentRoute!==AR){payload.path=AR.geometry.coordinates;sentRoute=AR}
 bridge.postMessage(payload)
}
window.zpDashboardRefresh=()=>{sentRoute=null;syncDashboard()};
function navState(title,text,retry=false){
 if(retry||['Off route','Outside coverage','GPS paused','Weak GPS'].includes(title)){quietVoice();tripNumbers();$('turnGlyph').textContent='!'}
 const split=title==='Following route'?text.indexOf(' · '):-1;
 const view=split>=0?upcomingView:null;
 upcomingView=null;
 $('turnCard').classList.toggle('guiding',!!view);
 $('navTitle').textContent=view?.title??(split<0?title:text.slice(0,split));
 $('navText').textContent=view?.label??(split<0?text:text.slice(split+3));$('retryNav').hidden=!retry;
 nextTurn.hidden=!view?.then||!!$('schoolAlert').textContent;
 if(!nextTurn.hidden)drawManeuver(nextTurn.firstElementChild,view.then);
 if(view){$('turnGlyph').dataset.turn=$('turnGlyph').textContent;drawManeuver($('turnGlyph'),view.symbol)}
 $('navText').setAttribute('aria-label',text);
 $('navText').dataset.guidance=text;
 syncDashboard()
}
function lostGPS(e,id){
 if(!tracking||version!==id)return;
 cancelRepair();recentFix=null;anchorFix=null;
 navState('GPS paused',e.code===1?'Allow location access in Settings, then retry.':'Waiting for a GPS signal…',true);
 clearTimeout(gpsTimer);
 if(e.code!==1)gpsTimer=setTimeout(()=>{if(tracking&&id===version)startWatch(id)},6000)
}
function startWatch(id){
 const epoch=++watchEpoch;
 clearTimeout(gpsTimer);
 if(watch!==null)navigator.geolocation.clearWatch(watch);
 watch=null;
 const current=()=>id===version&&tracking&&epoch===watchEpoch;
 const fail=e=>{if(current())lostGPS(e,id)};
 try{
  gpsTimer=setTimeout(()=>fail({code:3}),22000);
  watch=navigator.geolocation.watchPosition(p=>{if(current())position(p).catch(fail)},fail,{enableHighAccuracy:true,timeout:15000,maximumAge:1000})
 }catch(e){fail(e)}
}
$('retryNav').onclick=()=>{if(tracking){nextAttempt=0;navState('Navigation','Updating location…');startWatch(version)}};
let resumedAt=0;
window.zonePilotResume=()=>{
 if(!tracking||document.hidden||Date.now()-resumedAt<600)return;
 resumedAt=Date.now();cancelRepair();anchorFix=null;nextAttempt=0;
 navState('Navigation','Updating location…');startWatch(version)
};
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden)window.zonePilotResume();
 else if(tracking){cancelRepair();clearTimeout(gpsTimer);watchEpoch++;if(watch!==null)navigator.geolocation.clearWatch(watch);watch=null}
});
window.addEventListener('online',()=>{if(tracking){nextAttempt=0;startWatch(version)}});
// Only the navigation display is stabilized. Keep raw positions for alerts and rerouting.
function guidanceFix(p,x,c,idx,off){
 const {heading,speed,accuracy}=p.coords;
 const bearing=(a,b)=>(360+Math.atan2((b[0]-a[0])*Math.cos(x[1]*Math.PI/180),b[1]-a[1])*180/Math.PI)%360;
 const prev=anchorFix?.route===c?anchorFix:null;
 const delta=prev?dist(prev.x,x):0;
 const known=Number.isFinite(speed)&&speed>=0;
 const moving=known&&speed>=1.5;
 const road=(off<=Math.min(20,Math.max(10,accuracy*1.25))||(!moving&&idx===1&&dist(x,c[0])<=28))&&dist(c[idx-1],c[idx])>.1;
 const radius=Math.min(30,Math.max(8,accuracy*1.4,(prev?.accuracy||0)*1.2));
 if(prev){
  const stopped=!known||speed<.5;
  const threshold=stopped?Math.max(18,radius):radius;
  const resume=moving&&delta>=Math.min(6,Math.max(2,accuracy*.35))&&
    (!prev.held||speed>=3||prev.restarting);
  prev.restarting=moving;
  if(!resume&&(!moving||prev.held)){
   // Require consistent displacement to release a stop when speed is missing or noisy.
   const pending=prev.pending;
   const confirmed=delta>threshold&&pending&&p.timestamp>pending.t&&
    dist(pending.x,x)<Math.max(radius,delta*.7)&&delta>=pending.delta-2;
   if(!confirmed){
    prev.pending=delta>threshold?{x,t:p.timestamp,delta}:null;
    prev.held=true;prev.speed=0;
    return prev
   }
  }
 }
 const measured=moving&&Number.isFinite(heading)&&heading>=0&&heading<360;
 const course=measured?heading:road?bearing(c[idx-1],c[idx]):
  prev&&delta>=radius&&(!known||speed>=.5)?bearing(prev.x,x):lastCourse??map.getBearing?.()??0;
 lastCourse=course;
 const point=navigationPoint(x,c,idx,off,accuracy,course,speed);
 return anchorFix={route:c,x,idx,off,accuracy,course,point,speed:known?speed:0,held:!moving}
}
function navigationPoint(x,c,idx,off,accuracy,course,speed){
 const a=c[idx-1],b=c[idx];
 if(!a||!b||!Number.isFinite(off)||accuracy<0||accuracy>40)return x;
 const nearStart=idx===1&&speed<2&&dist(x,a)<=28;
 const limit=nearStart?28:Math.min(20,Math.max(9,accuracy*1.25));
 if(off>limit)return x;
 const dx=(b[0]-a[0])*Math.cos(x[1]*Math.PI/180),dy=b[1]-a[1];
 if(!dx&&!dy)return x;
 const direction=Math.atan2(dx,dy)*180/Math.PI;
 if(speed>=2&&Number.isFinite(course)&&Math.abs((course-direction+540)%360-180)>55)return x;
 const projected=[];
 segment(x,a,b,projected);
 return projected
}
async function position(p){
 if(!tracking||!AR)return;
 const id=version;
 if(lastPosition&&p.timestamp<lastPosition.timestamp)return;
 clearTimeout(gpsTimer);gpsTimer=setTimeout(()=>lostGPS({code:3},id),22000);
 const {latitude:lat,longitude:lon,speed,accuracy}=p.coords,x=[lon,lat];
 if(!x.every(Number.isFinite)||!Number.isFinite(accuracy)||accuracy>100){
  cancelRepair();recentFix=null;navState('Weak GPS','Waiting for a more precise position…',true);return
 }
 recentFix=lastPosition=p;activeOrigin={lat,lon,label:'Current location'};
 journal.sample(p,x);
 const c=AR.geometry.coordinates;let off=Infinity,idx=1;
 for(let i=1;i<c.length;i++){const d=segment(x,c[i-1],c[i]);if(d<off){off=d;idx=i}}
 const fix=guidanceFix(p,x,c,idx,off);
 if(fix.x===x)roadProgress(AR,idx,x,off,accuracy);
 const {point:displayPoint,course}=fix;
 window.__updateNavCamera(displayPoint[1],displayPoint[0],course,fix.speed,false);
 carPosition={point:displayPoint,course,idx:fix.idx};
 const alert=zoneAt(x,accuracy);
 $('schoolAlert').textContent=alert;
 if(!covered(x)){
  cancelRepair();navState('Outside coverage','Florida route retained. Directions paused.');return
 }
 const tolerance=Math.min(75,Math.max(35,accuracy*1.65));
 if(off<=tolerance){
  cancelRepair();nextAttempt=0;
  navState(AR.strict?(AR.partial?'Alternate endpoint':'Following route') :'Following route',dist(fix.x,xy(navGoal))<30&&progressAt(liveGuide(AR),fix.x,lastMatch)?.m<50?(quietVoice(),tripNumbers(0,0),$('turnGlyph').textContent='⚑','Near endpoint · check where stopping is allowed'):instruction(AR,fix.x));
  return
 }
 return recalculate(id,idx)
}
function rejoinPoints(path,index){
 const points=[];
 let meters=0;
 for(let i=index;i<path.length-1;i++){
  meters+=dist(path[i-1],path[i]);
  if(meters<(points.length?2300:650)||near(path[i],340))continue;
  points.push(pos(path[i]));
  if(points.length===2)break
 }
 return points
}
async function rejoinRoute(old,a,b,index){
 const via=rejoinPoints(old.geometry.coordinates,index);
 if(via.length&&!near(xy(b))){
  const choices=await route(a,b,via,false,Date.now()+6000);
  for(const r of choices){
   const c=r.geometry?.coordinates;
   if(!c?.length||r.legs?.length!==via.length+1||!r.legs.every(l=>l.steps?.length)||
      dist(c[0],xy(a))>70||dist(c.at(-1),xy(b))>70||retracesRoad(c)||
      overshootsWestshore(c,xy(a),xy(b))||remainingHits(r,xy(a)).length)continue;
   return {...r,strict:true,partial:old.partial,conflicts:0}
  }
 }
 throw Error('No verified connection')
}
async function recalculate(id,idx){
 if(rerouting||Date.now()<nextAttempt||!tracking||version!==id||!AR)return;
 clearTimeout(repairTimer);
 const token=++rerouteToken,alive=()=>version===id&&tracking&&rerouteToken===token&&rerouting;
 rerouting=true;
 const old=AR,a={...activeOrigin},goal=navGoal;
 function retry(delay){
  if(!alive())return;
  cancelRepair();nextAttempt=Date.now()+delay;
  navState('Off route',old.strict?'No verified detour yet. Retrying…':'Recalculating from your location…',true);
  repairTimer=setTimeout(()=>{
   if(version===id&&tracking&&AR===old&&!document.hidden&&recentFix&&Date.now()-recentFix.timestamp<15000)
    return recalculate(id,carPosition?.idx||idx)
  },delay+20)
 }
 navState('Off route','Checking a new route…');
 const deadline=setTimeout(()=>retry(1000),19500);
 try{
  const full=plan(a,goal,old.strict,alive,null,true);
  const r=old.strict?await Promise.any([full,rejoinRoute(old,a,goal,idx)]):await full;
  if(!alive())return;
  const now=xy(activeOrigin),path=r.geometry.coordinates;
  let gap=Infinity,leg=1;
  for(let i=1;i<path.length;i++){
   const d=segment(now,path[i-1],path[i]);if(d<gap){gap=d;leg=i}
  }
  const accuracy=lastPosition?.coords.accuracy||0;
  if(gap>Math.min(55,Math.max(30,accuracy*1.5)))throw Error('Position changed');
  if(old.strict){
   const q=[];segment(now,path[leg-1],path[leg],q);
   if(remainingHits({...r,geometry:{coordinates:[now,q,...path.slice(leg)]}},now).length)throw Error('Position changed')
  }
  carPosition={...carPosition,idx:leg};nextAttempt=0;
  r.partial=r.partial||old.partial;show(r,a);
  roadProgress(r,leg,now,gap,accuracy);
  navState('Route updated',instruction(r,now))
 }catch(e){
  retry(e.message==='Position changed'?1000:4000)
 }finally{clearTimeout(deadline);if(alive())rerouting=false}
}
$('navBtn').onclick=async()=>{
 if(!AR||tracking)return;
 if(AR.preview){$('o').value='Current location';selected.o=null;return build()}
 choices?.controller.abort();const id=version;$('navBtn').disabled=true;
 try{
  if(AR.strict&&check(AR).length)throw Error('Route check failed.');
  const a=await gpsOnce();
  if(id!==version)return;
  document.body.classList.remove('placeView');driveTools.firstElementChild.textContent='Drive';
  resetChoices();idleStop();gpsLayer.clearLayers();tracking=true;lastCourse=anchorFix=lastPosition=null;syncRoadSigns();nextAttempt=0;
  drawFloridaSchools(AR);
 carPosition=null;sentRoute=null;
  journal.begin(a);$('sum').style.display='none';$('prog').style.display='none';
  status('');window.__enterNavVisual();map.resize?.();
  $('turnGlyph').textContent='↑';tripNumbers(AR.distance,AR.duration);liveGuide(AR);navState('Navigation','Waiting for GPS…');
  startWatch(id);
  if(a.fix)position(a.fix).catch(e=>lostGPS(e,id))
 }catch(e){
  if(id===version){if(tracking)stop();status(warning(e),'err')}
 }finally{if(id===version)$('navBtn').disabled=false}
};
$('exit').onclick=()=>{
 if(!tracking)return;
 version++;stop();
 if(AR){
  const points=AR.geometry.coordinates.map(([x,y])=>[y,x]);
  map.fitBounds(points,{padding:window.__szMap?{top:100,right:42,bottom:145,left:42}:[45,45]})
 }
 status('')
};
const journal=(()=>{
 const el=id=>document.getElementById(id),from=el('since'),to=el('until'),rec=el('recordTrips'),auth=el('auth'),dlg=el('journal');
 let month,trip,last,split=false,uid='guest',log=[],fault=false;
 const pad=n=>String(n).padStart(2,'0'),day=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 const key=()=> 'zonepilot.trips.v1.'+uid;
 const fmt=m=>(m/1609.344).toFixed(2)+' mi',point=p=>p[1].toFixed(5)+', '+p[0].toFixed(5);
 function fail(){fault=true;rec.disabled=true;rec.checked=false;el('issue').textContent='Storage unavailable. Recording stopped. Check device storage.'}
 function save(){
  const write=()=>localStorage.setItem(key(),JSON.stringify({enabled:rec.checked,log}));
  try{write()}catch{
   if(trip?.paths){
    delete trip.paths;trip.noTrace=true;
    try{write();el('issue').textContent='Storage low. Only stops and mileage saved for this trip.';return}catch{}
   }
   fail()
  }
 }
 function load(){
  log=[];fault=false;rec.checked=rec.disabled=false;el('issue').textContent='';
  try{const data=JSON.parse(localStorage.getItem(key())||'{}');rec.checked=!tracker&&data.enabled===true;log=Array.isArray(data.log)?data.log:[]}catch{fail()}
 }

 const tracker=window.webkit?.messageHandlers?.tripGPS;
 const sendTrack=action=>tracker?.postMessage({action,profile:uid});
 let trackMode='';

 function sampleStore(id,token,action,value){
  return new Promise((resolve,reject)=>{
   const req=indexedDB.open('zonepilot.gps.samples',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('tracks');
   req.onerror=()=>reject(req.error);
   req.onsuccess=()=>{
    const db=req.result;
    try{
     const tx=db.transaction('tracks',action==='get'?'readonly':'readwrite');
     const table=tx.objectStore('tracks'),key=[id,token];
     const query=action==='put'?table.put(value,key):table[action](key);
     tx.oncomplete=()=>resolve(query.result);
     tx.onabort=()=>reject(tx.error);
    }catch(e){reject(e)}finally{db.close()}
   }
  })
 }
 function parseSamples(token,rows){
  const fixes=rows.trim().split('\n').map(s=>JSON.parse(s));
  if(fixes[0].length===7)return {r:readTrack(token,rows)};
  const r={token,parts:{},sampleCount:fixes.length};
  const add=(k,m)=>r.parts[k]=(r.parts[k]||0)+m;
  for(const fix of fixes){
   if(fix.length!==6||!fix.every(Number.isFinite))throw Error('Invalid GPS point');
   const [t,x,y,acc,a,m]=fix;
   if(Math.abs(x)>180||Math.abs(y)>90||acc<0||m<0||a>t)throw Error('Invalid GPS data');
   if(m>0){
    const d=new Date(a),mid=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime();
    const first=t>mid?m*(mid-a)/(t-a):m;
    add(day(d),first);if(t>mid)add(day(new Date(t)),m-first)
   }
  }
  fixes.sort((a,b)=>a[0]-b[0]);
  const first=fixes[0],last=fixes.at(-1);
  r.start=first[0];r.end=last[0];r.origin=r.startPoint=point(first.slice(1,3));r.stop=point(last.slice(1,3));
  if(!Object.keys(r.parts).length)add(day(new Date(r.start)),0);
  r.gap=fixes.some((f,i)=>i&&f[0]-fixes[i-1][0]>30000);
  return {r,fixes}
 }
 function exactTrack(fixes){
  const lines=[],points=[];
  for(const [i,[t,lng,lat,acc]] of fixes.entries()){
   const p={lat,lng};
   points.push(p);
   if(!i||t-fixes[i-1][0]>30000||acc>35||fixes[i-1][3]>35)lines.push([]);
   lines.at(-1).push(p)
  }
  return {points,lines,start:points[0],end:points.at(-1)}
 }
 function readTrack(token,rows){
  const r={token,parts:{}};
  for(const raw of rows.trim().split('\n')){
   const [a,x,y,b,u,v,m]=JSON.parse(raw);
   if(![a,x,y,b,u,v,m].every(Number.isFinite)||b<=a||m<=0)throw Error('Invalid GPS sample');
   const cut=!!r.end&&r.end!==a;
   if(cut)r.gap=true;
   if(!r.start){r.start=a;r.startPoint=point([x,y]);r.origin=r.startPoint}
   recordLeg(r,[x,y],[u,v],cut);
   r.end=b;r.stop=point([u,v]);
   const d=new Date(a),mid=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime();
   const first=m*Math.min(1,(mid-a)/(b-a));
   const add=(k,n)=>r.parts[k]=(r.parts[k]||0)+n;
   add(day(d),first);if(b>mid)add(day(new Date(b)),m-first);
  }
  return r
 }
 el('dateTools').after(el('totalCard'));
 const enabledKey=()=>key()+'.continuous';
 function syncRecorder(){
  if(!tracker)return;
  try{rec.checked=localStorage.getItem(enabledKey())==='on'&&!fault}catch{rec.checked=false}
  sendTrack(rec.checked?'manual':'sync')
 }
 if(tracker){
  const box=rec.closest('section'),hint=box.querySelector('small');
  box.querySelector('b').textContent='Record trips';
  const live=node(rec.parentNode,'strong','');rec.before(live);rec.setAttribute('aria-label','Record trips');
  live.style.cssText='margin-left:auto;margin-right:10px;font-size:14px';
  const idle='Turn on to track driving with or without a route, even when locked. Turn off to finish.';
  hint.textContent=idle;
  window.zpTrackState=(id,mode,m,status)=>{
   if(id!==uid)return;
   trackMode=mode;
   rec.checked=!!mode;
   rec.disabled=!mode&&fault;
   if(!mode&&status)try{localStorage.removeItem(enabledKey())}catch{}
   live.textContent=mode?fmt(m):'';
   const waiting=mode&&/^0 points · /.test(status);
   if(waiting)live.textContent='';
   hint.textContent=waiting?status.replace(/^0 points · /,''):(mode?'Recording · '+status+' · Turn off to save.':(status?status+' · ':'')+idle);
   change.disabled=!!mode
  };
  window.zpImportSamples=async(id,token,rows)=>{
   if(id!==uid||fault)return false;
   if(log.some(r=>r.token===token))return true;
   const {r,fixes}=parseSamples(token,rows);
   if(!fixes)return window.zpImportTrack(id,token,rows);
   if(!Object.values(r.parts).some(m=>m>0))return true;
   try{
    await sampleStore(id,token,'put',fixes);
    if(uid!==id||fault)return false;
    if(log.some(v=>v.token===token))return true;
    const next=[r,...log];
    localStorage.setItem(key(),JSON.stringify({enabled:rec.checked,log:next}));
    log=next;
   }catch{el('issue').textContent='Unable to save GPS points. Check storage and reopen My mileage.';return false}
   if(dlg.open&&!ledger.hidden)selectDay(day(new Date(r.end)));
   return true
  };
  window.zpImportTrack=(id,token,rows)=>{
   if(id!==uid||fault)return false;
   if(log.some(r=>r.token===token))return true;
   const r=readTrack(token,rows);
   const next=[r,...log];
   try{localStorage.setItem(key(),JSON.stringify({enabled:rec.checked,log:next}))}
   catch{el('issue').textContent='Storage full. Free space to finish saving.';return false}
   log=next;
   if(dlg.open&&!ledger.hidden)selectDay(day(new Date(r.end)));
   return true
  };
 }
 let preDrive=[],speedChecks=[],confirmedDrive=false;
 function finish(){preDrive=[];speedChecks=[];confirmedDrive=false;split=false;if(trip?.end&&!fault)save();trip=last=null}
 function begin(a){
  finish();if(!rec.checked||fault)return;
  if(tracker){if(!trackMode)sendTrack('manual');return}
  trip={origin:AR.legs?.[0]?.steps?.[0]?.name||point(xy(a)),goal:DEST?.label||el('d').value,parts:{},partial:!!AR.partial};
 }
 function sample(p,x){
  if(!trip||fault||document.hidden)return;
  const t=p.timestamp,acc=p.coords.accuracy;
  if(!(acc>=0&&acc<=40&&Number.isFinite(t)&&x.every(Number.isFinite)))return;
  const now={t,x,acc,speed:p.coords.speed};
  if(confirmedDrive)return appendDrive(now);
  if(acc>20)return;
  const prev=preDrive.at(-1);
  if(prev&&t<=prev.t)return;
  if((prev&&t-prev.t>10000)||(now.speed!=null&&now.speed>=0&&now.speed<0.7)){preDrive=[];speedChecks=[]}
  preDrive.push(now);
  preDrive=preDrive.filter(v=>t-v.t<=35000);
  speedChecks=speedChecks.filter(v=>t-v.t<=12000);
  if(now.speed!=null&&now.speed>=0&&now.speed<2)speedChecks=[];
  if(!(now.speed>=3.6&&now.speed<=65))return;
  const fast=speedChecks.at(-1);
  if(fast&&(t-fast.t>5000||dist(fast.x,x)>(t-fast.t)*0.065))speedChecks=[];
  speedChecks.push(now);
  if(speedChecks.length<3||t-speedChecks[0].t<4000||dist(x,speedChecks[0].x)<14)return;
  const start=preDrive[0],range=dist(start.x,x);
  if(range<Math.max(50,1.5*(start.acc+acc))||range>(t-start.t)*0.065)return;
  confirmedDrive=true;
  for(const fix of preDrive){if(!trip)break;appendDrive(fix)}
  preDrive=[];speedChecks=[]
 }
 function appendDrive(now){
  const {t,x,acc,speed}=now;
  if(!last){last=now;return}
  const secs=(t-last.t)/1000,meters=dist(last.x,x);
  if(secs<=0)return;
  if(secs>30){last=now;split=!!trip.start;return}
  if((speed!=null&&speed>=0&&speed<0.5&&meters<25)||meters>secs*65||meters<Math.max(6,(last.acc+acc)*.55))return;
  if(!trip.start){trip.start=last.t;trip.startPoint=point(last.x);log.unshift(trip)}
  if(split)trip.gap=true;
  recordLeg(trip,last.x,x,split);split=false;
  const prev=new Date(last.t),mid=new Date(prev.getFullYear(),prev.getMonth(),prev.getDate()+1).getTime();
  const early=meters*Math.min(1,(mid-last.t)/(t-last.t));
  const add=(k,m)=>trip.parts[k]=(trip.parts[k]||0)+m;
  add(day(prev),early);if(t>mid)add(day(new Date(t)),meters-early);
  trip.end=t;trip.stop=point(x);last=now;
  if(dist(x,xy(navGoal))<30){trip.arrived=!AR.partial&&!trip.partial;finish()}
  else if(!trip.saved||t-trip.saved>=10000){trip.saved=t;save()}
 }
 function node(parent,tag,text){let n=document.createElement(tag);n.textContent=text;parent.append(n);return n}

 const clock=t=>new Date(t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
 const coordinates=v=>/^\s*[-+]?\d+(?:\.\d+)?\s*,\s*[-+]?\d+(?:\.\d+)?\s*$/.test(v||'');
 function label(v){return !v||coordinates(v)?'':String(v).replace(/, Florida,? \d{5}.*$/i,', FL').replace(/, USA$/i,'')}
 const pending=new Map();
 async function address(raw){
  const [lat,lon]=raw.split(',').map(Number);
  if(Math.abs(lat)>90||Math.abs(lon)>180)return '';
  const q=new URLSearchParams({f:'json',location:lon+','+lat,featureTypes:'StreetAddress,PointAddress,StreetName'});
  const data=await j(geo+'reverseGeocode?'+q,{referrerPolicy:'no-referrer',cache:'no-store'},7000);
  const a=data.address,street=a?.Address||a?.ShortLabel;
  if(!street||!data.location||dist([lon,lat],[data.location.x,data.location.y])>100)return '';
  return [street,a.City].filter(Boolean).join(', ')
 }
 let watching,epoch=0;
 function endpoints(){
  watching?.disconnect();const token=++epoch;
  const queue=[];let busy=0;
  function pump(){
   if(epoch!==token||!dlg.open)return;
   while(busy<3&&queue.length){
    const {n,raw,record,side}=queue.shift();busy++;
    if(!pending.has(raw))pending.set(raw,address(raw).catch(()=>''));
    pending.get(raw).then(value=>{
     if(!value)pending.delete(raw);
     if(epoch===token&&n.isConnected){const v=value||n.dataset.fallback,p=identify(record,side,v,savedStops());n.textContent=p?caption(p):v}
    }).finally(()=>{busy--;pump()})
   }
  }
  const data=new WeakMap();
  watching=new IntersectionObserver(entries=>{
   if(token!==epoch)return;
   for(const e of entries)if(e.isIntersecting){watching.unobserve(e.target);queue.push(data.get(e.target))}
   pump()
  },{root:el('ledger'),rootMargin:'80px'});
  return (row,kind,t,raw,known,record)=>{
   const line=node(row,'div','');line.className='tlPoint '+kind;
   const time=node(line,'time',clock(t));time.dateTime=new Date(t).toISOString();
   const n=node(line,'span',label(known)||'Address unavailable');
   n.setAttribute('aria-label',kind==='depart'?'Departure':'Arrival');
   if(!coordinates(raw))return;
   n.dataset.fallback=n.textContent;
   if(!label(known))n.textContent='Finding address…';
   data.set(n,{n,raw,record,side:kind==="depart"?0:1});watching.observe(n)
  }
 }
// Save only accepted GPS fixes. Each segment is an independent encoded polyline.
 function encodeStep(n){
  let v=n<0?(-n*2-1):n*2,out='';
  while(v>=32){out+=String.fromCharCode(95+(v%32));v=Math.floor(v/32)}
  return out+String.fromCharCode(63+v)
 }
 function encodePair(a,b){
  return encodeStep(Math.round(b[1]*1e5)-Math.round(a[1]*1e5))+encodeStep(Math.round(b[0]*1e5)-Math.round(a[0]*1e5))
 }
 function recordLeg(r,a,b,split){
  if(r.noTrace)return;
  const paths=r.paths||(r.paths=[]);
  if(!paths.length||split)paths.push(encodePair([0,0],a));
  paths[paths.length-1]+=encodePair(a,b);
 }
 function decodePath(s){
  if(typeof s!=='string'||!s.length)return [];
  let at=0,lat=0,lng=0;
  const out=[];
  function read(){
   let n=0,m=1;
   while(at<s.length&&m<=33554432){
    const c=s.charCodeAt(at++)-63;
    if(c<0||c>63)break;
    n+=(c%32)*m;if(c<32)return n%2?-(n+1)/2:n/2;
    m*=32
   }
   throw Error('Invalid trip track')
  }
  while(at<s.length){
   lat+=read();lng+=read();
   if(Math.abs(lat)>9000000||Math.abs(lng)>18000000)throw Error('Invalid trip point');
   out.push({lat:lat/1e5,lng:lng/1e5})
  }
  return out.length>1?out:[]
 }
 function tripData(r){
  let lines=[];
  try{lines=(r.paths||[]).map(decodePath).filter(a=>a.length)}catch{lines=[]}
  const parse=s=>{
   if(!coordinates(s))return null;
   const [lat,lng]=s.split(',').map(Number);
   return Math.abs(lat)<=90&&Math.abs(lng)<=180?{lat,lng}:null
  };
  const start=lines[0]?.[0]||parse(r.startPoint)||parse(r.origin),end=lines.at(-1)?.at(-1)||parse(r.stop);
  return {lines,start,end,points:lines.length?lines.flat():[start,end].filter(Boolean)}
 }
const viewer=node(document.body,'dialog','');viewer.id='tripViewer';viewer.classList.toggle('ios',!!nativeMenu||/iPhone|iPod/.test(navigator.userAgent));
 let dispose=()=>{};
 viewer.addEventListener('close',()=>{dispose();dispose=()=>{};viewer.replaceChildren()});
 function closeTrack(){if(viewer.open)viewer.close()}
 async function viewTrip(r,number,row){
  const id=uid;
  let fixes;
  if(r.sampleCount){
   try{fixes=await sampleStore(id,r.token,'get')}catch{}
   if(id!==uid||!row.isConnected)return;
   if(!fixes?.length){el('issue').textContent='GPS points unavailable. Reopen My mileage.';return}
  }
  if(viewer.open||!dlg.open)return;
  const {start,end,lines,points}=fixes?exactTrack(fixes):tripData(r);
  const same=start&&end&&start.lat===end.lat&&start.lng===end.lng;
  const pins=[[start,same?'A/B':'A','#087674'],[same?null:end,'B','#2455be']].filter(x=>x[0]);
  const bar=node(viewer,'header',''),back=node(bar,'button','‹ Trips');
  back.onclick=closeTrack;
  const title=node(bar,'b','Trip '+number);title.id='tripViewerTitle';viewer.setAttribute('aria-labelledby',title.id);
  const fit=node(bar,'button','Fit trip');
  const canvas=node(viewer,'div','');canvas.id='tripCanvas';canvas.setAttribute('aria-label','Interactive trip map');
  const summary=node(viewer,'div','');summary.className='trackSummary';
  const stats=node(summary,'div','');stats.className='trackStats';
  node(stats,'span',new Date(r.start).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}));
  node(stats,'span',Math.max(1,Math.round((r.end-r.start)/60000))+' min');
  node(stats,'strong',fmt(Object.values(r.parts).reduce((a,v)=>a+(Number(v)||0),0)));
  let clean=[];
  for(const [kind,letter,t] of [['depart','A',r.start],['arrive','B',r.end]]){
   const line=node(summary,'div','');line.className='trackStop';node(line,'b',letter);node(line,'time',clock(t));
   const prev=row.querySelector('.'+kind+' span'),out=node(line,'span',prev.textContent);
   const obs=new MutationObserver(()=>out.textContent=prev.textContent);obs.observe(prev,{childList:true});clean.push(()=>obs.disconnect())
  }
  const msg=!lines.length?(points.length===2?'Only the start and finish were saved. No GPS track is available for this trip.':points.length?'Only one stop was saved. No GPS track is available.':'No map coordinates were saved for this trip.'):lines.length>1||r.gap?'GPS gaps and low-accuracy readings are not connected.':'Recorded GPS track';
  node(summary,'small',msg+(Object.keys(r.parts).length>1?' · Full trip across dates':''));
  viewer.showModal();back.focus({preventScroll:true});
  dispose=()=>{for(const fn of clean)try{fn()}catch{}};
  const note=text=>{fit.disabled=true;canvas.replaceChildren();node(canvas,'div',text).className='mapNote'};
  if(!points.length){note('Map unavailable for this trip.');return}
  try{
   const G=window.google?.maps;
   if(G?.Map&&G?.Polyline&&G?.Marker){
    const bounds=new G.LatLngBounds();points.forEach(pt=>bounds.extend(pt));
    const m=new G.Map(canvas,{center:points[0],zoom:17,maxZoom:20,gestureHandling:'greedy',streetViewControl:false,fullscreenControl:false,clickableIcons:false,zoomControl:true,mapTypeControl:true,mapTypeControlOptions:{mapTypeIds:['roadmap','hybrid'],style:G.MapTypeControlStyle.DROPDOWN_MENU}});
    const shapes=[];
    if(fixes){
     const cursor=new G.Marker({map:m,visible:false,zIndex:1000,icon:{path:G.SymbolPath.CIRCLE,scale:7,fillColor:'#e46a12',fillOpacity:1,strokeColor:'#fff',strokeWeight:3}});
     shapes.push(cursor);
     const readout=node(summary,'small',fixes.length+' GPS points · Slide to inspect');
     const slider=node(summary,'input','');slider.type='range';slider.min=0;slider.max=fixes.length-1;slider.value=0;
     slider.style.cssText='width:100%;height:32px;padding:0;accent-color:var(--accent);appearance:auto;-webkit-appearance:auto';
     slider.setAttribute('aria-label','Inspect recorded GPS points');
     const inspect=()=>{
      const i=Number(slider.value),[t,lng,lat,accuracy]=fixes[i];
      cursor.setPosition({lat,lng});cursor.setVisible(true);
      if(!m.getBounds()?.contains({lat,lng}))m.panTo({lat,lng});
      readout.textContent=(i+1)+' / '+fixes.length+' · '+new Date(t).toLocaleTimeString('en-US')+' · ±'+Math.round(accuracy)+' m';
      slider.setAttribute('aria-valuetext',readout.textContent)
     };
     slider.oninput=slider.onclick=inspect;
    }

    clean.push(()=>{shapes.forEach(s=>s.setMap(null));G.event.clearInstanceListeners(m)});
    for(const path of lines.filter(l=>l.length>1))for(const [color,width] of [['#ffffff',9],['#1766ed',5]])shapes.push(new G.Polyline({map:m,path,strokeColor:color,strokeWeight:width,clickable:false,zIndex:10-width}));
    for(const [position,letter,color] of pins)shapes.push(new G.Marker({map:m,position,title:letter==='A'?'Departure':letter==='B'?'Arrival':'Departure and arrival',label:{text:letter,color:'#fff',fontWeight:'700',fontSize:'12px'},icon:{path:G.SymbolPath.CIRCLE,scale:letter.length>1?18:14,fillColor:color,fillOpacity:1,strokeColor:'#fff',strokeWeight:3}}));
    fit.onclick=()=>{if(bounds.getNorthEast().equals(bounds.getSouthWest())){m.setCenter(points[0]);m.setZoom(18)}else m.fitBounds(bounds,58)};
   }else if(window.maplibregl?.Map){
    const M=window.maplibregl,coords=p=>[p.lng,p.lat],bounds=new M.LngLatBounds();points.forEach(p=>bounds.extend(coords(p)));
    const m=new M.Map({container:canvas,style:'https://tiles.openfreemap.org/styles/bright',center:coords(points[0]),zoom:16});
    clean.push(()=>m.remove());
    m.on('load',()=>{
     if(!lines.length)return;
     m.addSource('history',{type:'geojson',data:{type:'Feature',properties:{},geometry:{type:'MultiLineString',coordinates:lines.filter(path=>path.length>1).map(path=>path.map(coords))}}});
     m.addLayer({id:'history',type:'line',source:'history',paint:{'line-color':'#1766ed','line-width':5}})
    });
    for(const [p,letter,color] of pins){const tag=document.createElement('b');tag.textContent=letter;tag.style.cssText='background:'+color+';color:white;padding:8px 10px;border:2px solid white;border-radius:50%';new M.Marker({element:tag}).setLngLat(coords(p)).addTo(m)}
    fit.onclick=()=>m.fitBounds(bounds,{padding:48,maxZoom:18,duration:0})
   }else if(window.L?.version){
    const L=window.L,m=L.map(canvas);clean.push(()=>m.remove());
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(m);
    lines.forEach(path=>L.polyline(path,{color:'#1766ed',weight:5}).addTo(m));
    for(const [p,letter,color] of pins)L.circleMarker(p,{radius:10,color,fillOpacity:1}).bindTooltip(letter,{permanent:true}).addTo(m);
    fit.onclick=()=>m.fitBounds(points,{padding:[40,40],maxZoom:18})
   }else throw Error('No map');
   fit.onclick();
  }catch{note('Could not load this map. Check your connection and reopen the trip.')}
 }
 const journey=node(document.body,'dialog','');journey.id='journeys';
 journey.classList.toggle('ios',!!nativeMenu);
 const actions=document.createElement('div'),summaries=document.createElement('div');
 actions.id='journeyActions';summaries.id='journeyDays';el('totalCard').after(actions,summaries);
 const add=(parent,cls,value='',tag='div')=>{const n=node(parent,tag,value);n.className=cls;return n};
 const icons={map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16',list:'M7 5h10a4 4 0 0 1 0 8H7a3 3 0 0 0 0 6h10M4 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M16 19a2 2 0 1 0 4 0 2 2 0 1 0-4 0',back:'M20 12H4m7-7-7 7 7 7',share:'M12 15V2m-5 5 5-5 5 5M6 10H4v11h16V10h-2',layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',fit:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',start:'M6 12a6 6 0 1 0 12 0 6 6 0 1 0-12 0',end:'M12 21C9 17 5 14 5 9a7 7 0 0 1 14 0c0 5-4 8-7 12ZM10 9a2 2 0 1 0 4 0 2 2 0 1 0-4 0'};
 function icon(k){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
 for(const [a,v] of Object.entries({width:20,height:20,viewBox:'0 0 24 24',fill:'none',stroke:k==='end'?'#cb2820':'currentColor','stroke-width':k==='start'?3:1.7,'stroke-linejoin':'round','stroke-linecap':'round','aria-hidden':true}))svg.setAttribute(a,v);
 path.setAttribute('d',icons[k]);svg.append(path);return svg}
 function action(parent,text,fn,k,cls=''){const b=add(parent,cls,text,'button');b.type='button';if(k)b.prepend(icon(k));b.onclick=fn;return b}
 const dateName=(k,options={weekday:'long',month:'long',day:'numeric'})=>new Date(k+'T12:00').toLocaleDateString('en-US',options);
 const minutes=ms=>{const m=Math.max(0,Math.round(ms/60000));return (m>=60?Math.floor(m/60)+' h ':'')+m%60+' min'};
 const countName=n=>n+(n===1?' trip':' trips');
 const dark=()=>document.documentElement.dataset.theme==='dark';
 const hue=i=>(dark()?['#87b5ff','#62d5bd','#ffa260','#c6a5ff','#ff94be']:['#185fce','#097b64','#b74e08','#7439aa','#b42363'])[i%5];
 const whole=r=>Object.values(r.parts).reduce((s,v)=>s+(Number.isFinite(v)&&v>0?v:0),0);
 function rangeTitle(a,b){
  if(a===b)return (a===day(new Date())?'Today, '+dateName(a,{month:'long',day:'numeric'}):dateName(a));
  if(a.endsWith('-01-01')&&b===a.slice(0,4)+'-12-31')return a.slice(0,4);
  const d=new Date(a+'T12:00');d.setMonth(d.getMonth()+1,0);
  if(a.endsWith('-01')&&day(d)===b)return dateName(a,{month:'long',year:'numeric'});
  return dateName(a,{month:'short',day:'numeric',year:'numeric'})+' – '+dateName(b,{month:'short',day:'numeric',year:'numeric'})
 }
 function setupPeriod(){
  let tabs=el('zpPeriods')||el('journeyPeriods');
  if(!tabs){
   tabs=document.createElement('div');tabs.id='journeyPeriods';
   for(const name of ['Day','Week','Month','Year'])action(tabs,name,()=>{
    const today=day(new Date()),d=new Date((from.value<=today&&today<=to.value?today:from.value||today)+'T12:00');
    if(name==='Day')return selectDay(day(d));
    if(name==='Month')return showMonth(d);
    if(name==='Week')d.setDate(d.getDate()-d.getDay());else d.setMonth(0,1);
    from.value=day(d);if(name==='Week')d.setDate(d.getDate()+6);else d.setMonth(11,31);
    to.value=day(d);from.onchange()
   });
  }
  if(tabs.nextElementSibling!==el('dayNav'))el('dayNav').before(tabs);
  if(tabs.id==='journeyPeriods')for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.textContent===periodName()))
 }
 function periodName(){
  const a=from.value,b=to.value;if(!a||!b||b<a)return '';
  if(a===b)return 'Day';
  const d=new Date(a+'T12:00');d.setDate(d.getDate()+6);
  if(day(d)===b&&d.getDay()===6)return 'Week';
  if(a.endsWith('-01-01')&&b===a.slice(0,4)+'-12-31')return 'Year';
  d.setTime(+new Date(a+'T12:00'));d.setMonth(d.getMonth()+1,0);
  return a.endsWith('-01')&&day(d)===b?'Month':''
 }
 function journeyHome(visible,daily){
  setupPeriod();
  const grouped=new Map();
  for(const v of visible){if(!grouped.has(v.k))grouped.set(v.k,[]);grouped.get(v.k).push(v)}
  if(periodName()&&!daily)el('datePick').textContent=rangeTitle(from.value,to.value);
  summaries.replaceChildren();actions.replaceChildren();actions.hidden=!visible.length;
  el('timeline').hidden=!daily&&!!visible.length;
  if(!visible.length)return;
  const heading=rangeTitle(from.value,to.value);
  action(actions,'View on map',()=>journeyMap(visible,heading,closeJourney),'map');
  action(actions,'All trips',()=>journeyList(visible),'list');
  if(!daily)for(const [k,rows] of grouped){
   const b=action(summaries,'',()=>journeyMap(rows,rangeTitle(k,k),closeJourney));
   for(const t of [dateName(k,{weekday:'short',month:'short',day:'numeric'}),countName(rows.length),fmt(rows.reduce((s,v)=>s+v.m,0)),'›'])node(b,'span',t)
  }
 }
 let generation=0,release=()=>{};
 function clearJourney(){generation++;release();release=()=>{};journey.replaceChildren();journey.classList.remove('jtWide')}
 function closeJourney(){clearJourney();if(journey.open)journey.close()}
 dlg.addEventListener('close',closeJourney);
 journey.oncancel=e=>{e.preventDefault();journey.querySelector('[aria-label="Back"]')?.click()};
 function page(title,back){
  clearJourney();journey.setAttribute('aria-label',title);if(!journey.open)journey.showModal();
  if(!back)return;
  const header=add(journey,'jtHead');
  action(header,'',back,'back').setAttribute('aria-label','Back');node(header,'strong',title);return header
 }
 async function geometry(r){
  let f;if(r.sampleCount)try{f=await sampleStore(uid,r.token,'get')}catch{}
  const g=f?.length?exactTrack(f):tripData(r);
  return {...g,high:f?.zpMetrics?.high,fixes:f}
 }
 function savedStops(){
  try{
   const a=JSON.parse(localStorage.getItem('zonepilot.places.v1.'+uid)||'[]');
   return a.filter(p=>typeof p?.name==='string'&&p.name.trim()&&typeof p.address==='string'&&p.address.trim())
  }catch{return []}
 }
 function streetKey(value){
  const short={avenue:'ave',street:'st',circle:'cir',drive:'dr',road:'rd',lane:'ln',court:'ct',boulevard:'blvd',parkway:'pkwy',place:'pl',terrace:'ter',highway:'hwy',north:'n',south:'s',east:'e',west:'w'};
  return normText(value||'').replace(/\b(?:florida|fl)(?: \d{5})?(?: \d{4})?(?: usa| united states)?$/,'').trim().split(' ').map(x=>short[x]||x).join(' ')
 }
 function identify(r,i,display,places){
  const chosen=r.placeLabels?.[i];
  if(chosen==='gps')return null;
  if(chosen)return places.find(p=>p.address===chosen.address&&p.name===chosen.name)||null;
  const key=streetKey(i&&r.arrived&&r.goal?r.goal:display);
  if(!/^\d+ /i.test(key))return null;
  const exact=places.filter(p=>streetKey(p.address)===key);
  return exact.length===1?exact[0]:null
 }
 function caption(p){return p.name+' · '+p.address}
 function stopNames(r){
  return [label(r.origin)||label(r.startPoint)||'Start',label(r.stop)||label(r.arrived?r.goal:'')||'Destination']
 }
 const namesByTrip=new WeakMap();
 function names(r){
  const places=savedStops();
  return (namesByTrip.get(r)||stopNames(r)).map((value,i)=>{
   const p=identify(r,i,value,places);return p?caption(p):value
  })
 }
 async function resolveNames(r){
  if(namesByTrip.has(r))return names(r);
  const values=stopNames(r),id=uid;
  for(const [i,raw] of [r.startPoint||r.origin,r.stop].entries()){
   if(!coordinates(raw)||id!==uid||!journey.open)continue;
   if(!pending.has(raw))pending.set(raw,address(raw).catch(()=>''));
   const v=await pending.get(raw);if(v)values[i]=v;else pending.delete(raw)
  }
  if(id!==uid)return values;
  namesByTrip.set(r,values);return names(r)
 }
 function drawShape(canvas,lines,color,poster=false){
  const c=canvas.getContext('2d'),w=canvas.width,h=poster?760:canvas.height,pad=poster?88:25;
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
  for(const line of lines)for(const p of line){l=Math.min(l,p.lng);r=Math.max(r,p.lng);b=Math.min(b,p.lat);t=Math.max(t,p.lat)}
  if(!Number.isFinite(l))return;
  const cos=Math.cos((b+t)*Math.PI/360),scale=Math.min((w-2*pad)/Math.max((r-l)*cos,1e-8),(h-2*pad)/Math.max(t-b,1e-8));
  const xy=p=>[w/2+(p.lng-(l+r)/2)*cos*scale,h/2-(p.lat-(b+t)/2)*scale];
  c.lineWidth=poster?13:8;c.strokeStyle=color;c.lineCap=c.lineJoin='round';
  for(const line of lines){c.beginPath();line.forEach((p,i)=>i?c.lineTo(...xy(p)):c.moveTo(...xy(p)));c.stroke()}
  if(poster)for(const [p,fill] of [[lines[0][0],'#242629'],[lines.at(-1).at(-1),'#c62522']]){
   c.fillStyle=fill;c.strokeStyle='white';c.lineWidth=6;c.beginPath();c.arc(...xy(p),18,0,Math.PI*2);c.fill();c.stroke()
  }
 }
function journeyList(rows,query='',scroll=0){
  const head=page('Trips',closeJourney),stamp=generation;
  const input=add(journey,'','','input');input.type='search';input.placeholder='Search street or date';input.setAttribute('aria-label',input.placeholder);input.value=query;
  const list=add(journey,'jtScroll'),groups=new Map(),entries=[];
  const back=()=>journeyList(rows,input.value,scroll);
  let filtered=rows;
  const show=action(head,'Map',()=>{scroll=list.scrollTop;return journeyMap(filtered,input.value||rangeTitle(filtered.at(-1).k,filtered[0].k),back)});
  for(const v of rows){
   const {r,k}=v;
   if(!groups.has(k)){
    const group=add(list,''),bar=add(group,'jtLine jtDay');
    node(bar,'span',k===day(new Date())?'Today':dateName(k));
    groups.set(k,{group,total:node(bar,'span','')})
   }
   const item=action(groups.get(k).group,'',()=>{scroll=list.scrollTop;journeyDetail(r,()=>journeyList(rows,input.value,scroll))},null,'jtLine');
   const mini=add(item,'jtMini','','canvas');mini.width=mini.height=160;
   const info=add(item,'jtInfo'),title=node(info,'div',names(r).join(' to '));
   node(info,'small',clock(r.start)+' · '+minutes(r.end-r.start));
   node(item,'b',fmt(v.m));
   entries.push({v,item,mini,title,dates:[k,dateName(k),dateName(k,{month:'short',day:'numeric',year:'numeric'}),new Date(k+'T12:00').toLocaleDateString('en-US'),k===day(new Date())?'today':''].join(' ')})
  }
  const empty=node(list,'p','No matching trips.');
  function filter(){
   const q=input.value.trim().toLowerCase();filtered=[];
   const totals=new Map();
   for(const {v,item,title,dates} of entries){
    item.hidden=!(dates+' '+title.textContent).toLowerCase().includes(q);
    if(!item.hidden){filtered.push(v);totals.set(v.k,(totals.get(v.k)||0)+v.m)}
   }
   for(const [k,{group,total}] of groups){group.hidden=!totals.has(k);total.textContent=fmt(totals.get(k)||0)}
   show.disabled=!filtered.length;empty.hidden=!!filtered.length
  }
  input.oninput=filter;filter();list.scrollTop=scroll;
  const jobs=entries.values();
  async function worker(){
   while(stamp===generation){
    const e=jobs.next().value;if(!e)return;
    const g=await geometry(e.v.r);if(stamp!==generation)return;
    drawShape(e.mini,g.lines,hue(0));
    const pair=await resolveNames(e.v.r);if(stamp!==generation)return;
    e.title.textContent=pair.join(' to ');if(input.value)filter()
   }
  }
  worker();worker();input.blur()
 }
 function stops(parent,r){
  const stamp=generation;
  const outputs=names(r).map((name,i)=>{
   const row=add(parent,'jtLine');row.append(icon(i?'end':'start'));
   const out=add(row,'jtInfo',name);node(row,'small',clock(i?r.end:r.start));return out
  });
  function render(){
   if(stamp!==generation)return;
   const places=savedStops();
   outputs.forEach((out,i)=>{
    const raw=(namesByTrip.get(r)||stopNames(r))[i],place=identify(r,i,raw,places);
    out.replaceChildren();
    if(place){node(out,'strong',place.name);node(out,'small',place.address).style.display='block'}
    else node(out,'div',raw);
    if(!places.length||!parent.classList.contains('jtScroll'))return;
    const select=node(out,'select','');select.className='jtSaved';
    select.setAttribute('aria-label',i?'Saved destination':'Saved departure');
    node(select,'option',place?'Change place':'Choose saved place').value='';
    node(select,'option','Use GPS address').value='gps';
    for(const [n,p] of places.entries())node(select,'option',caption(p)).value=String(n);
    select.onchange=()=>{
     if(stamp!==generation||!select.value)return;
     const p=places[Number(select.value)];
     r.placeLabels={...r.placeLabels,[i]:p?{name:p.name,address:p.address}:'gps'};
     save();render()
    }
   })
  }
  render();resolveNames(r).then(render)
 }
 function shareCard(r,g){
  const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1200;
  const ctx=canvas.getContext('2d');ctx.fillStyle=dark()?'#1b1d1f':'#fff';ctx.fillRect(0,0,1080,1200);
  drawShape(canvas,g.lines.filter(l=>l.length>1),hue(0),true);
  ctx.fillStyle=dark()?'#fff':'#202124';
  for(const [s,y,size] of [[fmt(whole(r))+'  ·  '+minutes(r.end-r.start),870,68],[dateName(day(new Date(r.start)),{month:'long',day:'numeric',year:'numeric'})+'  ·  '+clock(r.start)+' – '+clock(r.end),964,38],['ZonePilot GPS',1110,40]]){
   ctx.font='500 '+size+'px system-ui';ctx.fillText(s,64,y,950)
  }
  const bridge=window.webkit?.messageHandlers?.shareTrack;
  if(bridge){bridge.postMessage(canvas.toDataURL('image/png').split(',')[1]);return}
  canvas.toBlob(async blob=>{
   if(!blob)return;
   const file=new File([blob],'ZonePilot.png',{type:'image/png'});
   if(navigator.canShare?.({files:[file]}))try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  })
 }
 function buttons(parent,r,g,title,fn,k){
  const box=add(parent,'jtActions');
  const share=action(box,'Share',()=>shareCard(r,g),'share','jtShare');share.disabled=!g.lines.some(l=>l.length>1);
  action(box,title,fn,k);
  if(share.disabled)node(parent,'small','No recorded GPS line is available for this trip.')
 }
 function mapView(parent,full){
  const G=window.google?.maps,lines=[],bounds=G?.LatLngBounds?new G.LatLngBounds():null;
  const wrap=add(parent,'jtCanvas'),host=add(wrap,'');host.style.cssText='position:absolute;inset:0';
  const map=G?.Map?new G.Map(host,{center:{lat:28,lng:-82},zoom:12,disableDefaultUI:true,clickableIcons:false,gestureHandling:'greedy',isFractionalZoomEnabled:true,colorScheme:dark()?'DARK':'LIGHT',renderingType:'VECTOR',headingInteractionEnabled:true,tiltInteractionEnabled:true}):null;
  if(!map)host.textContent='Map unavailable. Check your connection.';
  function fit(){if(!map||bounds.isEmpty())return;
   if(bounds.getNorthEast().equals(bounds.getSouthWest())){map.setCenter(bounds.getCenter());map.setZoom(16)}
   else map.fitBounds(bounds,full?{top:110,bottom:64,left:36,right:36}:36)
  }
  if(map){
   if(full){
    const layers=action(wrap,'',()=>{const sat=map.getMapTypeId()!=='hybrid';map.setMapTypeId(sat?'hybrid':'roadmap');layers.setAttribute('aria-pressed',String(sat))},'layers','jtFloat jtLayers');
    layers.setAttribute('aria-label','Satellite map');
   }
   action(wrap,'',fit,'fit','jtFloat jtFit').setAttribute('aria-label','Fit trips')
  }
  const circles=new Map(),key='zp.history.schoolAreas';
  let enabled=false,sites=null,disposed=false;
  function clearAreas(){
   for(const circle of circles.values())circle.setMap(null);
   circles.clear()
  }
  if(map){
   const toggle=action(wrap,'',changeAreas,null,'jtFloat');
   toggle.style.cssText='left:50%;transform:translateX(-50%);width:auto;padding:0 13px;border-radius:24px;font-size:14px;font-weight:600;white-space:nowrap;'+(full?'':'top:10px');
   toggle.setAttribute('aria-label','Show school areas (1,000 ft)');
   toggle.setAttribute('aria-live','polite');
   function refresh(){
    if(disposed||!enabled||!sites)return;
    const view=map.getBounds();if(!view)return;
    const ne=view.getNorthEast(),sw=view.getSouthWest();
    const visible=new Set();
    for(const s of sites){
     if(s.lat<sw.lat()-.003||s.lat>ne.lat()+.003||s.lon<sw.lng()-.004||s.lon>ne.lng()+.004)continue;
     visible.add(s.id)
    }
    for(const [id,circle] of circles)if(!visible.has(id)){circle.setMap(null);circles.delete(id)}
    if(visible.size>800){clearAreas();toggle.textContent='Zoom in for schools';return}
    toggle.textContent='✓ School areas';
    for(const s of sites)if(visible.has(s.id)&&!circles.has(s.id)){
     circles.set(s.id,new G.Circle({map,center:{lat:s.lat,lng:s.lon},radius:R,clickable:false,zIndex:0,
      strokeColor:'#ef534b',strokeWeight:1.5,strokeOpacity:.9,fillColor:'#EA4335',fillOpacity:.14}))
    }
   }
   function paint(){
    toggle.setAttribute('aria-pressed',String(enabled));
    toggle.style.background=enabled?'#ffd438':'var(--paper)';
    toggle.style.color=enabled?'#202124':'inherit';
    toggle.textContent=enabled?'Loading schools…':'School areas';
    if(!enabled){clearAreas();return}
    if(sites){refresh();return}
    loadSchools().then(list=>{
     if(disposed||!enabled)return;
     sites=list;refresh()
    },()=>{
     if(disposed||!enabled)return;
     enabled=false;paint();toggle.textContent='Retry schools'
    })
   }
   function changeAreas(){
    enabled=!enabled;
    try{localStorage.setItem(key,enabled?'1':'0')}catch{}
    paint()
   }
   const preference=()=>{try{return localStorage.getItem(key)}catch{return null}};
   enabled=(preference()??(schoolOption.checked?'1':'0'))==='1';
   map.addListener('idle',refresh);paint()
  }
  release=()=>{disposed=true;clearAreas();for(const l of lines)l.setMap(null);if(map)G.event.clearInstanceListeners(map)};
  function draw(g,color,solo,click){
   if(!map)return;
   for(const p of g.points)bounds.extend(p);
   for(const path of g.lines)if(path.length>1){
    const l=new G.Polyline({map,path,zIndex:2,strokeColor:color,strokeWeight:5,clickable:!!click});
    if(click)l.addListener('click',click);lines.push(l)
   }
   if(solo){
    if(g.start)lines.push(new G.Marker({map,position:g.start,title:'Start',icon:{path:G.SymbolPath.CIRCLE,scale:8,strokeWeight:4,strokeColor:'#222',fillColor:'#fff',fillOpacity:1}}));
    if(g.end)lines.push(new G.Marker({map,position:g.end,title:'End'}))
   }
  }
  return {draw,fit}
 }
 async function journeyDetail(r,back){
  page('Trip details',back);const stamp=generation,body=add(journey,'jtScroll'),card=add(body,'jtCard'),map=mapView(card,false);
  const block=add(card,'jtTotals'),row=add(block,'jtLine');add(row,'jtMiles',fmt(whole(r)));node(row,'small','ZonePilot GPS');
  node(block,'small',dateName(day(new Date(r.start)))+' · '+clock(r.start));
  const metrics=add(block,'jtMetrics'),dt=r.end-r.start;
  function metric(name,value){const n=add(metrics,'');node(n,'small',name);return node(n,'span',value)}
  metric('Time',minutes(dt));metric('Average',dt>0?(whole(r)*2236.936/dt).toFixed(1)+' mph':'—');
  const high=metric('Top speed','—');stops(body,r);
  const g=await geometry(r);if(stamp!==generation)return;
  if(Number.isFinite(g.high))high.textContent=(g.high*2.236936).toFixed(1)+' mph';
  const open=()=>journeyMap([{r,k:day(new Date(r.start)),m:whole(r)}],'',()=>journeyDetail(r,back),true);
  map.draw(g,hue(0),true,open);map.fit();
  buttons(body,r,g,'Open map',open,'map');
  node(body,'small','The shared picture shows the route, date and time.');
  if(r.gap)node(body,'small','GPS gaps are excluded.');
  if(Object.keys(r.parts).length>1)node(body,'small','Full trip across dates.');
  const old=el('zpRanges')?.lastElementChild;
  if(old)action(body,'More track tools',()=>{closeJourney();old.click()},null,'jtLink')
 }
 async function journeyMap(rows,title,back,fromDetails=false){
  page('Trip map');journey.classList.add('jtWide');const stamp=generation;
  const map=mapView(journey,true),sheet=add(journey,'jtSheet');
  action(journey,'',back,'back','jtFloat').setAttribute('aria-label','Back');
  const trips=[...new Set(rows.map(v=>v.r))],solo=trips.length===1,r=trips[0];
  const perTrip=new Map();for(const v of rows)perTrip.set(v.r,(perTrip.get(v.r)||0)+v.m);
  const sum=rows.reduce((n,v)=>n+v.m,0);
  const total=add(sheet,'jtLine');add(total,'jtMiles',fmt(solo?whole(r):sum));
  const dates=rows.map(v=>v.k).sort(),startTime=+new Date(dates[0]+'T00:00'),lastDay=new Date(dates.at(-1)+'T00:00');lastDay.setDate(lastDay.getDate()+1);
  const elapsed=t=>solo?t.end-t.start:Math.max(0,Math.min(+lastDay,t.end)-Math.max(startTime,t.start));
  const ms=trips.reduce((n,t)=>n+elapsed(t),0);
  node(total,'small',(solo?'':countName(trips.length)+' · ')+minutes(ms));
  node(sheet,'small',solo?dateName(day(new Date(r.start))):title);
  const note=node(sheet,'small','Loading GPS tracks…');
  if(solo)stops(sheet,r);
  let missing=0;
  const oldRelease=release;
  const lazyNames=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){
   lazyNames.unobserve(e.target);const trip=trips[Number(e.target.dataset.index)];
   if(trip&&generation===stamp)resolveNames(trip).then(pair=>{if(stamp===generation)e.target.textContent=pair.join(' to ')})
  }},{root:sheet,rootMargin:'80px'});
  release=()=>{lazyNames.disconnect();oldRelease()};
  for(const [i,trip] of trips.entries()){
   const open=fromDetails?back:()=>journeyDetail(trip,()=>journeyMap(rows,title,back));
   const color=hue(i);
   if(!solo){
    const row=action(sheet,'',open,null,'jtLine');add(row,'jtKey').style.background=color;
    const info=add(row,'jtInfo'),name=node(info,'div',names(trip).join(' to '));
    node(info,'small',(rows[0].k!==rows.at(-1).k?dateName(day(new Date(trip.start)),{month:'short',day:'numeric'})+' · ':'')+clock(trip.start)+' · '+minutes(elapsed(trip)));
    node(row,'b',fmt(perTrip.get(trip)));
    if(i<6)resolveNames(trip).then(pair=>{if(stamp===generation)name.textContent=pair.join(' to ')});else {name.dataset.index=i;lazyNames.observe(name)}
   }
   const g=await geometry(trip);if(stamp!==generation)return;
   map.draw(g,color,solo,open);
   if(!g.lines.some(l=>l.length>1))missing++;
   if(solo)buttons(sheet,r,g,'Details',fromDetails?back:open,'list');
  }
  note.textContent=missing&&!solo?missing+' without GPS lines':trips.some(t=>Object.keys(t.parts).length>1)?'Map shows complete trips across dates.':'';
  note.hidden=!note.textContent;
  requestAnimationFrame(()=>{if(stamp===generation)map.fit()})
 }
const cal=el('dateTools');
 function toggleCal(open){cal.hidden=!open;el('datePick').setAttribute('aria-expanded',String(open))}
 el('datePick').onclick=()=>toggleCal(cal.hidden);
 function selectDay(k){month=new Date(k.slice(0,7)+'-01T12:00:00');from.value=to.value=k;toggleCal(false);render();el('ledger').scrollTop=0}
 el('goToday').onclick=()=>selectDay(day(new Date()));
 for(const [id,step] of [['dayBack',-1],['dayNext',1]])el(id).onclick=()=>{
  const d=new Date((step<0?from.value:to.value)+'T12:00:00');if(isNaN(d))return;
  const kind=periodName();
  if(kind==='Month')return showMonth(new Date(d.getFullYear(),d.getMonth()+step,1));
  if(kind==='Year'){const y=d.getFullYear()+step;from.value=y+'-01-01';to.value=y+'-12-31';return from.onchange()}
  if(kind==='Week'){const a=new Date(from.value+'T12:00');a.setDate(a.getDate()+7*step);from.value=day(a);a.setDate(a.getDate()+6);to.value=day(a);return from.onchange()}
  d.setDate(d.getDate()+step);selectDay(day(d))
 };
 function render(){
  const pretty=v=>v?new Date(v+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'Select date';
  el('fromText').textContent=pretty(from.value);el('toText').textContent=pretty(to.value);
  const grid=el('days'),list=el('tripList'),totals={};grid.replaceChildren();list.replaceChildren();
  let count=0,sum=0;
  const ok=from.value&&to.value&&from.value<=to.value;

  const daily=from.value===to.value&&ok,visible=[],endpoint=endpoints();
  el('datePick').textContent=!ok?'Select dates':daily?(from.value===day(new Date())?'Today':pretty(from.value)):pretty(from.value)+' – '+pretty(to.value);
  el('totalLabel').textContent=daily?'Day total':'Period total';
  for(const r of log){
   // Keep legacy records intact. Suppress only trips below the display precision.
   if(Object.values(r.parts).reduce((n,v)=>n+(Number.isFinite(v)&&v>0?v:0),0)<8.04672)continue;
   for(const [k,m] of Object.entries(r.parts)){
    if(!Number.isFinite(m)||m<=0)continue;
    totals[k]=(totals[k]||0)+m;
    if(ok&&k>=from.value&&k<=to.value){visible.push({r,k,m});sum+=m}
   }
  }
  count=new Set(visible.map(v=>v.r)).size;
  visible.sort((a,b)=>b.k.localeCompare(a.k)||a.r.start-b.r.start);
  journeyHome(visible,daily);
  let prev='',index=0;
  for(const {r,k,m} of daily?visible:[]){
   if(k!==prev){
    index=0;prev=k;
    if(!daily){const dateRow=node(list,'div','');dateRow.className='line tlDay';node(dateRow,'b',pretty(k));node(dateRow,'b',fmt(totals[k]))}
   }
   const row=node(list,'article',''),head=node(row,'div','');head.className='line tlHead';
   const number=++index,open=node(head,'button','Trip '+number);
   open.className='openTrack';open.setAttribute('aria-label','View map for trip '+number);open.setAttribute('aria-haspopup','dialog');
   row.onclick=e=>{if(!e.target.closest('button')||open.contains(e.target))journeyDetail(r,closeJourney)};
   node(head,'strong',fmt(m));
   const more=node(head,'button','•••');more.setAttribute('aria-label','Options for trip '+index);more.setAttribute('aria-expanded','false');
   endpoint(row,'depart',r.start,r.startPoint||r.origin,r.origin,r);
   endpoint(row,'arrive',r.end,r.stop,r.arrived?r.goal:'',r);
   if(Object.keys(r.parts).length>1)node(row,'small','Overnight trip · mileage for this day only');
   if(r.gap)node(row,'small','GPS gap excluded');
   const actions=node(row,'div','');actions.className='tlActions';actions.hidden=true;
   const del=node(actions,'button','Delete trip');
   more.onclick=()=>{actions.hidden=!actions.hidden;more.setAttribute('aria-expanded',String(!actions.hidden));del.textContent='Delete trip'};
   del.onclick=async()=>{if(del.textContent==='Delete trip'){del.textContent='Confirm delete';return}if(trip===r)trip=last=null;const id=uid,next=log.filter(v=>v!==r);
    try{localStorage.setItem(key(),JSON.stringify({enabled:rec.checked,log:next}))}catch{el('issue').textContent='Unable to delete trip.';return}
    log=next;render();
    if(r.sampleCount)try{await sampleStore(id,r.token,'delete')}catch{el('issue').textContent='Could not remove stored GPS points.'}};
  }
  el('miles').textContent=ok?fmt(sum):'—';el('numTrips').textContent=ok?(count?count+(count===1?' trip':' trips'):'No trips recorded'):'Check dates';
  if(!ok)node(list,'small','Choose an end date on or after the start date.');
  el('monthName').textContent=month.toLocaleString('en-US',{month:'long',year:'numeric'});
  for(const s of ['Su','Mo','Tu','We','Th','Fr','Sa'])node(grid,'span',s);
  for(let i=0;i<month.getDay();i++)node(grid,'span','');
  for(let d=new Date(month);d.getMonth()===month.getMonth();d.setDate(d.getDate()+1)){
   const k=day(d),btn=node(grid,'button',d.getDate());
   if(k in totals){btn.className='hasTrip';const miles=totals[k]/1609.344;node(btn,'small',miles>=1000?'999+':miles.toFixed(miles>=100?0:miles>=10?1:2))}
   if(k===day(new Date()))btn.classList.add('today');
   if(k===from.value&&k===to.value)btn.classList.add('chosen');
   btn.setAttribute('aria-label',k+' '+fmt(totals[k]||0));
   btn.onclick=()=>selectDay(k)
  }
 }
 function showMonth(d){month=new Date(d.getFullYear(),d.getMonth(),1);from.value=day(month);to.value=day(new Date(month.getFullYear(),month.getMonth()+1,0));render()}
 el('prevM').onclick=()=>showMonth(new Date(month.getFullYear(),month.getMonth()-1,1));
 el('nextM').onclick=()=>showMonth(new Date(month.getFullYear(),month.getMonth()+1,1));
 el('fullMonth').onclick=el('monthName').onclick=()=>{toggleCal(false);showMonth(month)};
 el('thisMonth').onclick=()=>showMonth(new Date());
 from.onchange=to.onchange=()=>{if(from.value){const d=new Date(from.value+'T12:00:00');month=new Date(d.getFullYear(),d.getMonth(),1)}render()};
 const google=!!(window.zonePilotGoogle&&nativeMenu),login=el('loginScroll'),ledger=el('ledger'),change=el('switchUser');
 dlg.classList.toggle('iosProfile',!!nativeMenu||/iPhone|iPod/.test(navigator.userAgent));
 let guestChosen=false;
 function display(signIn){
  login.hidden=!signIn;ledger.hidden=signIn;
  el('mileageTitle').hidden=signIn;
  dlg.classList.toggle('loginOpen',signIn);
  login.scrollTop=ledger.scrollTop=0;
  change.hidden=!google;change.textContent=uid==='guest'?'Sign in':'Sign out';
  dlg.setAttribute('aria-label',signIn?'Sign in to ZonePilot GPS':'My mileage');
  if(!signIn)selectDay(day(new Date()));
  const feedback=el('issue');
  if(signIn)auth.after(feedback);else el('identity').after(feedback);
  dlg.scrollTop=0
 }
 el('myTrips').onclick=()=>{panel(false);if(window.zonePilotScreens&&google&&uid==='guest'&&!guestChosen){pilotScreen('login');return}display(google&&uid==='guest'&&!guestChosen);dlg.showModal();sendTrack('sync');login.scrollTop=ledger.scrollTop=dlg.scrollTop=0};
 dlg.addEventListener('close',()=>{closeTrack();epoch++;watching?.disconnect();pending.clear()});el('doneTrips').onclick=()=>dlg.close();
 el('guestTrips').onclick=()=>{guestChosen=true;syncRecorder();if(!fault)el('issue').textContent='';display(false)};
 function applySwitch(){
  if(!tracker){if(!rec.checked)finish();save();return}
  try{localStorage.setItem(enabledKey(),rec.checked?'on':'off')}catch{if(rec.checked){fail();return}}
  sendTrack(rec.checked?'manual':'stop')
 };
 rec.onchange=()=>{
  if(rec.checked&&window.zonePilotScreens&&tracker){rec.checked=false;pilotScreen('consent');return}
  applySwitch()
 };
 if(window.zonePilotScreens){
  window.pilotRecord=()=>{if(!rec.disabled&&!rec.checked){rec.checked=true;applySwitch()}};
  window.pilotGuest=()=>{guestChosen=true;el('myTrips').click()};
  window.pilotErase=async id=>{
   if(id!==uid||tracking||trackMode||rec.checked)throw Error('Stop recording first');
   const storageKey=key();
   await new Promise((resolve,reject)=>{
    const request=indexedDB.open('zonepilot.gps.samples',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('tracks');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
     const db=request.result;
     try{
      const tx=db.transaction('tracks','readwrite');
      tx.onabort=()=>reject(tx.error);tx.oncomplete=()=>resolve();
      const c=tx.objectStore('tracks').openCursor(IDBKeyRange.bound([id],[id,[]]));
      c.onsuccess=()=>{if(c.result){c.result.delete();c.result.continue()}}
     }catch(e){reject(e)}finally{db.close()}
    }
   });
   if(id!==uid)throw Error('Account changed');
   localStorage.removeItem(storageKey);localStorage.removeItem(enabledKey());
   closeTrack();dlg.close();epoch++;pending.clear();watching?.disconnect();log=[];render();
   return true
  }
 }
 window.addEventListener('pagehide',finish);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&trip){if(trip.end){save();split=true}last=null}});
 load();
 if(google){
  auth.onclick=()=>{el('issue').textContent='';nativeMenu.postMessage('googleSignIn')};
  change.onclick=()=>{if(uid==='guest'){guestChosen=false;if(window.zonePilotScreens){dlg.close();pilotScreen('login')}else display(true)}else nativeMenu.postMessage('googleSignOut')};
  window.zonePilotAccount=(id,email,error,initials,provider='google',reveal=false)=>{
   const nextProfile=id?provider+'.'+id:'guest';
   if(error){el('issue').textContent=error;return}
   closeJourney();closeTrack();pending.clear();watching?.disconnect();epoch++;finish();if(trackMode&&uid!==nextProfile)sendTrack('stop');uid=nextProfile;guestChosen=false;load();
   const profile=el('myTrips'),badge=el('accountBadge');
   const parts=String(email||'').split('@')[0].split('+')[0].match(/[\p{L}\p{N}]+/gu)||[];
   const fallback=parts.length>1?Array.from(parts[0])[0]+Array.from(parts.at(-1))[0]:Array.from(parts[0]||'G')[0];
   const letters=id?Array.from((initials||fallback).toUpperCase()).slice(0,2).join(''):'';
   profile.classList.toggle('signedIn',!!id);
   profile.dataset.initials=badge.textContent=letters;
   profile.setAttribute('aria-label',id?'Account and mileage, signed in as '+letters:'Account and mileage');
   badge.hidden=!id;
   el('accountName').textContent=id?email:'Guest on this device';
   display(!id);if(id)syncRecorder();else sendTrack('sync');
   if(window.zonePilotScreens){if(!id&&dlg.open)dlg.close();if(id&&reveal&&!dlg.open)el('myTrips').click()}
  };
  nativeMenu.postMessage('googleRestore')
 }
 if(!google)syncRecorder();
 return {begin,sample,finish(){sendTrack('exit');finish()}}
})();

invalidate();

document.body.classList.add('appReady');centerMe(true)
}
start().catch(e=>{document.getElementById('st').className='status err';document.getElementById('st').textContent='Map unavailable. '+e.message})
