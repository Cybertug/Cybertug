function routeChoices(candidates,allowed){
 const choices=[], shapes=[];
 for(const r of candidates.filter(r=>r && Number.isFinite(r.duration)&&r.duration>0&&Number.isFinite(r.distance)&&r.distance>0&&r.geometry?.coordinates?.length>1).sort((a,b)=>a.duration-b.duration||a.distance-b.distance)){
  const pts=r.geometry.coordinates;
  if(!pts.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]))||!allowed(r))continue;
  const scale=Math.cos(pts[0][1]*Math.PI/180);
  const meters=(a,b)=>111195*Math.hypot((a[0]-b[0])*scale,a[1]-b[1]);
  let length=0;
  const at=pts.map((p,i)=>i?(length+=meters(p,pts[i-1])):0);
  if(!length)continue;
  let j=1;
  const shape=Array.from({length:39},(_,i)=>{
   const d=length*(i+1)/40;
   while(j<at.length-1&&at[j]<d)j++;
   const t=(d-at[j-1])/(at[j]-at[j-1]||1);
   return [0,1].map(k=>pts[j-1][k]+t*(pts[j][k]-pts[j-1][k]));
  });
  if(shapes.some(other=>shape.every((p,i)=>meters(p,other[i])<Math.min(90,Math.max(12,length*.01)))))continue;
  choices.push(r);shapes.push(shape);
  if(choices.length===3)break;
 }
 return choices;
}

function showRouteChoices(host,routes,onChoose){
 host.replaceChildren();
 host.hidden=routes.length<2;
 if(host.hidden){host.style.display='none';return;}
 host.setAttribute('role','group');
 host.setAttribute('aria-label','Compare estimated driving times and distances');
 host.style.cssText='display:grid;grid-template-columns:repeat('+routes.length+',minmax(0,1fr));gap:6px;padding:0 0 10px;grid-column:1/-1';
 const shortest=Math.min(...routes.map(r=>r.distance));
 const buttons=routes.map((r,i)=>{
  const button=document.createElement('button');
  button.type='button';
  button.style.cssText='position:static;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:8px 1px;min-width:0;width:100%;height:auto;border-radius:14px;border:1px solid currentColor;background:transparent;color:inherit;font:inherit;cursor:pointer';
  const mins=Math.max(1,Math.round(r.duration/60));
  const title=i===0?'Fastest':r.distance===shortest&&shortest<routes[0].distance?'Shortest':'Route '+(i+1);
  for(const [value,size] of [[title,12],[mins+' min',17],[(r.distance/1609.344).toFixed(1)+' mi',14]]){
   const line=document.createElement('span');
   line.textContent=value;
   line.style.cssText='font-size:'+size+'px;line-height:1.2;color:inherit;font-weight:'+(size===17?700:500);
   button.append(line);
  }
  button.onclick=()=>{if(onChoose(r,i)!==false)mark(i)};
  host.append(button);
  return button;
 });
 function mark(index){
  buttons.forEach((btn,i)=>{
   btn.setAttribute('aria-pressed',String(i===index));
   btn.style.background=i===index?'#ffd438':'transparent';
   btn.style.color=i===index?'#16212c':'inherit';
   btn.style.borderColor=i===index?'#ffd438':'#82909f';
  });
 }
 mark(0);
}

module.exports={routeChoices,showRouteChoices};
