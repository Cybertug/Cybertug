import SwiftUI
import Contacts
import ContactsUI

struct PlaceContactPicker: UIViewControllerRepresentable {
    let completion: (String, String) -> Void
    func makeCoordinator() -> Delegate { Delegate(completion) }
    func makeUIViewController(context: Context) -> CNContactPickerViewController {
        let picker = CNContactPickerViewController()
        picker.displayedPropertyKeys = [CNContactPostalAddressesKey]
        picker.predicateForEnablingContact = NSPredicate(format: "postalAddresses.@count > 0")
        picker.predicateForSelectionOfContact = NSPredicate(value: false)
        picker.predicateForSelectionOfProperty = NSPredicate(format:"key == %@", CNContactPostalAddressesKey)
        picker.delegate = context.coordinator
        return picker
    }
    func updateUIViewController(_ picker: CNContactPickerViewController, context: Context) {}
    final class Delegate: NSObject, CNContactPickerDelegate {
        let done: (String, String) -> Void
        init(_ done: @escaping (String, String) -> Void) { self.done = done }
        func contactPickerDidCancel(_ picker: CNContactPickerViewController) { done("", "") }
        func contactPicker(_ picker: CNContactPickerViewController, didSelect property: CNContactProperty) {
            guard let address = property.value as? CNPostalAddress else { done("", ""); return }
            let name = CNContactFormatter.string(from: property.contact, style:.fullName) ?? ""
            let street = CNPostalAddressFormatter.string(from: address, style:.mailingAddress)
                .components(separatedBy:.newlines).filter { !$0.isEmpty }.joined(separator:", ")
            done(name,street)
        }
    }
}

enum PilotPlaces {
    static let script = #"""
(()=>{
if(location.hostname!=='school-zone-gps.luciano-barrios.workers.dev')return;
const $=id=>document.getElementById(id),input=$('d'),avoid=$('avoid');
if(!input||!avoid)return;
const add=(p,t,s,c)=>{const n=document.createElement(t);if(s)n.textContent=s;if(c)n.className=c;p.append(n);return n};
function btn(p,s,fn,c){const b=add(p,'button',s,c);b.type='button';b.onclick=fn;return b}
const style=add(document.head,'style');
style.textContent=`
#zpBook,.zpPane,.zpQuick{--bg:#fff;--fg:#172536;--mut:#536274;--soft:#eef3f7;--acc:#006e78;box-sizing:border-box;color:var(--fg);background:var(--bg);font:15px -apple-system,system-ui}
[data-theme=dark] :is(#zpBook,.zpPane,.zpQuick){--bg:#182333;--fg:#f5f8fd;--soft:#263548;--mut:#c0cad8;--acc:#ffd438;color-scheme:dark}
#zpBook{position:fixed;top:calc(var(--top,0px) + 138px);right:16px;z-index:804;border:0;border-radius:16px;box-shadow:0 3px 14px #0003;width:52px;height:54px;font-size:11px;font-weight:600;padding:4px}
#zpBook svg{display:block;margin:auto;color:var(--acc)}
body.navMode #zpBook,body:has(#prog[style*="block"]) #zpBook,body:has(#st.err:not(:empty)) #zpBook{display:none}
.zpPane[open]{position:fixed;inset:auto 0 0;margin:auto;max-width:610px;width:100%;border:0;border-radius:26px 26px 0 0;max-height:calc(95dvh - var(--top,0px));overflow:auto;padding:18px 18px calc(20px + var(--bottom,0px));text-align:left}
body.zpMergedControls .top #settings{display:none!important}
body.zpMergedControls .top #d{flex:1;min-width:0}
.zpPane .sections{display:flex;gap:4px;background:var(--soft);padding:4px;border-radius:16px;margin:4px 0 18px}
.zpPane .sections button{flex:1;color:var(--mut);font-size:14px;min-height:40px;white-space:nowrap;padding:4px}
.zpPane .sections button[aria-pressed=true]{background:var(--bg);color:var(--acc);box-shadow:0 1px 5px #0002;border-radius:12px}
.zpPane .sections button:disabled{opacity:.55}
.zpPane button.switch .routeCopy{text-align:left;flex:1;min-width:0;padding-right:10px}
.zpPane button.switch:after{flex-shrink:0}
.zpPane button.goSettings{display:flex;justify-content:space-between;width:100%;align-items:center;margin:12px 0}
.zpPane::backdrop{background:#0006}
.zpPane .zpRow{display:flex;align-items:center;gap:8px;justify-content:space-between;margin-bottom:8px}
.zpPane h2{font-size:21px;margin:0}.zpPane h3{font-size:16px;margin:18px 0 10px}
.zpPane button,.zpQuick button{position:static;font:600 14px system-ui;min-height:44px;border-radius:14px;border:0;padding:8px 12px;background:var(--soft);color:var(--acc);height:auto;width:auto}
.zpPane button.main{background:#ffd438;color:#142231;flex:1}
.zpPane small,.zpQuick small{display:block;color:var(--mut);font:13px system-ui;margin:4px 0;overflow-wrap:anywhere}
.zpPane input{font:16px system-ui;width:100%;padding:12px;background:var(--soft);color:var(--fg);border:1px solid #8995a566;border-radius:12px;box-sizing:border-box;margin:6px 0 16px}
.zpPane button[aria-pressed=true]:has(small){box-shadow:inset 0 0 0 2px var(--acc)}
.zpPane button.where{flex:1;text-align:left;color:var(--fg);overflow-wrap:anywhere}
.zpQuick{position:fixed;z-index:1600;top:calc(var(--top,0px) + 70px);left:12px;right:12px;margin:auto;max-width:560px;display:flex;gap:5px;border-radius:20px;padding:9px;overflow:auto;box-shadow:0 4px 18px #0003}
.zpQuick[hidden]{display:none}
.zpQuick button{flex:0 0 94px;background:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--fg);font-size:12px;padding:3px}
.zpQuick b{display:grid;place-items:center;margin:0 auto 5px;width:42px;height:42px;border-radius:50%;color:white;background:linear-gradient(150deg,#ff83a8,#c92551);font-size:21px}
.zpQuick button:first-child b{background:#087980}
body:has(.zpQuick:not([hidden])) #ds{top:calc(var(--top,0px) + 158px)!important;max-height:30dvh!important}
.zpPane .tiles{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:9px 4px}
.zpPane .tiles button{background:none;color:var(--fg);padding:4px 0;font-size:12px;align-self:start}
.zpPane .tiles svg{display:block;width:min(62px,85%);margin:0 auto 8px;border-radius:14px}
.zpPane [aria-pressed=true] svg{outline:3px solid var(--acc);outline-offset:2px}
.zpPane button[aria-pressed=true]{color:var(--acc)}
.zpPane button.switch{display:flex;align-items:center;justify-content:space-between;width:100%;margin:5px 0;color:var(--fg)}
.zpPane .switch:after{content:'';width:43px;height:25px;border-radius:25px;background:radial-gradient(circle at 13px,#fff 9px,transparent 10px),#8b95a7}
.zpPane .switch[aria-pressed=true]:after{background:radial-gradient(circle at 30px,#fff 9px,transparent 10px),#078475}
`;
const dialog=add(document.body,'dialog','','zpPane'),shelf=add(document.body,'div','','zpQuick');shelf.hidden=true;
function pane(title){
 shelf.hidden=true;input.blur();$('ds').style.display='none';
 dialog.replaceChildren();const h=add(dialog,'div','','zpRow');
 add(h,'h2',title);btn(h,'✕',()=>dialog.close()).setAttribute('aria-label','Close');
 dialog.setAttribute('aria-label',title);if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
}
dialog.onclick=e=>{if(e.target===dialog&&e.clientY<dialog.getBoundingClientRect().top)dialog.close()};
let owner='',places=[],error=false,requestOwner;
const key=id=>'zonepilot.places.v1.'+id;
const norm=s=>s.trim().toLowerCase().replace(/\s+/g,' ');
function profile(id){
 if(!id||owner===id)return;
 owner=id;places=[];error=false;shelf.replaceChildren();shelf.hidden=true;dialog.close();
 try{const a=JSON.parse(localStorage.getItem(key(id))||'[]');if(!Array.isArray(a))throw Error();places=a.filter(p=>typeof p?.name==='string'&&typeof p.address==='string')}catch{error=true}
}
window.zpPlacesProfile=profile;
window.zpClearPlaces=id=>{localStorage.removeItem(key(id));if(owner===id){places=[];shelf.replaceChildren();dialog.close()}};

function write(a){
 try{if(error||!owner)throw Error();localStorage.setItem(key(owner),JSON.stringify(a));places=a;library()}
 catch{add(dialog,'small','Could not save places. Check device storage.')}
}
function use(p){
 if(document.body.classList.contains('navMode'))return;
 dialog.close();shelf.hidden=true;input.blur();$('ds').style.display='none';
 window.pilotPreview('Current location',p.address,p)
}
function matches(q){return places.filter(p=>norm(p.name+' '+p.address).includes(norm(q)))}
const symbols={Home:'🏠',Work:'💼',Family:'❤️',Shopping:'🛒',Place:'📍'};
function quick(){
 if(!owner||document.activeElement!==input)return;
 const list=matches(input.value);shelf.replaceChildren();shelf.hidden=!!input.value&&!list.length;
 for(const p of [null,...list]){
 const b=btn(shelf,'',()=>p?use(p):library());
 b.onpointerdown=e=>e.preventDefault();
 add(b,'b',p?(symbols[p.icon]||p.name.slice(0,1).toUpperCase()):'+');b.append(p?p.name:'Places');b.title=p?.address||'Saved places'
 }
}
input.addEventListener('focus',quick);input.addEventListener('input',quick);
input.addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement!==input)shelf.hidden=true},180));
input.addEventListener('keydown',e=>{
 if(e.key!=='Enter')return;
 const p=places.find(v=>norm(v.name)===norm(input.value));
 if(p){e.preventDefault();e.stopImmediatePropagation();use(p)}
},true);
function edit(old,name='',address=''){
 pane(old?'Edit place':'Save place');
 const field=(label,value,len)=>{const l=add(dialog,'label',label),f=add(l,'input');f.value=value;f.maxLength=len;return f};
 const n=field('Name',old?.name||name,80),a=field('Street address, city and state',old?.address||address,240);
 a.placeholder='Search address or business';a.autocomplete='off';
 const results=add(dialog,'div');results.style.cssText='max-height:26dvh;overflow:auto';
 const note=add(dialog,'small','Select an address to confirm the map location.');
 const icons=add(dialog,'div','','zpRow');icons.style.cssText='overflow:auto;gap:5px';
 let kind=old?.icon||'Place',pin=old,seq=0,timer,request;
 const iconsList=[];
 function choose(k){
  kind=k;
  for(const [id,b] of iconsList)b.setAttribute('aria-pressed',String(k===id))
 }
 for(const [k,sym] of Object.entries(symbols)){
  const b=btn(icons,sym,()=>{choose(k);if(!n.value.trim()&&['Home','Work'].includes(k))n.value=k});
  b.setAttribute('aria-label',k);add(b,'small',k);iconsList.push([k,b])
 }
 choose(kind);
 function search(){
  pin=null;clearTimeout(timer);request?.abort();results.replaceChildren();
  const id=++seq,q=a.value.trim(),valid=()=>id===seq&&dialog.open&&a.isConnected;
  note.textContent='Select a suggestion before saving.';
  if(q.length<3)return;
  timer=setTimeout(async()=>{
   if(!valid())return;
   request=new AbortController();note.textContent='Searching…';
   try{
    const rows=await window.zpPlaceSearch(q,request.signal);
    if(!valid())return;
    note.textContent=rows.length?'Select a match.':'No match. Try adding the city or ZIP.';
    for(const row of rows){
     const b=btn(results,row.name||row.street,async()=>{
      if(!valid())return;
      const stamp=++seq;results.replaceChildren();note.textContent='Confirming address…';
      try{
       const found=await window.zpPlaceResolve(row);
       if(stamp!==seq||!dialog.open||!a.isConnected)return;
       if(!Number.isFinite(found.lat)||!Number.isFinite(found.lon))throw Error();
       pin=found;a.value=found.label||row.street;
       if(!n.value.trim())n.value=(row.name||a.value.split(',')[0]).slice(0,80);
       note.textContent='Location selected. Check the address before saving.';a.blur()
      }catch{if(stamp===seq)note.textContent='Could not confirm. Edit the address and try again.'}
     },'where');
     b.style.cssText='width:100%;margin:3px 0';if(row.name)add(b,'small',row.street)
    }
   }catch{if(valid())note.textContent='Search unavailable. Try again.'}
  },280)
 }
 a.oninput=search;
 a.onfocus=()=>{if(!pin&&a.value.trim().length>=3)search()};
 if(address&&!old&&window.zpPlaceSearch)search();
 const row=add(dialog,'div','','zpRow');btn(row,'Cancel',library);
 btn(row,'Save',()=>{
 const p={name:n.value.trim(),address:a.value.trim().replace(/\s+/g,' ')};
 if(!p.name||!p.address){note.textContent='Enter a name and address.';return}
 p.icon=kind;
 if(Number.isFinite(pin?.lat)&&Number.isFinite(pin?.lon)){p.lat=pin.lat;p.lon=pin.lon}
 else if(window.zpPlaceSearch&&(!old||old.address!==p.address)){note.textContent='Select a matching address to save.';a.focus();return}
 if(places.some(v=>v!==old&&norm(v.name)===norm(p.name))){note.textContent='Choose a different name.';return}
 write([p,...places.filter(v=>v!==old)])
 },'main');
 if(old)btn(dialog,'Remove place',e=>{e.currentTarget.textContent='Confirm removal';e.currentTarget.onclick=()=>write(places.filter(v=>v!==old))})
}
window.zpPickedPlace=(name,address)=>{if(requestOwner===owner&&dialog.open)edit(null,name,address)};
function library(){
 pane('Places');
 if(!owner||error){add(dialog,'small',error?'Saved places unavailable.':'Waiting for profile…');return}
 const row=add(dialog,'div','','zpRow');
 btn(row,'+ Add place',()=>edit(null),'main');
 btn(row,'From Contacts',()=>{requestOwner=owner;window.webkit.messageHandlers.placeContact.postMessage('pick')});
 if(input.value.trim())btn(dialog,'Save current destination',()=>edit(null,'',input.value.trim()));
 add(dialog,'h3','Saved places');
 if(!places.length)add(dialog,'small','Save an address with a name like Home or Work. Tap it to preview routes.');
 for(const p of places){
 const r=add(dialog,'div','','zpRow'),b=btn(r,p.name,()=>use(p),'where');if(symbols[p.icon])b.insertAdjacentHTML('afterbegin',symbols[p.icon]+' ');add(b,'small',p.address);btn(r,'Edit',()=>edit(p))
 }
}
const book=btn(document.body,'Places',library);book.id='zpBook';
book.insertAdjacentHTML('afterbegin','<svg width="22" height="22" viewBox="0 0 24 24"><path d="M5 3H19V21L12 16L5 21Z" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round"/></svg>');
let gm,transit,bike,coverage,schoolGroup,mode,flow,labels=true,cycling=false,tilted=false;
function installSchoolGuard(L){
 if(L.zpSchoolGuard)return;L.zpSchoolGuard=true;
 for(const method of ['geoJSON','circle']){
  const original=L[method];if(!original)continue;
  L[method]=function(data,options,...rest){
   const obj=original.call(this,data,options,...rest),s=options?.style||options;
   if(s?.color?.toLowerCase()!=='#d93025'||s?.fillColor?.toLowerCase()!=='#ea4335')return obj;
   const attach=obj.addTo;
   obj.addTo=function(group){
    schoolGroup=group;
    if(!avoid.checked)return this;
    return attach.call(this,group)
   };return obj
  }
 }
}
avoid.addEventListener('change',()=>{
 if(!avoid.checked)schoolGroup?.clearLayers();
 const preview=$('sum').getClientRects().length&&!document.body.classList.contains('navMode');
 if(preview)setTimeout(()=>{if(input.value.trim()&&!$('go').disabled)$('go').click()},0)
},true);
function activeMap(){
 const L=window.L,g=L.layerGroup(),push=g.push;
 let live;
 g.push=function(o){live=o.getMap();push.call(this,o)};
 L.polyline([],{color:'#000000',weight:0,opacity:0}).addTo(g);
 g.clearLayers();return live
}
function apply(){
 const G=window.google.maps;
 const [,road,sat,traffic]=$('zpLayers').querySelectorAll('button');
 (mode==='Satellite'?sat:road).click();
 if((traffic.getAttribute('aria-pressed')==='true')!==flow)traffic.click();
 gm.setMapTypeId(mode==='Satellite'?(labels?'hybrid':'satellite'):mode==='Terrain'?'terrain':'roadmap');
 if(G.TransitLayer){transit??=new G.TransitLayer();transit.setMap(mode==='Transit'?gm:null)}
 if(G.BicyclingLayer){bike??=new G.BicyclingLayer();bike.setMap(cycling?gm:null)}
 if(!document.body.classList.contains('navMode'))gm.setTilt(tilted?50:0);
 try{localStorage.setItem('zp.mapModes.v1',JSON.stringify({mode,flow,labels,cycling,tilted}))}catch{}
}
function icon(type){
 const sat=type==='Satellite',terrain=type==='Terrain',bus=type==='Transit',road=type==='Traffic'||type==='Driving';
 const bg=sat?'#74855c':terrain?'#9aaa86':'#c7dfd8',fill=sat?'#c6b397':terrain?'#768c64':'#95cfeb';
 return '<svg viewBox="0 0 72 72" aria-hidden="true"><rect width="72" height="72" fill="'+bg+'"/><path d="M0 40 Q24 56 35 17 T74 0V-5H0" fill="'+fill+'"/><path d="M-4 22L76 60M10 75Q48 40 38 -5" stroke="white" fill="none" stroke-width="11"/><path d="M-4 22L76 60M10 75Q48 40 38 -5" fill="none" stroke="'+(road?'#d43934':bus?'#4265dd':type==='Biking'?'#16894a':sat?'#666b71':'#8ca4bb')+'" stroke-width="6"/>'+(road?'<path d="M0 24L35 41" stroke="#ffb72e" stroke-width="6"/>':bus?'<rect x="19" y="23" width="24" height="24" rx="5" fill="#126ad3"/><text x="31" y="41" text-anchor="middle" fill="white" font-size="17">M</text>':type==='Street View'?'<circle cx="37" cy="22" r="9" fill="#ffae12"/><rect x="30" y="33" width="14" height="25" rx="5" fill="#ffae12"/>':sat?'<path d="M6 8h16v11H6zM50 22h14v12H50zM10 45h10v12H10z" fill="#d7c4ab" stroke="#525441"/>':'')+'</svg>'
}
function sections(route){
 const locked=document.body.classList.contains('navMode');
 pane('Map & routes');
 const tabs=add(dialog,'div','','sections');
 const maps=btn(tabs,'Map Modes',modes);
 const routes=btn(tabs,'Route options',routeOptions);
 maps.setAttribute('aria-pressed',String(!route));
 routes.setAttribute('aria-pressed',String(route));
 routes.disabled=locked;
 if(locked)add(dialog,'small','End navigation to change route options.');
}
function routeOptions(){
 if(document.body.classList.contains('navMode'))return modes();
 sections(true);
 for(const [id,name,description] of [
  ['avoid','Avoid schools','1,000 ft around mapped points'],
  ['avoidFreeways','Avoid freeways','When another route is possible'],
  ['avoidTolls','Avoid tolls','When another route is possible'],
  ['restricted','Other locations','Alerts only. The route does not change.']
 ]){
  const control=$(id);
  if(!control)continue;
  const button=btn(dialog,'',()=>{
   if(document.body.classList.contains('navMode'))return modes();
   window.zpSetOption(id,!control.checked);
   button.setAttribute('aria-checked',String(control.checked));
   button.setAttribute('aria-pressed',String(control.checked))
  },'switch');
  const copy=add(button,'span',name,'routeCopy');add(copy,'small',description);
  button.setAttribute('role','switch');button.setAttribute('aria-checked',String(control.checked));
  button.setAttribute('aria-pressed',String(control.checked))
 }
 const link=btn(dialog,'Settings',()=>{dialog.close();window.zpShowSettings()},'goSettings');add(link,'span','›');
 add(dialog,'small','Florida only. Circles use mapped school points, not property lines, and may miss locations. Routes do not establish legal clearance.');
 add(dialog,'small','Data: NCES public 2025–26, private 2023–24.')
}
function modes(){
 sections(false);
 const grid=add(dialog,'div','','tiles');
 function tile(parent,name,selected,fn){
 const b=btn(parent,name,fn);b.insertAdjacentHTML('afterbegin',icon(name));b.setAttribute('aria-pressed',String(selected))
 }
 for(const name of ['Explore','Driving','Transit','Satellite','Terrain']){
 tile(grid,name,mode===name,()=>{mode=name;if(name==='Driving')flow=true;if(name==='Explore')flow=false;apply();modes()})
 }
 add(dialog,'h3','Map details');
 function toggle(name,on,fn){const b=btn(dialog,name,()=>{fn();apply();modes()},'switch');b.setAttribute('aria-pressed',String(on))}
 toggle('Traffic',flow,()=>flow=!flow);
 if(mode==='Satellite')toggle('Labels',labels,()=>labels=!labels);
 toggle('Biking',cycling,()=>cycling=!cycling);
 if(!document.body.classList.contains('navMode')){
 toggle('3D tilt',tilted,()=>tilted=!tilted);
 btn(dialog,'Street View at map center',()=>{
 const G=window.google.maps,n=add(dialog,'small','Looking for imagery…');
 new G.StreetViewService().getPanorama({location:gm.getCenter(),radius:150},(data,status)=>{
 if(!n.isConnected)return;
 if(status!=='OK'||!data?.location){n.textContent='No Street View nearby. Move the map and try again.';return}
 dialog.close();const street=gm.getStreetView();street.setOptions({enableCloseButton:true});street.setPano(data.location.pano);street.setVisible(true)
 })
 });
 }
 add(dialog,'h3','AirNow maps');
 const row=add(dialog,'div','','zpRow');
 for(const [label,action] of [['Air quality ↗','air'],['Wildfires ↗','fire']])btn(row,label,()=>window.webkit.messageHandlers.placeContact.postMessage(action));
 add(dialog,'small','AirNow opens in your browser. 3D detail varies by zoom and area.')
}
function setup(){
 if(window.L)installSchoolGuard(window.L);
 if(!window.__szMap||!$('zpLayers')||!window.google?.maps||!window.L?.layerGroup)return false;
 gm=activeMap();if(!gm)return false;
 const [toggle,road,sat,traffic]=$('zpLayers').querySelectorAll('button');
 mode=sat.getAttribute('aria-pressed')==='true'?'Satellite':'Explore';flow=traffic.getAttribute('aria-pressed')==='true';
 try{
 const p=JSON.parse(localStorage.getItem('zp.mapModes.v1')||'null');
 if(p&&['Explore','Driving','Transit','Satellite','Terrain'].includes(p.mode)){
 mode=p.mode;flow=!!p.flow;labels=p.labels!==false;cycling=!!p.cycling;tilted=!!p.tilted;
 }
 }catch{}
 toggle.onclick=modes;
 toggle.setAttribute('aria-label','Map modes and route options');
 toggle.setAttribute('title','Map & routes');
 document.body.classList.add('zpMergedControls');
 const night=window.paintNight;
 if(night)window.paintNight=function(...args){const result=night.apply(this,args);gm=activeMap();apply();return result};
 apply();return true
}
function ready(){
 if(window.pilotErase&&!window.zpEraseInstalled){
 const erase=window.pilotErase;
 window.pilotErase=async id=>{const result=await erase(id);if(result!==false)window.zpClearPlaces(id);return result};
 window.zpEraseInstalled=true
 }
 if(!gm&&window.__SZ_MAP_MODE==='google')setup();
 if(window.L)installSchoolGuard(window.L);
 return gm&&window.zpEraseInstalled
}
let timer=setInterval(()=>{if(ready())clearInterval(timer)},200);
if(ready())clearInterval(timer);
})();
"""#
}
