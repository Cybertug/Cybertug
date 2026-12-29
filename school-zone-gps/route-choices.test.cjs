const assert=require('node:assert/strict');
const {routeChoices,showRouteChoices}=require('./route-choices.cjs');
const route=(duration,y,distance=5200)=>({duration,distance,geometry:{coordinates:[[0,0],[0.02,y],[0.04,0]]}});
const all=[route(600,0,4800),route(480,.01),route(110,.02),route(390,.03),route(610,.00001),route(890,.04)];
const visible=routeChoices(all,r=>r.duration!==110);
assert.deepEqual(visible.map(r=>r.duration),[390,480,600]);
assert.equal(routeChoices(all,()=>false).length,0);
assert.equal(routeChoices([all[0],all[4]],()=>true).length,1);
class Element {
 style={}; children=[];
 setAttribute(key,val){this[key]=val}
 append(child){this.children.push(child)}
 replaceChildren(){this.children=[]}
}
global.document={createElement:()=>new Element()};
const host=new Element();
let selected;
showRouteChoices(host,visible,r=>selected=r);
assert.equal(host.children.length,3);
assert.equal(host.children[2].children[0].textContent,'Shortest');
assert.equal(host.children[2].children[1].textContent,'10 min');
assert.equal(host.children[2].children[2].textContent,'3.0 mi');
host.children[2].onclick();
assert.equal(selected,all[0]);
assert.equal(host.children[0]['aria-pressed'],'false');
assert.equal(host.children[2]['aria-pressed'],'true');
showRouteChoices(host,[],()=>{});
assert.equal(host.hidden,true);
assert.equal(host.children.length,0);
