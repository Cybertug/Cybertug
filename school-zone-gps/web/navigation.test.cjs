const assert=require('node:assert/strict');
const js=require('node:fs').readFileSync('../web/navigation.js','utf8');
new Function(js);
const block=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b,js.indexOf(a)));
const window={L:{},__navFollowing:true},innerHeight=800,events=[],performance={now:()=>now};
let now=0,frame,manualView=false,nav=null,coursePin=null,h=0,zoom=16,tilt=0;
const requestAnimationFrame=f=>{assert(!frame);frame=f;return 1},cancelAnimationFrame=()=>frame=null;
const gm={getZoom:()=>zoom,getTilt:()=>tilt,getHeading:()=>h,getRenderingType:()=>'VECTOR',moveCamera:f=>{zoom=f.zoom??zoom;tilt=f.tilt??tilt;h=f.heading??h;events[0][1]()}};
const G={Marker:class{getIcon(){return this.icon}setIcon(i){this.icon=i}setPosition(p){this.p=p}}};
eval(block('function arrow(course','  window.__enterNavVisual'));
const fix=window.__updateNavCamera;
fix(28,-82,359,15);assert(zoom>17.5&&zoom<17.6&&tilt===62);
let frames=0;now=1000;
for(const gap of [1000,1400,750,1800,1000]){
 fix(28+now/1e7,-82,1,15);
 for(let t=16;t<gap;t+=16){
  const y=nav.p.lat,f=frame;frame=null;f(now+t);
  assert(nav.p.lat>y);assert(h<=2||h>=358);frames++
 }
 now+=gap
}
manualView=true;frame(now+1100);assert(!frame);
manualView=false;fix(28.001,-82,1,20);assert.equal(nav.p.lat,28.001);
const path=[];path.getLength=()=>path.length;
window.google={maps:{LatLng:class{constructor(lat,lng){this.lat=lat;this.lng=lng}}}};
const r={geometry:{coordinates:[[0,0],[1,0],[2,0],[3,0]]}},progressLines=[{path}],progressRoute=r;
let progressIndex=1;
const segment=(x,a,b,q)=>q.push(...x),syncRoadSigns=()=>{};
const run=eval('('+block('function roadProgress(','function drawRoute(')+')');
for(const x of [.1,.3,1.4,2.4])run(r,Math.ceil(x),[x,0],0,4);
assert.deepEqual(path.map(p=>p.lng),[0,1,2,2.4]);
console.log('Camera frames',frames);
{
 const view=new Function(block('function turnSymbol(','let upcomingView;')+'return turnView')();
 const cmd={action:'Turn right onto Oak Preserve Boulevard',turn:'right',end:275};
 const data={points:[[0,0,0,0,0,0,0,0,0]],commands:[cmd,{turn:'left',end:310}],meters:2000,startRoad:'Oak Glade Avenue'};
 const v={i:0,m:1998,next:273,cmd};
 assert.deepEqual(view(data,v),{title:'',label:'Start on Oak Glade Ave',symbol:'↑',then:'↱'});
 v.m=1800;v.next=75;
 assert.deepEqual(view(data,v),{label:'Oak Preserve Blvd',symbol:'↱',then:'↰'});
 data.commands[1].end=800;assert.equal(view(data,v).then,'');
 data.commands.pop();assert.equal(view(data,v).then,'');
 console.log('Departure, turn, close and distant second maneuvers passed')
}
{
 const stabilize=new Function(block('const dist=(a,b)=>','const areas=boundary')+
  'let anchorFix,lastCourse;const map={};'+block('function guidanceFix(','async function position(')+';return guidanceFix')();
 const street=[[0,0],[.002,0],[.002,-.002]];
 let t=0;
 const fix=(x,y,speed,heading,i=1,c=street)=>stabilize({coords:{speed,heading,accuracy:6},timestamp:t+=1000},[x/111195,y/111195],c,i,Math.abs(y));
 const initial=fix(218,0,6,90);
 for(let i=0;i<90;i++){
  const stopped=fix(i%2?211:225,i%2?3:-4,i%3===0?null:0,i%2?270:0,i%2?1:2);
  assert.equal(stopped.course,90);assert.equal(stopped.idx,1);
  assert.deepEqual(stopped.point,initial.point)
 }
 assert.equal(fix(220,0,1.7,260).course,90);
 assert.equal(fix(218,0,0,null).course,90);
 assert.equal(fix(222,-7,5,180,2).course,180);
 const changed=[[0,0],[0,.002]];
 assert.equal(fix(0,0,0,232,1,changed).course,0);
 assert.equal(fix(0,25,null,null,1,changed).point[1],0);
 assert(fix(0,31,null,null,1,changed).point[1]>0);
 console.log('Stop, drift, restart and new route passed')
}

{
 const verify=new Function('assert', 'return (async()=>{'+block('const dist=(a,b)=>','const areas=boundary')+
 block('function remainingHits(','async function plan(')+block('let repairTimer;', 'new ResizeObserver(')+block('function rejoinPoints(', "$('navBtn').onclick=")+`
 const xy=p=>[p.lon,p.lat],pos=c=>({lon:c[0],lat:c[1]});
 const origin=[-82,28],hit=[{s:pos([-82.001,28])}],check=r=>r.hits||[],near=()=>false;
 const c=[origin,[-81.99,28],[-81.97,28],[-81.96,28]], make=coordinates=>({geometry:{coordinates},legs:[1,2,3].map(()=>({steps:[{}]})),strict:true});
 assert.equal(remainingHits(make(c),origin,hit).length,0);
 assert.equal(remainingHits(make([...c,origin]),origin,hit).length,1);
 assert.equal(remainingHits(make([origin,[-82.001,28],...c]),origin,hit).length,1);
 let AR=make(c),activeOrigin=pos(origin),navGoal=pos(c.at(-1)),version=1,tracking=true,rerouting=false,nextAttempt=0,rerouteToken=0;
 let mode=0,updates=0,carPosition={},lastPosition={coords:{accuracy:5}},recentFix={timestamp:Date.now()};
 const timers=new Set(),setTimeout=f=>{timers.add(f);return f},clearTimeout=f=>timers.delete(f),document={hidden:false};
 const plan=async()=>{throw Error('no direct route')},route=async()=>[mode?{...make(c),hits:[{s:pos(c[1])}]}:make(c)];
 const overshootsWestshore=()=>false,retracesRoad=()=>false,roadProgress=()=>{},navState=()=>{},instruction=()=>{},show=r=>{AR=r;updates++};
 await recalculate(1,1);assert.equal(updates,1);assert(!rerouting);
 mode=1;await recalculate(1,1);assert.equal(updates,1);assert.equal(timers.size,1);
 mode=0;nextAttempt=0;await [...timers][0]();assert.equal(updates,2);
 const pending=recalculate(1,1);cancelRepair();await pending;assert.equal(updates,2);
 assert.equal(timers.size,0)
 })()`);
 verify(assert).then(()=>console.log('School exit, rejoin, retry and cancellation passed')).catch(e=>{console.log(String(e));throw e})
}

{
 const nearRoad=new Function(block('const dist=(a,b)=>','const areas=boundary')+'const xy=s=>[s.lon,s.lat];'+block('function nearPreviewRoad(','function drawFloridaSchools(')+'return nearPreviewRoad')();
 const road=[[-82.4,28],[-82.4,28.1]];
 assert(nearRoad({lon:-82.395,lat:28.05},road));
 assert(!nearRoad({lon:-82.38,lat:28.05},road));
 const layout=new Function('innerWidth','innerHeight','tripEnds','$',block('function previewPadding(','function focusPreview(')+'return previewPadding()');
 for(const [w,h] of [[402,874],[375,667],[320,568],[874,402],[768,1024]]){
  const pad=layout(w,h,{getBoundingClientRect:()=>({bottom:164})},()=>({clientHeight:h-34,getBoundingClientRect:()=>({top:h*.55})}));
  assert(pad.left+pad.right<w-120);assert(pad.top+pad.bottom<h-34-70)
 }
 console.log('Route corridor and five preview sizes passed')
}

{
 const match=new Function(block('const dist=(a,b)=>','const areas=boundary')+block('function routeReportMatch(','function installReports(')+'return routeReportMatch')();
 const path=[[-82,28],[-82,28.01],[-82,28.02]];
 const incident={lon:-82.0002,lat:28.005};
 assert(match(path,incident,1,null)>500);
 assert.equal(match(path,incident,2,path[1]),null);
 assert.equal(match(path,incident,1,[-82,28.007]),null);
 assert.equal(match(path,{...incident,lon:-82.002},1,null),null);
 assert(match(path,incident,1,[-82,28.004])<120);
 console.log('Incident approach, passed and unrelated roads passed')
}

{
 const make=block(' function mapView(',' async function journeyDetail');
 const storage=new Map(),schoolOption={checked:false};
 const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
 let release,opts,idle,button,active=0,lon=-82,fail=false;
 const loadSchools=async()=>{if(fail)throw Error();return [{id:1,lat:28,lon:-82},{id:2,lat:28,lon:-80}]};
 const G={Map:class{constructor(h,o){opts=o}addListener(k,f){idle=f}getBounds(){return {getNorthEast:()=>({lat:()=>29,lng:()=>lon+.1}),getSouthWest:()=>({lat:()=>27,lng:()=>lon-.1})}}},
 LatLngBounds:class{},Circle:class{constructor(o){assert.equal(o.radius,304.8);assert.equal(o.clickable,false);active++}setMap(){active--}},event:{clearInstanceListeners(){}}};
 const window={google:{maps:G}},R=304.8,add=()=>({style:{}}),dark=()=>false;
 function action(w,t,onclick,k){const b={style:{},onclick,setAttribute(k,v){this[k]=v}};if(!k)button=b;return b}
 const mapView=eval('('+make+')');
 (async()=>{
 mapView({},false);assert.equal(opts.gestureHandling,'greedy');assert.equal(button['aria-pressed'],'false');
 button.onclick();await Promise.resolve();assert.equal(active,1);idle();assert.equal(active,1);
 lon=-81;idle();assert.equal(active,0);lon=-80;idle();assert.equal(active,1);release();assert.equal(active,0);
 mapView({},true);await Promise.resolve();assert.equal(active,1);button.onclick();assert.equal(active,0);assert(!schoolOption.checked);
 release();mapView({},false);fail=true;button.onclick();await Promise.resolve();assert.equal(button.textContent,'Retry schools');
 fail=false;button.onclick();release();await Promise.resolve();assert.equal(active,0);
 console.log('Trip zoom, school areas, viewport, persistence, retry and cleanup passed')
 })()
}
