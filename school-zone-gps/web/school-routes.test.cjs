const assert=require('node:assert/strict'),fs=require('node:fs');
const js=fs.readFileSync(__dirname+'/navigation.js','utf8');
const data=require('../fl-nces-2526-2324.json');
const schools=['public','private'].flatMap(type=>data[type].map(([id,name,lat,lon])=>({id:type+id,name,lat,lon})));
function block(a,b){const i=js.indexOf(a),j=js.indexOf(b,i);assert(i>=0&&j>i);return js.slice(i,j)}
const source=block('const boundary=',"const geo=")+block('function retracesRoad','async function offerRoutes');
const pos=([lon,lat])=>({lon,lat});
function engine(list,network){
 const services=network?block('async function preferredRoads','async function route(')+
 'function roadPreferences(){return {auto:{use_tolls:0}}} function route(a,b,w,alts,d){return preferredRoads([a,...w,b],alts,null,d)}':
 'function roadPreferences(){return null}';
 return new Function('schools','j','route','preferredRoads','progress','setTimeout',services+source+';return {plan,check,near,dist,alternateDescription}')(
 list,...(network?[async(url,opt,ms)=>{
 const res=await fetch('http://127.0.0.1:8002/route',{...opt,signal:AbortSignal.timeout(Math.max(1,ms))});
 if(!res.ok)throw Error('Valhalla '+res.status+' '+(await res.text()).slice(0,150));return res.json()
 },null,null]:[null,...list.services]),()=>{},f=>f())
}
async function roads(){
 const {plan,near,dist,check}=engine(schools,true);
 const starts=[[-82.45714,27.95054],[-82.45951,27.95785],[-82.43553,27.97048],[-82.35937,27.938],[-82.3301,28.163],[-82.37688,28.2072],[-82.38154,28.14118],[-82.35412,28.08576],[-82.35155,28.03251],[-82.40878,28.14656],[-82.45124,27.96239],[-82.43064,27.96024],[-82.42422,27.95437],[-82.2927,27.92309]].filter(p=>!near(p)).slice(0,10);
 const ends=[[-82.535,27.946],[-82.45122,27.97082],[-82.23636,27.92317],[-82.35232,28.16266],[-82.459,27.982]];
 let complete=0,partial=0,failed=0;
 assert.equal(starts.length,10);
 for(const a of starts)for(const b of ends){
  try{
   const r=await plan(pos(a),pos(b),true,()=>true,[]);
   const line=r.geometry.coordinates,gap=dist(line.at(-1),b);
   assert.equal(check(r).length,0);assert(r.strict&&dist(a,line[0])<=120&&gap<=(r.partial?3000:120));
   r.partial?partial++:complete++;
   console.log(a,b,r.partial?'alternate':'full',Math.round(gap))
  }catch(e){failed++;console.log('FAIL',a,b,e.message)}
 }
 console.log({complete,partial,failed});assert.equal(failed,0)
}
if(process.argv.includes('--roads'))roads().catch(e=>{console.error(e);process.exitCode=1})
