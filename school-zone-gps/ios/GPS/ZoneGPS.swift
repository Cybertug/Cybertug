import SwiftUI
import GoogleSignIn
import AuthenticationServices
import WebKit
import CoreLocation
import SafariServices

@main
struct ZoneGPSApp: App {
    var body: some Scene { WindowGroup { ZonePilotOpening() } }
}


private struct ZonePilotOpening: View {
    @Environment(\.accessibilityReduceMotion) private var reduced
    @State private var finished = false

    var body: some View {
        ZStack {
            AgreementGate().allowsHitTesting(finished).accessibilityHidden(!finished)
            if !finished {
                PilotSplash(reduced: reduced)
                    .contentShape(Rectangle())
                    .onTapGesture { finished = true }
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("ZonePilot GPS, Tallor Technologies")
                    .accessibilityAction { finished = true }
                    .transition(.opacity).zIndex(2)
                    .task(id: reduced) {
                        try? await Task.sleep(nanoseconds: reduced ? 450_000_000 : 1_900_000_000)
                        if !Task.isCancelled { finished = true }
                    }
            }
        }
        .animation(reduced ? nil : .easeOut(duration: 0.2), value: finished)
    }
}

private struct PilotMark: View {
    let size: CGFloat
    let visible: Bool
    let reduced: Bool

    var body: some View {
        let u = size / 660
        let gold = LinearGradient(colors: [Color(red: 1, green: 0.87, blue: 0.27),
                                            Color(red: 1, green: 0.69, blue: 0.04)],
                                  startPoint: .top, endPoint: .bottom)
        ZStack(alignment: .topLeading) {
            Path { p in
                p.move(to: CGPoint(x: 112*u, y: 568*u))
                p.addCurve(to: CGPoint(x: 490*u, y: 410*u),
                           control1: CGPoint(x: 200*u, y: 374*u),
                           control2: CGPoint(x: 490*u, y: 704*u))
            }
            .trim(from: 0, to: visible ? 1 : 0)
            .stroke(gold, style: StrokeStyle(lineWidth: 82*u, lineCap: .round))
            .animation(reduced ? nil : .easeInOut(duration: 0.62), value: visible)
            Circle().strokeBorder(gold, lineWidth: 60*u)
                .frame(width: 208*u, height: 208*u).offset(y: 526*u)
            ZStack {
                Path { p in
                    p.move(to: CGPoint(x: 170*u, y: 430*u))
                    p.addLine(to: CGPoint(x: 40*u, y: 279*u))
                    p.addCurve(to: CGPoint(x: 170*u, y: 0),
                               control1: CGPoint(x: -52*u, y: 169*u),
                               control2: CGPoint(x: 24*u, y: 0))
                    p.addCurve(to: CGPoint(x: 300*u, y: 279*u),
                               control1: CGPoint(x: 316*u, y: 0),
                               control2: CGPoint(x: 392*u, y: 169*u))
                    p.closeSubpath()
                }
                .fill(LinearGradient(colors: [Color(red: 1, green: 0.35, blue: 0.27),
                                              Color(red: 0.81, green: 0.065, blue: 0.07)],
                                     startPoint: .top, endPoint: .bottom))
                Circle().fill(.white).frame(width: 140*u, height: 140*u).offset(y: -45*u)
            }
            .frame(width: 340*u, height: 430*u)
            .shadow(color: .black.opacity(0.23), radius: 16*u, y: 14*u)
            .opacity(visible ? 1 : 0)
            .offset(x: 320*u, y: visible ? 0 : -105*u)
            .animation(reduced ? nil : .spring(response: 0.39, dampingFraction: 0.75).delay(0.50), value: visible)
        }
        .frame(width: size, height: 734*u)
        .shadow(color: .black.opacity(0.18), radius: 23*u, y: 14*u)
    }
}

private struct PilotSplash: View {
    let reduced: Bool
    @State private var started = false

    var body: some View {
        GeometryReader { geo in
            let w = geo.size.width
            let h = geo.size.height
            let size = min(300, min(w * 0.49, h * 0.42))
            let visible = started || reduced
            ZStack {
                LinearGradient(stops: [
                    .init(color: Color("LaunchNavy"), location: 0),
                    .init(color: Color(red: 0.10, green: 0.25, blue: 0.41), location: 0.32),
                    .init(color: Color(red: 0.17, green: 0.32, blue: 0.48), location: 0.55),
                    .init(color: Color(red: 0.43, green: 0.34, blue: 0.40), location: 0.78),
                    .init(color: Color(red: 0.99, green: 0.68, blue: 0.23), location: 1)
                ], startPoint: .top, endPoint: .bottom)
                RadialGradient(colors: [Color(red: 0.12, green: 0.46, blue: 0.81).opacity(0.66), .clear],
                               center: UnitPoint(x: 0.5, y: 0.42), startRadius: 0, endRadius: size * 1.32)
                VStack(spacing: size * 0.14) {
                    PilotMark(size: size, visible: visible, reduced: reduced)
                    HStack(spacing: size * 0.04) {
                        Text("ZonePilot").foregroundStyle(.white)
                        Text("GPS").foregroundStyle(Color(red: 1, green: 0.85, blue: 0.22))
                    }
                    .font(.system(size: size * 0.17, weight: .bold, design: .rounded))
                    .fixedSize()
                    .shadow(color: .black.opacity(0.18), radius: 3, y: 2)
                    .opacity(visible ? 1 : 0)
                    .animation(reduced ? nil : .easeOut(duration: 0.32).delay(0.70), value: visible)
                }
                .position(x: w/2, y: h * 0.46)
                Text("Tallor Technologies")
                    .font(.system(size: min(18, max(13, size * 0.072)), weight: .semibold))
                    .foregroundStyle(Color("LaunchNavy"))
                    .position(x: w/2, y: h - max(geo.safeAreaInsets.bottom + 20, h * 0.065, 35))
            }
        }
        .ignoresSafeArea()
        .onAppear { started = true }
    }
}

struct Dashboard: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let receipt: GPSReceipt
    let resetAgreement: () -> Void
    @StateObject private var model = Navigator()
    @Environment(\.scenePhase) private var phase
    var body: some View {
        VStack(spacing: 0) {
            ZStack {
                WebMap(model: model).ignoresSafeArea(.container, edges: .vertical)
                    .accessibilityHidden(model.mapSheet != nil)
                if let sheet = model.mapSheet {
                    MapOptionsSheet(model:model,sheet:sheet)
                        .transition(.opacity).zIndex(2)
                }
                if model.loading {
                    ZStack {
                        Color("LaunchNavy").ignoresSafeArea()
                        ProgressView("Opening map…").foregroundStyle(.white).tint(.white)
                    }.zIndex(1)
                        .transition(.opacity)
                }
                if let problem = model.problem {
                    VStack(spacing: 16) {
                        Image(systemName: "map").font(.largeTitle)
                        Text(problem).multilineTextAlignment(.center)
                        if model.recording {
                            Button("Stop and save trip") { model.recorder.stop() }
                        }
                        Button("Retry") { model.open() }.buttonStyle(.borderedProminent)
                    }.padding().frame(maxWidth: .infinity, maxHeight: .infinity).background(Color(uiColor: .systemBackground))
                }
            }
        }
        .animation(reduceMotion ? nil : .easeOut(duration: 0.24), value: model.loading)
        .animation(reduceMotion ? nil : .easeOut(duration:0.18),value:model.mapSheet)
        .onOpenURL { url in
            if Navigator.googleEnabled { _ = GIDSignIn.sharedInstance.handle(url) }
        }
        .onChange(of: phase) { model.setActive($0 == .active) }
        .sheet(isPresented: $model.pickPlace) {
            PlaceContactPicker { name, address in
                model.pickPlace = false
                guard !address.isEmpty, model.web.url?.host == Navigator.home.host else { return }
                model.web.callAsyncJavaScript("window.zpPickedPlace?.(name,address)",arguments:["name":name,"address":address],in:nil,in:.page,completionHandler:nil)
            }
        }
        .sheet(item: $model.shareCard) { card in
            TrackShareView(image:card.image)
        }
        .fullScreenCover(isPresented: $model.info) {
            PilotFlow(model: model, receipt: receipt, reset: resetAgreement)
                .preferredColorScheme(model.night.map { $0 ? .dark : .light })
        }
    }
}

struct WebMap: UIViewRepresentable {
    let model: Navigator
    func makeUIView(context: Context) -> WKWebView { model.web }
    func updateUIView(_ view: WKWebView, context: Context) {}
}

struct TrackCard: Identifiable {
    let id = UUID()
    let image: UIImage
}
private struct TrackShareView: UIViewControllerRepresentable {
    let image: UIImage
    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems:[image],applicationActivities:nil)
    }
    func updateUIViewController(_ controller:UIActivityViewController, context:Context) {}
}

@MainActor
private final class PilotWebView: WKWebView {
    override func safeAreaInsetsDidChange() {
        super.safeAreaInsetsDidChange()
        syncInsets()
    }
    private(set) var routeSceneID: String?
    override func didMoveToWindow() {
        super.didMoveToWindow()
        if let scene = window?.windowScene { routeSceneID = scene.session.persistentIdentifier }
        syncInsets()
    }
    func syncInsets() {
        guard let window, url?.host == Navigator.home.host else { return }
        let status = window.windowScene?.statusBarManager?.statusBarFrame.height ?? 0
        let portraitPhone = UIDevice.current.userInterfaceIdiom == .phone && window.bounds.height > window.bounds.width
        let top = max(window.safeAreaInsets.top, safeAreaInsets.top, status)
        let safeTop = portraitPhone && top < 20 ? 62 : Int(ceil(top))
        let bottom = Int(ceil(max(window.safeAreaInsets.bottom, safeAreaInsets.bottom)))
        evaluateJavaScript("""
            document.documentElement?.style.setProperty('--top','max(env(safe-area-inset-top,0px), \(safeTop)px)');
            document.documentElement?.style.setProperty('--bottom','max(env(safe-area-inset-bottom,0px), \(bottom)px)');
            """, completionHandler: nil)
    }
}

@MainActor
final class Navigator: NSObject, ObservableObject, WKNavigationDelegate, WKUIDelegate, @preconcurrency CLLocationManagerDelegate {
    static let home = URL(string: "https://school-zone-gps.luciano-barrios.workers.dev/")!
    @Published var pickPlace = false
    @Published var shareCard: TrackCard?
    @Published var info = false
    @Published var mapSheet: MapSheet?
    @Published var appearanceChoice = "system"
    @Published var routeFlags: [String:Bool] = [:]
    @Published var screen = "settings"
    @Published var label = ""
    @Published var profileID = "guest"
    @Published var accountError = ""
    @Published var night: Bool?
    func present(_ name: String) {
        guard !info, !following || name == "consent" else { return }
        accountError = ""
        screen = name
        info = true
    }
    @Published var loading = true
    @Published var problem: String?
    @Published var following = false
    @Published var recording = false
    let recorder = TripRecorder()
    let web: WKWebView
    private let compass = CLLocationManager()
    private var live: AnyObject?
    func receiveGuide(_ value: String) {
        if #available(iOS 16.2, *) {
            if live == nil { live = RouteSession() }
            (live as? RouteSession)?.begin(value)
        }
    }
    @Published var authBusy = false
    private var active = true
    private var monitor: Timer?
    private var attempt = 0

    override init() {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.userContentController.addUserScript(WKUserScript(source: PilotPlaces.script, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        let trackingUI = #"""
        (()=>{
        'use strict';
        const $=id=>document.getElementById(id), journal=$('journal'),from=$('since'),to=$('until');
        if(!journal||!from||!to||!$('totalCard'))return;
        const style=document.createElement('style');
        style.textContent=`
        #zpHud{position:fixed;z-index:798;left:12px;bottom:calc(var(--bottom,0px) + 52px);width:min(370px,calc(100vw - 100px));background:#111e2ef2;color:white;border-radius:18px;padding:12px;box-sizing:border-box;box-shadow:0 3px 14px #0004;font:14px system-ui}
        #zpHud[hidden],body.navMode #zpHud{display:none!important}
        #zpHud b{color:#ffd438;font-size:12px;letter-spacing:.6px}
        #zpHud div{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:7px;font-size:17px;font-weight:600;font-variant-numeric:tabular-nums}
        #zpHud small{display:block;font-size:11px;font-weight:400;color:#bfccdc}
        #journal:focus{outline:none}
        #journal #ledger #zpPeriods{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin:4px var(--pad,20px) 6px;border:1px solid var(--field,#bec5ce);border-radius:20px;overflow:hidden}
        #journal #ledger #zpPeriods button{min-height:44px;margin:-3px 0;padding:0 4px;border:0;border-radius:0;font-size:14px;font-weight:400;color:var(--fg,#202124)!important}
        #journal #ledger #zpPeriods button+button{border-left:1px solid var(--field,#bec5ce)}
        #journal #ledger #zpPeriods button[aria-pressed=true]{background:#ffd438;color:#202124!important;font-weight:500}
        #journal #ledger #zpRanges{grid-column:1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:10px var(--pad,20px);border-bottom:1px solid var(--line,#e2e5e9)}
        #journal #ledger #zpRanges button{min-height:44px;gap:8px;padding:0 8px;border:1px solid var(--field,#bec5ce);border-radius:22px;font-size:14px;font-weight:500;color:var(--fg,#202124)!important}
        #journal #ledger #zpRanges svg{width:18px;height:18px;flex:none;fill:none;stroke:var(--secondary,#5f6368);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
        #journal #ledger #zpPeriods button:focus-visible{outline-offset:-5px}
        #zpAtlas,#tripViewer{--paper:#fff;--fg:#202124;--secondary:#5f6368;--line:#e2e5e9;--ink:#064b93;--field:#bec5ce}
        [data-theme=dark] :is(#zpAtlas,#tripViewer){--paper:#1b1d1f;--fg:#e8eaed;--secondary:#a5aab2;--line:#303337;--ink:#ffd438;--field:#50555b}
        #zpAtlas[open]{display:flex;flex-direction:column;position:fixed;inset:0;width:100%;height:100dvh;max-width:none;max-height:none;box-sizing:border-box;background:var(--paper);color:var(--fg);border:0;padding:max(var(--top,0px),env(safe-area-inset-top,0px)) 0 0;margin:0;font:400 15px/1.35 system-ui}
        #zpAtlas:focus,#tripViewer:focus{outline:none}
        #zpAtlas button{font:400 15px system-ui;height:auto;min-height:44px;padding:0 8px;color:var(--ink);background:none;border:0;border-radius:0;width:auto}
        #zpAtlas button:active{opacity:.6}
        #zpAtlas header,#zpAtlas header:only-child{position:static;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;padding:4px 12px;border-bottom:1px solid var(--line);flex:none;background:none;color:inherit}
        #zpAtlas header b{font-weight:500;font-size:16px;grid-column:2}
        #zpAtlas header button:first-child{justify-self:start}
        #zpAtlas header button:last-child:not(:first-child){justify-self:end;grid-column:3}
        #zpAtlas section{flex:1;min-height:100px;background:var(--line)}
        #zpAtlas footer{padding:14px 20px calc(14px + max(var(--bottom,0px),env(safe-area-inset-bottom,0px)));font-size:16px;border-top:1px solid var(--line)}
        #zpAtlas small{display:block;color:var(--secondary);font-size:13px;margin-top:4px}
        #tripViewer#tripViewer{background:var(--paper);color:var(--fg);--accent:var(--ink);--dim:var(--secondary);--edge:var(--line)}
        #tripViewer#tripViewer header button{font-weight:400}
        #tripViewer#tripViewer header b{font-size:16px;font-weight:500}
        @media(max-width:599px){#tripViewer#tripViewer .trackSummary{padding:14px 20px calc(14px + max(var(--bottom,0px),env(safe-area-inset-bottom,0px)));max-height:39%}#tripViewer#tripViewer .trackStop{grid-template-columns:24px 74px 1fr}}
        #tripViewer#tripViewer .trackStats{font-weight:400}
        #tripViewer#tripViewer .trackStats strong{font-size:26px;font-weight:400;color:var(--fg)}
        #tripViewer#tripViewer .trackStop{font-size:15px}
        `;
        document.head.append(style);
        // Opening the page focuses the page itself, not the close button.
        journal.tabIndex=-1;
        new MutationObserver(()=>{if(journal.open)requestAnimationFrame(()=>{if(document.activeElement===$('doneTrips'))journal.focus({preventScroll:true})})}).observe(journal,{attributes:true,attributeFilter:['open']});
        const el=(tag,parent,id)=>{const n=document.createElement(tag);if(id)n.id=id;parent.append(n);return n};
        const hud=el('aside',document.body,'zpHud');hud.hidden=true;
        hud.innerHTML='<b>● RECORDING</b><div>'+['Time','Distance','Altitude','Speed'].map(s=>'<span><small>'+s+'</small><output></output></span>').join('')+'</div>';
        hud.onclick=()=>$('myTrips')?.click();
        hud.setAttribute('aria-label','Open My mileage');
        const fields=hud.querySelectorAll('output'),miles=m=>(m/1609.344).toFixed(2)+' mi',pad=n=>String(n).padStart(2,'0');
        let profile=null,trace=[],layer,painted=0,reading=0,gen=0,paused=false;
        function paint(){
         const hide=document.body.classList.contains('navMode')||!trace.length||$('sum')?.getClientRects().length>0;
         hud.hidden=hide;
         if(hide){if(painted)layer?.clearLayers();painted=0;return}
         if(!window.L||!window.__szMap||painted===trace.length)return;
         layer??=window.L.layerGroup().addTo(window.__szMap);
         layer.clearLayers();
         let segment=[],prev;
         function draw(){
          if(segment.length>1)for(const [color,weight] of [['#fff',8],['#64748b',5]])window.L.polyline(segment,{color,weight,opacity:1,lineCap:'round',lineJoin:'round'}).addTo(layer);
          segment=[];
         }
         for(const [t,x,y] of trace){if(t-prev>30000)draw();segment.push([y,x]);prev=t}
         draw();painted=trace.length;
        }
        new MutationObserver(paint).observe(document.body,{attributes:true,attributeFilter:['class']});
        if($('sum'))new MutationObserver(paint).observe($('sum'),{attributes:true,attributeFilter:['style','hidden','class']});
        window.zpLiveTrail=(id,offset,points,meters,speed,alt,time,isPaused)=>{
         paused=isPaused;
         window.zpPlacesProfile?.(id);
         if(profile!==id){profile=id;trace=[];layer?.clearLayers();painted=0;closeAtlas();refresh()}
         if(!offset){trace=[];if(painted)layer?.clearLayers();painted=0}
         if(offset!==trace.length)return false;
         for(const p of points)trace.push(p);
         reading=time;
         if(trace.length){
         const sec=Math.max(0,Math.floor((time-trace[0][0])/1000));
         fields[0].textContent=(sec>=3600?Math.floor(sec/3600)+':':'')+pad(Math.floor(sec/60)%60)+':'+pad(sec%60);
         fields[1].textContent=miles(meters);
         fields[2].textContent=alt===-99999?'—':Math.round(alt*3.28084)+' ft';
         fields[3].textContent=speed<0?'—':(speed*2.23694).toFixed(1)+' mph';
         }
         paint();return true;
        };
        setInterval(()=>{if(!hud.hidden){
         const stale=Date.now()-reading>20000;
         hud.firstChild.textContent=paused?'Ⅱ PAUSED':stale?'● WAITING FOR GPS':'● '+driveName(trace[0][0]);
         if(stale)fields[3].textContent='—';
        }},3000);
        const ranges=document.createElement('div');ranges.id='zpRanges';$('totalCard').after(ranges);
        const periods=document.createElement('div');periods.id='zpPeriods';periods.setAttribute('role','group');periods.setAttribute('aria-label','Period');$('totalCard').before(periods);
        const dateKey=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
        function period(d,kind){
         const y=d.getFullYear(),m=d.getMonth(),v=d.getDate()-d.getDay();
         const pair=kind==='Week'?[new Date(y,m,v),new Date(y,m,v+6)]:kind==='Year'?[new Date(y,0,1),new Date(y,11,31)]:[new Date(y,m,1),new Date(y,m+1,0)];
         return pair.map(dateKey)
        }
        const kinds=['Day','Week','Month','Year'];
        const noon=v=>new Date(v+'T12:00:00');
        function current(){
         if(!from.value||!to.value)return '';
         if(from.value===to.value)return 'Day';
         return kinds.slice(1).find(k=>period(noon(from.value),k).join()===from.value+','+to.value)||''
        }
        function choose(a,b){[from.value,to.value]=[a,b];from.dispatchEvent(new Event('change',{bubbles:true}));refresh()}
        for(const kind of kinds){
         const b=el('button',periods);b.type='button';b.textContent=kind;b.onclick=()=>{
         const today=dateKey(new Date()),inside=from.value<=today&&today<=to.value;
         const base=!from.value||inside?today:from.value;
         if(kind==='Day')choose(base,base);else choose(...period(noon(base),kind))
         }}
        // In a week, month or year the arrows move by that whole period.
        for(const [id,step] of [['dayBack',-1],['dayNext',1]])$(id)?.addEventListener('click',event=>{
         const kind=current();if(!kind||kind==='Day')return;
         event.stopImmediatePropagation();
         const d=noon(from.value);
         if(kind==='Week')d.setDate(d.getDate()+7*step);else if(kind==='Month')d.setMonth(d.getMonth()+step);else d.setFullYear(d.getFullYear()+step);
         choose(...period(d,kind))
        },true);
        const chip=(parent,name,path)=>{
         const b=el('button',parent);b.type='button';
         b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg><span></span>';
         b.lastChild.textContent=name;return b
        };
        const view=chip(ranges,'View on map','M9 4L3 6.500v13.500l6-2.500 6 2.500 6-2.500V4l-6 2.500ZM9 4v13.500M15 6.500V20');
        function stats(log,a,b){
         const start=+new Date(a+'T00:00:00'),end=new Date(b+'T00:00:00');end.setDate(end.getDate()+1);
         let ms=0,meters=0;const trips=[];
         for(const r of log){
          const parts=Object.entries(r.parts||{}).filter(([,v])=>Number.isFinite(v)&&v>0);
          if(parts.reduce((s,[,v])=>s+v,0)<8.04672)continue;
          const m=parts.reduce((s,[k,v])=>k>=a&&k<=b?s+v:s,0);
          if(!m)continue;
          trips.push(r);meters+=m;
          if(Number.isFinite(r.start)&&Number.isFinite(r.end))ms+=Math.max(0,Math.min(+end,r.end)-Math.max(start,r.start));
         }
         const minutes=Math.round(ms/60000);
         const time=minutes<60?minutes+' min':Math.floor(minutes/60)+' h '+pad(minutes%60)+' min';
         return {start,end:+end,trips,time,label:trips.length+(trips.length===1?' trip':' trips')+' · '+miles(meters)+' · '+time}
        }
        function refresh(){
         view.disabled=true;ranges.hidden=true;
         const kind=current();for(const b of periods.children)b.setAttribute('aria-pressed',String(b.textContent===kind));
         if(!profile||!from.value||!to.value||from.value>to.value)return;
         try{
         const data=JSON.parse(localStorage.getItem('zonepilot.trips.v1.'+profile)||'{}');
         const result=stats(data.log||[],from.value,to.value);
         const n=result.trips.length;view.disabled=ranges.hidden=!n;
         if(n)$('numTrips').textContent=n+(n===1?' trip':' trips')+' · '+result.time;
         return result;
         }catch{$('numTrips').textContent='Unable to read saved trips'}
        }
        new MutationObserver(refresh).observe($('miles'),{subtree:true,childList:true,characterData:true});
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
        
        function paths(fixes,start,end){
         const lines=[];let line=[],prev;
         for(const [t,x,y,acc,a,m] of fixes){
          if(t<start||t>=end||acc>35||!Number.isFinite(x)||!Number.isFinite(y))continue;
          if(t-prev>30000){if(line.length>1)lines.push(line);line=[]}
          if(!line.length||m>0)line.push({lat:y,lng:x});
          prev=t
         }
         if(line.length>1)lines.push(line);
         return lines
        }
        function samples(id,token){
         return new Promise((resolve,reject)=>{
         const req=indexedDB.open('zonepilot.gps.samples',1);
         req.onupgradeneeded=()=>req.result.createObjectStore('tracks');
         req.onerror=()=>reject(req.error);
         req.onsuccess=()=>{
         const db=req.result;
         try{
         const q=db.transaction('tracks').objectStore('tracks').get([id,token]);
         q.onsuccess=()=>resolve(q.result||[]);q.onerror=()=>reject(q.error)
         }catch(e){reject(e)}finally{db.close()}
         }
         })
        }
        const atlas=el('dialog',document.body,'zpAtlas');atlas.tabIndex=-1;
        // No keyboard ring on the back button when a screen opens; the screen itself takes focus.
        document.addEventListener('focusin',e=>{
         const box=e.target.closest?.('#zpAtlas,#tripViewer');
         if(!box||!e.target.closest('header')||performance.now()-(box.zpOpened??performance.now())>500)return;
         box.zpOpened??=performance.now();box.tabIndex=-1;box.focus({preventScroll:true});
         box.addEventListener('close',()=>box.zpOpened=null,{once:true})
        });
        atlas.setAttribute('aria-label','Saved trip map');
        let overlays=[];
        function cleanup(){gen++;for(const line of overlays)line.setMap(null);overlays=[];atlas.replaceChildren()}
        function closeAtlas(){if(atlas.open)atlas.close();cleanup()}
        atlas.oncancel=closeAtlas;journal.addEventListener('close',closeAtlas);
        view.onclick=async()=>{
         const data=refresh();if(!data?.trips.length||atlas.open)return;
         const stamp=++gen,id=profile;
         const head=el('header',atlas),back=el('button',head);back.textContent='‹ Trips';back.onclick=closeAtlas;
         el('b',head).textContent='All tracks';
         const fit=el('button',head);fit.textContent='Fit all';
         const canvas=el('section',atlas),foot=el('footer',atlas);foot.textContent=data.label;
         const note=el('small',foot);note.textContent='Loading GPS tracks…';atlas.showModal();
         const G=window.google?.maps;
         if(!G?.Map){note.textContent='Map unavailable. Check your connection.';return}
         const map=new G.Map(canvas,{center:{lat:27.95,lng:-82.46},zoom:10,maxZoom:19,gestureHandling:'greedy',streetViewControl:false,fullscreenControl:false,mapTypeControl:true});
         const bounds=new G.LatLngBounds();let drawn=0;
         fit.onclick=()=>{if(!bounds.isEmpty())map.fitBounds(bounds,38)};
         for(const r of data.trips){
          let lines=[];
          try{
           if(r.sampleCount)lines=paths(await samples(id,r.token),data.start,data.end);
           else if(r.start>=data.start&&r.end<=data.end)lines=(r.paths||[]).map(decodePath).filter(p=>p.length>1)
          }catch{}
          if(stamp!==gen||id!==profile)return;
          if(!lines.length)continue;
          const color=['#1564ed','#008879','#9345ce','#ce4a18'][drawn++%4];
          for(const path of lines){
           for(const p of path)bounds.extend(p);
           overlays.push(new G.Polyline({map,path,strokeColor:color,strokeWeight:4,strokeOpacity:.82,clickable:false}))
          }
          if(drawn%20===0)await new Promise(resolve=>setTimeout(resolve,0));
          if(stamp!==gen)return;
         }
         fit.onclick();note.textContent=[...new Set([from.value,to.value])].map(v=>new Date(v+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})).join(' – ')+' · '+drawn+' of '+data.trips.length+' mapped'+(drawn<data.trips.length?' · Missing or incomplete GPS data':'');
        };
        
        function sensors(rows){
         let high=null,base=null,up=0,down=0,n=0,last=0;
         for(const [t,x,y,acc,a,m,s,h] of rows){
          if(s>=0&&s<=65)high=Math.max(high??0,s);
          if(!Number.isFinite(h)||h===-99999||acc>35)continue;
          if(t-last>30000)base=null;
          last=t;n++;
          if(base===null){base=h;continue}
          const delta=h-base;
          if(Math.abs(delta)<3)continue;
          if(delta>0)up+=delta;else down-=delta;
          base=h;
         }
         return {high,up:n>1?up:null,down:n>1?down:null}
        }
        window.zpTrackImport=async(id,token,raw)=>{
         if(!window.zpImportSamples)return false;
         const rows=raw.trim().split('\n').map(l=>JSON.parse(l));
         if(rows[0]?.length!==8)return window.zpImportSamples(id,token,raw);
         const ok=await window.zpImportSamples(id,token,rows.map(r=>JSON.stringify(r.slice(0,6))).join('\n')+'\n');
         if(!ok)return false;
         const metrics=sensors(rows);
         // Attach the summary to the existing sample array so deletion removes both.
         return new Promise(resolve=>{
         const req=indexedDB.open('zonepilot.gps.samples',1);
         req.onerror=()=>resolve(false);
         req.onsuccess=()=>{
         const db=req.result;
         try{
         const tx=db.transaction('tracks','readwrite'),table=tx.objectStore('tracks'),key=[id,token],q=table.get(key);
         q.onsuccess=()=>{if(q.result){q.result.zpMetrics=metrics;table.put(q.result,key)}};
         tx.oncomplete=()=>resolve(true);tx.onabort=()=>resolve(false);
         }catch{resolve(false)}finally{db.close()}
         }
         })
        };
        function driveName(t){
         const d=new Date(t),h=d.getHours();
         return d.toLocaleDateString('en-US',{weekday:'long'})+' '+(h<6||h>=20?'Night':h<12?'Morning':h<17?'Afternoon':'Evening')+' Drive'
        }
        function duration(ms){
         const s=Math.max(0,Math.round(ms/1000));
         return (s>=3600?Math.floor(s/3600)+':':'')+pad(Math.floor(s/60)%60)+':'+pad(s%60)
        }
        function details(r,metrics={}){
         const m=Object.values(r.parts).reduce((a,v)=>a+(Number.isFinite(v)&&v>0?v:0),0),dt=r.end-r.start;
         const speed=v=>Number.isFinite(v)?(v*2.236936).toFixed(1)+' mph':'—';
         const ft=v=>Number.isFinite(v)?(v*3.28084).toFixed(1)+' ft':'—';
         return [['Distance',miles(m)],['Time',duration(dt)],['Average speed',speed(dt>0?1000*m/dt:null)],['Max speed',speed(metrics.high)],['Ascent',ft(metrics.up)],['Descent',ft(metrics.down)]]
        }
        function poster(canvas,r,lines,values,story){
         canvas.width=1080;canvas.height=story?1920:1200;
         const c=canvas.getContext('2d'),h=canvas.height;
         c.fillStyle='#fff';c.fillRect(0,0,1080,h);
         function label(s,x,y,size,color='#202124'){c.font='600 '+size+'px system-ui';c.fillStyle=color;c.fillText(s,x,y,960)}
         label(driveName(r.start),60,100,54);
         label(new Date(r.start).toLocaleString('en-US'),60,161,34,'#5f6368');
         let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity;
         for(const path of lines)for(const p of path){left=Math.min(left,p.lng);right=Math.max(right,p.lng);top=Math.max(top,p.lat);bottom=Math.min(bottom,p.lat)}
         if(lines.length){
         const cos=Math.cos((top+bottom)*Math.PI/360),scale=Math.min(900/Math.max(.00001,(right-left)*cos),(h-735)/Math.max(.00001,top-bottom));
         const xy=p=>[540+(p.lng-(left+right)/2)*cos*scale,(h-235)/2-(p.lat-(top+bottom)/2)*scale];
         c.lineCap=c.lineJoin='round';c.beginPath();
         for(const path of lines)path.forEach((p,i)=>i?c.lineTo(...xy(p)):c.moveTo(...xy(p)));
         for(const [color,width] of [['white',20],['#156aff',12]]){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
         for(const [p,color] of [[lines[0][0],'#087674'],[lines.at(-1).at(-1),'#2455be']]){
         c.beginPath();c.arc(...xy(p),18,0,2*Math.PI);c.fillStyle=color;c.fill();c.lineWidth=5;c.strokeStyle='white';c.stroke()}
         }else label('No GPS trace available',60,410,38);
         values.forEach(([k,v],i)=>{const x=60+i%3*330,y=h-345+Math.floor(i/3)*138;label(k,x,y,30,'#5f6368');label(v,x,y+60,46)});
         label('ZonePilot GPS',60,h-42,33,'#202124')
        }
        
        style.textContent+=`
        #zpAtlas .library{overflow:auto;padding:14px 20px calc(20px + max(var(--bottom,0px),env(safe-area-inset-bottom,0px)));flex:1}
        #zpAtlas .library button{display:block;text-align:left;padding:0}
        #zpAtlas .library .row{width:100%;border-bottom:1px solid var(--line);padding:12px 0;color:var(--fg)}
        #zpAtlas .library .row:first-child{border-top:1px solid var(--line)}
        #zpAtlas input{width:100%;box-sizing:border-box;min-height:44px;padding:0 16px;border-radius:22px;background:none;color:var(--fg);font:16px system-ui;border:1px solid var(--field)}
        #zpAtlas input::placeholder{color:var(--secondary)}
        #zpAtlas canvas.poster{display:block;width:100%;max-width:520px;max-height:62dvh;object-fit:contain;margin:0 auto 14px;border-radius:8px;border:1px solid var(--line);box-sizing:border-box}
        #zpAtlas .library :is(.share,.map){width:100%;min-height:48px;margin-top:12px;border-radius:24px;text-align:center;font-weight:500;border:1px solid var(--field);color:var(--fg)}
        #zpAtlas .library .share{background:#ffd438;color:#202124;border:0}
        `;
        function button(parent,title,action){
         const b=el('button',parent);b.type='button';b.textContent=title;b.onclick=action;return b
        }
        function tracks(){
         const data=refresh();if(!data)return;
         cleanup();if(!atlas.open)atlas.showModal();
         const head=el('header',atlas);
         button(head,'‹ Mileage',closeAtlas);el('b',head).textContent='Tracks';
         button(head,'Map all',()=>{closeAtlas();view.click()});
         const body=el('div',atlas);body.className='library';
         const search=el('input',body);search.type='search';search.placeholder='Search by day, name or date';search.setAttribute('aria-label','Search tracks');
         el('small',body).textContent=data.label;
         const list=el('div',body);
         let newest=true;
         const render=()=>{
         list.replaceChildren();
         const q=search.value.trim().toLowerCase();
         for(const r of data.trips.slice().sort((a,b)=>newest?b.start-a.start:a.start-b.start)){
         const name=driveName(r.start),date=new Date(r.start).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'});
         if(!(name+' '+date+' '+dateKey(new Date(r.start))).toLowerCase().includes(q))continue;
         const row=button(list,name,()=>detail(r));row.className='row';const v=details(r);
         el('small',row).textContent=date+' · '+v[0][1]+' · '+v[1][1]
         }
         if(!list.children.length)el('p',list).textContent='No matching tracks for these dates.'
         };
         const sort=button(body,'Newest first',()=>{newest=!newest;sort.textContent=newest?'Newest first':'Oldest first';render()});
         list.before(sort);search.oninput=render;render()
        }
        async function detail(r){
         cleanup();const stamp=gen;
         const head=el('header',atlas);button(head,'‹ Tracks',tracks);el('b',head).textContent='Trip summary';
         const body=el('div',atlas);body.className='library';body.textContent='Loading…';
         let lines=[],stored=[];
         try{
         if(r.sampleCount){stored=await samples(profile,r.token);lines=paths(stored,-Infinity,Infinity)}
         else lines=(r.paths||[]).map(decodePath).filter(p=>p.length>1)
         }catch{}
         if(stamp!==gen)return;
         body.replaceChildren();
         const values=details(r,stored.zpMetrics),canvas=el('canvas',body);canvas.className='poster';
         let story=false;const draw=()=>poster(canvas,r,lines,values,story);draw();
         canvas.setAttribute('aria-label',driveName(r.start)+' '+values.map(v=>v.join(' ')).join(', '));
         const shape=button(head,'Story',()=>{story=!story;shape.textContent=story?'Standard':'Story';draw()});
         if(lines.length)button(body,'Interactive map',()=>{
         cleanup();const bar=el('header',atlas);button(bar,'‹ Summary',()=>detail(r));el('b',bar).textContent=driveName(r.start);
         const G=window.google?.maps;
         if(!G?.Map){el('p',atlas).textContent='Map unavailable';return}
         const map=new G.Map(el('section',atlas),{gestureHandling:'greedy',zoom:14,center:lines[0][0],maxZoom:20,streetViewControl:false});
         const bounds=new G.LatLngBounds();
         for(const path of lines){
         for(const p of path)bounds.extend(p);
         overlays.push(new G.Polyline({map,path,strokeColor:'#126aff',strokeWeight:6}))
         }
         for(const [p,color] of [[lines[0][0],'#087674'],[lines.at(-1).at(-1),'#2455be']])overlays.push(new G.Marker({map,position:p,icon:{path:G.SymbolPath.CIRCLE,fillColor:color,fillOpacity:1,scale:8,strokeColor:'white',strokeWeight:2}}));
         map.fitBounds(bounds,42);el('footer',atlas).textContent=values.slice(0,3).map(v=>v[1]).join(' · ')
         }).className='map';
         el('small',body).textContent='Full trip · Estimated elevation change. A dash means no data.';
         button(body,'Share image',()=>window.webkit.messageHandlers.shareTrack.postMessage(canvas.toDataURL('image/png').split(',')[1])).className='share';
         el('small',body).textContent='The image includes the trip shape, date and time.'
        }
        chip(ranges,'Tracks','M8 6h13M8 12h13M8 18h13M3.500 6h.01M3.500 12h.01M3.500 18h.01').onclick=tracks;
        
        })();
        """#
        config.userContentController.addUserScript(WKUserScript(source: SpeedGuide.script, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        config.userContentController.addUserScript(WKUserScript(source: trackingUI, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        let bridge = """
        const routeFields = ['avoid','avoidFreeways','avoidTolls','restricted'];
        const routeState = () => {
          const state = {panel:'options',appearance:document.getElementById('appearance').value};
          for (const id of routeFields) state[id] = document.getElementById(id).checked;
          return state;
        };
        window.zpShowSettings = () => {
          if (!document.body.classList.contains('navMode')) {
            window.webkit.messageHandlers.mapMenu.postMessage({...routeState(),panel:'preferences'});
          }
        };
        window.zpSetOption = (id, value) => {
          const control = document.getElementById(id);
          if (!control || document.body.classList.contains('navMode')) return false;
          if (id === 'appearance' && ['system','dark','light'].includes(value)) control.value = value;
          else if (routeFields.includes(id) && typeof value === 'boolean') control.checked = value;
          else return false;
          control.dispatchEvent(new Event('change',{bubbles:true}));
          return id === 'appearance' ? control.value === value : control.checked === value;
        };
        document.addEventListener('click', event => {
          if (!event.target.closest?.('#settings') || !document.body.classList.contains('appReady') || document.body.classList.contains('navMode')) return;
          const state = routeState();
          document.activeElement?.blur();
          document.getElementById('ds').style.display='none';
          window.webkit.messageHandlers.mapMenu.postMessage(state);
          event.stopImmediatePropagation();
          event.preventDefault();
        },true);
        window.addEventListener('load', () => {
          const style = document.createElement('style');
          style.textContent = 'body .top #myTrips.signedIn:after{background:#ffd438;color:#202124;width:32px;height:32px;font-size:13px;font-weight:500}body .top #myTrips{min-width:36px}';
          document.head.append(style);
        });
        window.zonePilotScreens = true;
        window.zonePilotGoogle = \(Self.googleEnabled);
        const syncTheme = () => window.webkit.messageHandlers.mapMenu.postMessage(document.documentElement.dataset.theme==='dark'?'darkUI':'lightUI');
        window.addEventListener('load', () => {
          syncTheme();
          new MutationObserver(syncTheme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
          const update = () => window.webkit.messageHandlers.follow.postMessage(document.body.classList.contains('navMode'));
          new MutationObserver(update).observe(document.body, {attributes:true,attributeFilter:['class']});
          update();
        });
        """
        config.userContentController.addUserScript(WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if UIDevice.current.userInterfaceIdiom == .pad {
            let tablet = """
            const tabletStyle = document.createElement('style');
            tabletStyle.textContent = `
            #journal.iosProfile { --profileFloor: 24px }
            #tripViewer.ios { --safe: max(var(--top,0px),env(safe-area-inset-top,0px)) }
            @media(min-width:700px) {
              body .top { height:60px; padding-inline:16px; gap:12px }
              body .top .round, body .fab .round { min-width:44px; min-height:44px }
              body .fab, body #zpLayers, body.navMode #zpSpeak { right:24px }
              body.navMode #turnCard, body.navMode #nav, body.navMode #schoolAlert { max-width:min(660px,calc(100vw - 170px)) }
              body.navMode #turnCard #navText { font-size:22px!important }
              body.navMode #turnCard #navTitle { font-size:15px!important }
              #journal:not(.loginOpen) { max-width:1024px; width:calc(100% - 32px); height:calc(100% - 72px); border-radius:24px; --profileTop:8px }
              #journal:not(.loginOpen) #doneTrips { top:14px }
              #journal #ledger { padding:0 22px 24px }
              #journal #tripList .tlHead { font-size:16px }
              #journal #tripList .tlHead button { min-height:44px }
              #journal #ledger .record small { font-size:14px }
              #tripViewer { width:100%; max-width:none }
              #tripViewer .trackSummary { padding-inline:max(24px, calc((100% - 680px)/2)) }
              #tripViewer .trackStop { grid-template-columns:28px 82px 1fr }
            }
            @media(min-width:840px) {
              #journal #ledger:not([hidden]) { display:grid; grid-template-columns:minmax(342px, 40%) minmax(0,1fr); column-gap:20px; align-content:start; align-items:start }
              #ledger > * { grid-column:1; min-width:0 }
              #journal #ledger #timeline { grid-column:2; grid-row:1 / 8; margin:0; padding:4px 18px; max-height:calc(100dvh - 184px); overflow:auto; overscroll-behavior:contain }
              #journal #ledger #totalCard { padding-inline:12px }
              #journal #ledger #totalCard #miles { font-size:22px }
              #journal #ledger #identity { flex-wrap:wrap }
              #tripViewer[open] { display:grid; grid-template-columns:minmax(0,1fr) clamp(320px,34vw,420px); grid-template-rows:auto minmax(0,1fr) }
              #tripViewer header { grid-column:1/-1 }
              #tripCanvas { grid-column:1; grid-row:2; min-width:0; min-height:0; margin-bottom:var(--bottom,0px) }
              #tripViewer .trackSummary { grid-column:2; grid-row:2; max-height:none; padding:24px 20px; border-left:1px solid var(--edge); border-top:0; min-width:0 }
              #tripViewer .trackStats { flex-wrap:wrap; margin-bottom:22px }
              #tripViewer .trackStats strong { flex-basis:100%; font-size:30px; margin-top:6px }
              #tripViewer .trackStop { grid-template-columns:26px 1fr; margin:12px 0; row-gap:2px }
              #tripViewer .trackStop span { grid-column:2 }
            }
            `;
            document.head.appendChild(tabletStyle);
            let resizeFrame;
            window.addEventListener('resize', () => {
              cancelAnimationFrame(resizeFrame);
              resizeFrame=requestAnimationFrame(()=>{
                window.__szMap?.resize?.();
                const fit=document.querySelector('#tripViewer[open] header button:last-child');
                if(fit && !fit.disabled)fit.click();
              });
            });
            """
            config.userContentController.addUserScript(WKUserScript(source: tablet, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }
        web = PilotWebView(frame: .zero, configuration: config)
        super.init()
        NotificationCenter.default.addObserver(self, selector: #selector(exitFromBanner(_:)), name: .zonePilotEndRoute, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(routeSceneDisconnected(_:)), name: UIScene.didDisconnectNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(terminateNavigation(_:)), name: UIApplication.willTerminateNotification, object: nil)
        recorder.owner = self
        config.userContentController.add(WeakHandler(self), name: "shareTrack")
        config.userContentController.add(WeakHandler(self), name: "placeContact")
        config.userContentController.add(WeakHandler(self), name: "tripGPS")
        PilotCarPlay.phone = web
        SpeedGuide.shared.web = web
        config.userContentController.add(WeakHandler(self), name: "carRoute")
        compass.delegate = self
        web.navigationDelegate = self
        web.uiDelegate = self
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        config.userContentController.add(WeakHandler(self), name: "follow")
        config.userContentController.add(WeakHandler(self), name: "mapMenu")
        config.userContentController.add(WeakHandler(self), name: "routeLive")
        config.userContentController.add(WeakHandler(self), name: "voiceNav")
        open()
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        (webView as? PilotWebView)?.syncInsets()
    }
    @objc private func exitFromBanner(_ notification: Notification) {
        guard #available(iOS 16.2, *), let id = notification.object as? String,
              (live as? RouteSession)?.sessionID == id else { return }
        setFollowing(false)
        web.evaluateJavaScript("document.getElementById('exit')?.click()", completionHandler: nil)
    }
    @objc private func routeSceneDisconnected(_ notification: Notification) {
        guard let scene = notification.object as? UIWindowScene,
              scene.session.persistentIdentifier == (web as? PilotWebView)?.routeSceneID else { return }
        // Switching apps backgrounds the scene, keeping the current route intact.
        setFollowing(false)
        web.evaluateJavaScript("document.getElementById('exit')?.click()", completionHandler: nil)
    }
    @objc private func terminateNavigation(_ notification: Notification) {
        recorder.closeCard()
        setFollowing(false)
        if #available(iOS 16.2, *) { RouteSession.finishBeforeTermination() }
    }
    func open() {
        guard !recording || problem != nil else { return }
        attempt += 1
        let ticket = attempt
        setFollowing(false)
        problem = nil
        loading = true
        web.load(URLRequest(url: Self.home, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 35))
        monitor?.invalidate()
        monitor = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] timer in
            guard let self else { timer.invalidate(); return }
            Task { @MainActor in
                guard ticket == self.attempt, self.loading else { timer.invalidate(); return }
                if self.web.isLoading { return }
                let ready = try? await self.web.evaluateJavaScript("document.body.classList.contains('appReady')")
                if ticket == self.attempt && (ready as? Bool == true) {
                    self.loading = false
                    timer.invalidate()
                }
            }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 45) { [weak self] in
            if let self, ticket == self.attempt && self.loading { self.fail() }
        }
    }

    func locate() {
        if compass.authorizationStatus == .notDetermined { compass.requestWhenInUseAuthorization() }
        else if compass.authorizationStatus == .denied || compass.authorizationStatus == .restricted {
            if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
        } else { web.evaluateJavaScript("document.getElementById('loc')?.click()", completionHandler: nil) }
    }
    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if manager.authorizationStatus == .authorizedWhenInUse && !loading && !following { locate() }
    }
    func setActive(_ value: Bool) {
        active = value
        recorder.active(value)
        if value {
            (web as? PilotWebView)?.syncInsets()
            if !following, #available(iOS 16.2, *) { RouteSession.clearOrphans() }
        }
        UIApplication.shared.isIdleTimerDisabled = active && following
        if value && following {
            web.evaluateJavaScript("window.zonePilotResume?.()", completionHandler: nil)
        }
    }
    func setFollowing(_ value: Bool) {
        if !value {
            PilotCarPlay.connected?.receive(["end":true])
            TurnSpeaker.shared.configure(false)
            if #available(iOS 16.2, *) {
                if let session = live as? RouteSession { session.stop() }
                else { RouteSession.clearOrphans() }
            }
        }
        following = value
        SpeedGuide.shared.setRunning(value)
        recorder.navigationChanged(value)
        UIApplication.shared.isIdleTimerDisabled = active && following
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if url.scheme == "https", url.host == Self.home.host, url.port == nil, action.targetFrame?.isMainFrame == true {
            decisionHandler(.allow)
        } else {
            decisionHandler(.cancel)
            if action.navigationType == .linkActivated && url.scheme == "https" && url.host == "www.openstreetmap.org" {
                UIApplication.shared.open(url)
            }
        }
    }
    private func fail() {
        // Map failures must not interrupt the independent location journal.
        setFollowing(false)
        loading = false
        problem = "Map unavailable. Check your connection and retry."
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { fail() }
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { fail() }
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { fail() }
}

@MainActor
final class WeakHandler: NSObject, WKScriptMessageHandler {
    weak var model: Navigator?
    init(_ model: Navigator) { self.model = model }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.host == Navigator.home.host else { return }
        if message.name == "carRoute" {
            if let state = message.body as? [String:Any] {
                if let path = state["path"] as? [[Double]] { SpeedGuide.shared.route(path) }
                PilotCarPlay.connected?.receive(state)
            }
            return
        }
        if message.name == "shareTrack" {
            guard let payload = message.body as? String, payload.utf8.count < 6000000,
                  let data = Data(base64Encoded:payload), let image = UIImage(data:data),
                  image.size.width == 1080, [1200,1920].contains(Int(image.size.height)) else { return }
            model?.shareCard = TrackCard(image:image)
            return
        }
        if message.name == "placeContact" {
            switch message.body as? String {
            case "pick": model?.pickPlace = true
            case "air": UIApplication.shared.open(URL(string:"https://www.airnow.gov/")!)
            case "fire": UIApplication.shared.open(URL(string:"https://fire.airnow.gov/")!)
            default: break
            }
            return
        }
        if message.name == "tripGPS" {
            if let msg = message.body as? [String:String] {
                if let id = msg["profile"], !id.isEmpty, id.count <= 256 {
                    model?.web.callAsyncJavaScript("window.zpPlacesProfile?.(id)", arguments:["id":id], in:nil, in:.page, completionHandler:nil)
                }
                model?.recorder.command(msg)
            }
            return
        }
        if message.name == "voiceNav" {
            if let msg = message.body as? [String: Any] { TurnSpeaker.shared.receive(msg) }
            return
        }
        if message.name == "routeLive" {
            if let raw = message.body as? String { model?.receiveGuide(raw) }
            return
        }
        if message.name == "mapMenu" {
            if let options = message.body as? [String:Any], ["options","preferences"].contains(options["panel"] as? String ?? ""),
               let model, !model.following, !model.info {
                model.appearanceChoice = options["appearance"] as? String ?? "system"
                model.routeFlags = options.compactMapValues { $0 as? Bool }
                if options["panel"] as? String == "preferences" { model.present("settings") }
                else { model.mapSheet = .routes }
                return
            }
            switch message.body as? String {
            case "googleSignIn", "googleSignOut", "googleRestore":
                if let command = message.body as? String { model?.accountAction(command) }
            case "about": model?.present("settings")
            case "lightUI": model?.night = false
            case "darkUI": model?.night = true
            case "outside", "denied", "consent", "login":
                if let name = message.body as? String { model?.present(name) }
            case "reload": model?.open()
            case "location": model?.locate()
            default: break
            }
            return
        }
        guard let value = message.body as? Bool else { return }
        model?.setFollowing(value)
    }
}

struct PilotFlow: View {
    @ObservedObject var model: Navigator
    let receipt: GPSReceipt
    let reset: () -> Void
    @Environment(\.colorScheme) var scheme
    @State private var origin = ""
    @State private var destination = ""
    @State private var busy = false
    @State private var eraseID = ""
    @State private var reload = false
    @State private var error = ""
    var device: String { UIDevice.current.userInterfaceIdiom == .pad ? "iPad" : "iPhone" }
    var accent: Color { scheme == .dark ? pilotGold : Color(red:0.02, green:0.28, blue:0.56) }
    var danger: Color { scheme == .dark ? Color(red:1,green:0.58,blue:0.53) : Color(red:0.76,green:0.08,blue:0.08) }
    func close() { model.info = false }
    func run(_ js: String) { close(); model.web.evaluateJavaScript(js, completionHandler:nil) }
    func access() { if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) } }
    func heading(_ title: String, back: String? = nil) -> some View {
        HStack {
            Text(title).font(.system(size:20,weight:.semibold))
            Spacer()
            Button { if let back { model.screen = back } else { close() } } label: {
                Image(systemName:"xmark").font(.system(size:18)).foregroundStyle(.secondary).frame(width:44,height:44)
            }.buttonStyle(.plain).accessibilityLabel("Close").padding(.trailing,-10)
        }
    }
    func title(_ value:String) -> some View {
        Text(value).font(.system(size:26,weight:.semibold)).padding(.top,18)
    }
    func secondary(_ name:String, action:@escaping ()->Void) -> some View {
        Button(action:action) { Text(name).fontWeight(.medium).frame(maxWidth:.infinity,minHeight:44).foregroundColor(accent) }
    }
    func row(_ name:String, value:String? = nil) -> some View {
        VStack(spacing:0) {
            HStack {
                Text(name)
                Spacer()
                if let value { Text(value).foregroundStyle(.secondary).multilineTextAlignment(.trailing) }
                else { Image(systemName:"chevron.right").font(.footnote).foregroundStyle(.secondary) }
            }.frame(minHeight:50).contentShape(Rectangle())
            Divider()
        }
    }
    func field(_ name:String, prompt:String, value:Binding<String>) -> some View {
        VStack(alignment:.leading, spacing:6) {
            Text(name).font(.footnote).foregroundStyle(.secondary)
            TextField(prompt, text:value).textContentType(.fullStreetAddress).padding(.horizontal,14).frame(minHeight:50)
                .overlay(RoundedRectangle(cornerRadius:8).stroke(Color.secondary.opacity(0.6)))
        }
    }
    var body: some View {
        NavigationStack {
            PilotPaper {
                switch model.screen {
                case "login": login
                case "consent": consent
                case "denied", "preview", "outside": location
                case "erase", "erased": deletion
                case "help": help
                case "credits": credits
                default: settings
                }
                if !error.isEmpty { Text(error).foregroundColor(danger).font(.footnote) }
                if !model.accountError.isEmpty { Text(model.accountError).foregroundColor(danger).font(.footnote) }
            }.disabled(busy)
        }.interactiveDismissDisabled(busy)
    }
    @ViewBuilder var location: some View {
        if model.screen == "outside" {
            title("ZonePilot works in Florida")
            Text("You seem to be outside Florida. Routes and school points are available only in Florida for now.")
            Text("You can look around the map and preview a route between two Florida addresses.")
            Text("Example: Tampa International Airport to Ybor City, Tampa.").foregroundStyle(.secondary)
            Spacer()
            Button("Preview a Florida route") { model.screen = "preview" }.buttonStyle(PilotCTA())
            secondary("Just look at the map") { run("window.pilotFlorida()") }
        } else {
            title(model.screen == "preview" ? "Preview a Florida route" : "Location is off")
            Text("You can still search and preview routes. Type where you are starting from.")
            field("Starting address",prompt:"Street, city",value:$origin)
            field("Destination",prompt:"Address or business",value:$destination)
            Text("Turn-by-turn guidance, alerts and trip recording need location access.").font(.footnote).foregroundStyle(.secondary)
            Spacer()
            Button("Preview route") {
                guard !origin.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty, !destination.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty else { error = "Enter both addresses."; return }
                model.web.callAsyncJavaScript("window.pilotPreview(a,b)",arguments:["a":origin,"b":destination],in:nil,in:.page,completionHandler:nil)
                close()
            }.buttonStyle(PilotCTA())
            if model.screen == "denied" { secondary("Open \(device) Settings") { close(); access() } }
            secondary("Just look at the map") { run("window.pilotFlorida()") }
        }
    }
    @ViewBuilder var login: some View {
        title("Sign in")
        Text("Signing in is optional. It keeps your mileage in a separate profile on this \(device).")
        Text("Trips are not uploaded. We use your profile ID and available name and email to identify your local profile.").foregroundStyle(.secondary)
        Spacer()
        SignInWithAppleButton(.signIn) { request in
            request.requestedScopes = [.email]
        } onCompletion: { result in
            if case let .success(response) = result, let credential = response.credential as? ASAuthorizationAppleIDCredential {
                model.appleProfile(credential.user, email:credential.email, reveal:true)
            } else { error = "Apple sign-in was not completed." }
        }.signInWithAppleButtonStyle(scheme == .dark ? .white : .black).frame(height:50).clipShape(Capsule())
        Button { model.accountAction("googleSignIn") } label: {
            Text("Sign in with Google").fontWeight(.medium).frame(maxWidth:.infinity,minHeight:50).overlay(Capsule().stroke(Color.secondary))
        }.buttonStyle(.plain)
        secondary("Continue without an account") { run("window.pilotGuest()") }
        NavigationLink { DocumentReader(title:"Privacy Policy",text:GPSDocuments.privacy) } label: { Text("Privacy Policy").underline().font(.footnote).foregroundColor(accent) }
    }
    @ViewBuilder var consent: some View {
        title("Record your trips?")
        Text("When this is on, ZonePilot detects driving and saves")
        PilotItems(lines:["Date, start and end time","The GPS track and miles","Where each trip starts and ends"])
        Text("Recording continues when the screen is locked. Your \(device) shows the location indicator the whole time.")
        Text("Trips stay on this \(device). To show street names, the start and end points are sent to Esri. Turn recording off or delete trips at any time in My mileage.").foregroundStyle(.secondary)
        Spacer()
        Button("Turn on recording") { run("window.pilotRecord()") }.buttonStyle(PilotCTA())
        secondary("Not now") { close() }
    }

    func settingsRow(_ icon:String, _ title:String, value:String? = nil, detail:String? = nil, arrow:Bool = true, destructive:Bool = false) -> some View {
        HStack(spacing:18) {
            Image(systemName:icon).font(.system(size:19)).frame(width:24)
                .foregroundColor(destructive ? danger : Color.secondary).accessibilityHidden(true)
            VStack(alignment:.leading,spacing:2) {
                Text(title).font(.system(size:16)).fixedSize(horizontal:false,vertical:true)
                if let detail { Text(detail).font(.system(size:13)).foregroundStyle(.secondary) }
            }
            Spacer(minLength:0)
            if let value { Text(value).font(.system(size:15)).foregroundStyle(.secondary).multilineTextAlignment(.trailing) }
            if arrow { Image(systemName:"chevron.right").font(.system(size:12)).foregroundStyle(.secondary) }
        }.foregroundColor(destructive ? danger : Color.primary).frame(minHeight:47).contentShape(Rectangle())
    }
    var sectionRule: some View { Divider().padding(.horizontal,-20).padding(.vertical,6) }
    @ViewBuilder var settings: some View {
        VStack(spacing:0) {
            heading("Settings")
            let guest = model.profileID == "guest"
            settingsRow("person.crop.circle",guest ? "Guest on this device" : model.label,detail:guest ? "Not signed in" : "Signed in",arrow:false)
            Button {
                if guest { model.screen = "login" } else { model.accountAction("googleSignOut") }
            } label: { settingsRow(guest ? "rectangle.portrait.and.arrow.right" : "rectangle.portrait.and.arrow.forward",guest ? "Sign in" : "Sign out",arrow:false) }
            .disabled(model.recording || model.authBusy)
            sectionRule
            Button {
                model.mapSheet = .appearance
                close()
            } label: {
                settingsRow("moon.stars","Appearance",value:model.appearanceChoice == "system" ? "Same as \(device)" : model.appearanceChoice.capitalized)
            }
            Button(action:access) { settingsRow("mappin.and.ellipse","Location access") }
            sectionRule
            NavigationLink { DocumentReader(title:"Privacy Policy",text:GPSDocuments.privacy) } label: { settingsRow("shield","Privacy Policy") }
            NavigationLink { DocumentReader(title:"Terms of Use",text:GPSDocuments.terms) } label: { settingsRow("doc.text","Terms of Use") }
            NavigationLink { List { ReceiptControls(receipt:receipt,reset:reset,model:model) }.navigationTitle("Agreement") } label: { settingsRow("doc.badge.ellipsis","Signed agreement") }.disabled(model.recording)
            Button { eraseID = model.profileID; model.screen = "erase" } label: { settingsRow("trash","Delete account and data",arrow:false,destructive:true) }.disabled(model.authBusy)
            sectionRule
            Button { model.screen = "help" } label: { settingsRow("questionmark.circle","Help and contact") }
            Button { model.screen = "credits" } label: { settingsRow("map","Map data and credits") }
            Button { reload = true } label: { settingsRow("arrow.triangle.2.circlepath","Reload map",arrow:false) }.disabled(model.recording || model.following)
                .alert("Reload map and clear the current search?",isPresented:$reload) {
                    Button("Cancel",role:.cancel) {}
                    Button("Reload") { close(); model.open() }
                }
            settingsRow("info.circle","Version",value:(Bundle.main.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String ?? "1.0.0") + " (" + (Bundle.main.object(forInfoDictionaryKey:"CFBundleVersion") as? String ?? "—") + ")",arrow:false)
        }.buttonStyle(.plain).padding(.horizontal,-4).padding(.top,-18)
        if model.recording { Text("Turn off Record trips before switching profiles, deleting data or reloading.").font(.footnote) }
    }
    @ViewBuilder var deletion: some View {
        if model.screen == "erased" {
            title("Your local data was deleted")
            Text("This profile’s places, trips, tracks and mileage are gone. Trip recording is off.")
            Text("You can keep using the map without an account. Your signed agreement is separate.").foregroundStyle(.secondary)
            Spacer()
            Button("Done") { close() }.buttonStyle(PilotCTA())
        } else {
            heading("Delete account and data",back:"settings")
            Text("This permanently deletes the following data for \(model.label.isEmpty ? "the guest profile" : model.label) on this \(device).")
            PilotItems(lines:["All saved places, trips, GPS tracks and mileage for this profile","Your local ZonePilot profile and saved sign-in on this device"])
            Text("Your Apple or Google account is not deleted. Map providers may keep request logs under their own rules.").foregroundStyle(.secondary)
            Text("The signed agreement is shared across profiles. Tallor keeps the server copy for five years. To request removal, contact support.")
            Link("Request agreement deletion",destination:URL(string:"mailto:admin@tallortech.com?subject=ZonePilot%20agreement%20deletion")!).foregroundColor(accent)
            Text("Save any mileage you need before deleting.").foregroundStyle(.secondary)
            Spacer()
            if model.recording { Text("Turn off Record trips in My mileage first.").foregroundColor(danger) }
            Button {
                busy = true
                Task { @MainActor in
                    defer { busy = false }
                    do { try await model.eraseProfile(eraseID); error = ""; model.screen = "erased" }
                    catch { self.error = "Deletion could not be completed. Wait for trip saving to finish, then try again." }
                }
            } label: {
                Text(busy ? "Deleting…" : "Delete profile and trips").foregroundColor(danger).frame(maxWidth:.infinity,minHeight:50).overlay(Capsule().stroke(danger))
            }.disabled(model.recording || model.authBusy || model.profileID != eraseID)
            secondary("Cancel") { error = ""; model.screen = "settings" }
        }
    }
    @ViewBuilder var help: some View {
        heading("Help and contact",back:"settings")
        Text("Questions, problems or privacy requests?")
        Link("admin@tallortech.com",destination:URL(string:"mailto:admin@tallortech.com")!).foregroundColor(accent)
        Text("Please leave out your home address and routes.").foregroundStyle(.secondary)
        Text("Common questions").font(.footnote.bold()).foregroundStyle(.secondary).padding(.top)
        VStack(spacing:0) {
            ForEach(["Allow or change location","Stop navigation or recording","Delete a trip","School circles and coverage"], id:\.self) { item in
                DisclosureGroup {
                    switch item {
                    case "Allow or change location": Button("Open Settings and enable Precise Location",action:access).foregroundColor(accent)
                    case "Stop navigation or recording": Text("Tap Exit to end navigation. In My mileage, turn off Record trips to finish recording and save.")
                    case "Delete a trip": Text("Open My mileage, tap the three dots beside a trip, choose Delete trip and confirm.")
                    default: Text("Florida school circles use mapped points, not property boundaries. Data may be incomplete and cannot establish legal clearance.")
                    }
                } label: { Text(item).frame(minHeight:50) }
                Divider()
            }
            Link(destination:URL(string:"https://zonepilot-agreements.luciano-barrios.workers.dev/support")!) { row("Open the support page") }
        }
        Text("TALLOR TECHNOLOGIES").font(.caption).foregroundStyle(.secondary)
    }
    @ViewBuilder var credits: some View {
        heading("Map data and credits",back:"settings")
        ForEach(["Google Maps|Map, satellite and traffic. Google terms and privacy policy apply.","OpenStreetMap contributors|Road data, Open Database License (ODbL)","OSRM and Valhalla|Route calculation","Esri|Address and business search","OpenFreeMap|Backup map","NCES, U.S. Department of Education|School points, public 2025–26 and private 2023–24"], id:\.self) { entry in
            VStack(alignment:.leading,spacing:3) {
                Text(entry.components(separatedBy:"|")[0])
                Text(entry.components(separatedBy:"|")[1]).foregroundStyle(.secondary).font(.footnote)
                Divider().padding(.top,8)
            }
        }
        Link("Google Maps additional terms",destination:URL(string:"https://maps.google.com/help/terms_maps/")!).foregroundColor(accent)
        Link("Google Privacy Policy",destination:URL(string:"https://policies.google.com/privacy")!).foregroundColor(accent)
        Link("OpenStreetMap copyright",destination:URL(string:"https://www.openstreetmap.org/copyright")!).foregroundColor(accent)
        Text("School circles are not property lines or legal boundaries.").font(.footnote).foregroundStyle(.secondary)
    }
}

enum MapSheet { case routes, appearance }

private struct MapOptionsSheet: View {
    @ObservedObject var model: Navigator
    let sheet: MapSheet
    @Environment(\.colorScheme) var scheme
    @Environment(\.accessibilityReduceMotion) var reduceMotion
    @State private var writeError = false
    @State private var writing = false
    @State private var drag: CGFloat = 0
    var dark: Bool { model.night ?? (scheme == .dark) }
    var paper: Color { dark ? Color(red:0.106,green:0.114,blue:0.122) : .white }
    var ink: Color { Color(white:dark ? 0.92 : 0.13) }
    var muted: Color { dark ? Color(red:0.65,green:0.67,blue:0.70) : Color(red:0.37,green:0.39,blue:0.41) }
    var rail: Color { dark ? Color(white:0.31) : Color(red:0.79,green:0.81,blue:0.83) }
    var device: String { UIDevice.current.userInterfaceIdiom == .pad ? "iPad" : "iPhone" }
    var rule: some View { Rectangle().fill(muted.opacity(0.24)).frame(height:1).padding(.horizontal,-20) }
    func dismiss() { model.mapSheet = nil }
    func apply(_ id: String, _ value: Any) {
        guard !writing else { return }
        writing = true
        model.web.callAsyncJavaScript("return window.zpSetOption(id,value)",arguments:["id":id,"value":value],in:nil,in:.page) { result in
            writing = false
            guard (try? result.get() as? Bool) == true else { writeError = true; return }
            if let flag = value as? Bool { model.routeFlags[id] = flag }
            if let name = value as? String { model.appearanceChoice = name }
        }
    }
    func item(_ symbol:String, _ title:String, _ detail:String = "") -> some View {
        HStack(spacing:18) {
            Image(systemName:symbol).font(.system(size:19)).frame(width:24).foregroundColor(muted).accessibilityHidden(true)
            VStack(alignment:.leading,spacing:2) {
                Text(title).font(.system(size:16))
                if !detail.isEmpty { Text(detail).font(.system(size:13)).foregroundColor(muted).fixedSize(horizontal:false,vertical:true) }
            }
            Spacer(minLength:0)
        }
    }
    func option(_ id:String, _ icon:String, _ title:String, _ note:String) -> some View {
        Toggle(isOn:Binding(get:{model.routeFlags[id] == true},set:{apply(id,$0)})) {
            item(icon,title,note)
        }.toggleStyle(PilotSwitch(rail:rail)).frame(minHeight:60)
    }
    func radio(_ id:String, _ icon:String, _ name:String, _ note:String = "") -> some View {
        let picked = model.appearanceChoice == id
        return Button { apply("appearance",id) } label: {
            HStack {
                item(icon,name,note)
                Image(systemName:picked ? "largecircle.fill.circle" : "circle").font(.system(size:20))
                    .foregroundColor(picked ? (dark ? pilotGold : Color(red:0.04,green:0.30,blue:0.56)) : muted)
            }.frame(minHeight:58).contentShape(Rectangle())
        }.accessibilityAddTraits(picked ? .isSelected : [])
    }
    var content: some View {
        VStack(spacing:0) {
            VStack(spacing:0) {
                Capsule().fill(rail).frame(width:32,height:4).padding(.top,8)
                HStack {
                    Text(sheet == .routes ? "Route options" : "Appearance").font(.system(size:20,weight:.semibold)).accessibilityAddTraits(.isHeader)
                    Spacer()
                    Button(action:dismiss) { Image(systemName:"xmark").font(.system(size:17)).foregroundColor(muted).frame(width:44,height:44).contentShape(Rectangle()) }.accessibilityLabel("Close").padding(.trailing,-12)
                }.frame(minHeight:52)
            }.contentShape(Rectangle()).simultaneousGesture(DragGesture(minimumDistance:12).onChanged { if !reduceMotion { drag = max(0,$0.translation.height) } }.onEnded {
                if $0.translation.height > 60 { dismiss() }
                drag = 0
            })
            if sheet == .routes {
                option("avoid","graduationcap","Avoid schools","1,000 ft around mapped points")
                option("avoidFreeways","road.lanes","Avoid freeways","When another route is possible")
                option("avoidTolls","dollarsign.circle","Avoid tolls","When another route is possible")
                rule.padding(.vertical,6)
                option("restricted","bell","Other locations","Alerts only, the route does not change")
                rule.padding(.vertical,6)
                Button {
                    dismiss()
                    model.present("settings")
                } label: {
                    HStack { item("gearshape","Settings"); Image(systemName:"chevron.right").font(.footnote).foregroundColor(muted) }
                        .frame(minHeight:48).contentShape(Rectangle())
                }
                Text("Florida only. Circles use mapped school points, not property lines, and may miss locations. Routes do not establish legal clearance.\nData: NCES public 2025–26, private 2023–24.")
                    .font(.system(size:12)).lineSpacing(2).foregroundColor(muted).frame(maxWidth:.infinity,alignment:.leading).fixedSize(horizontal:false,vertical:true).padding(.top,8)
            } else {
                radio("system",device == "iPad" ? "ipad" : "iphone","Same as \(device)","Follows your \(device) setting")
                radio("light","sun.max","Light")
                radio("dark","moon","Dark")
            }
        }.disabled(writing).buttonStyle(.plain).foregroundColor(ink).padding(.horizontal,20).padding(.bottom,10)
    }
    var body: some View {
        ZStack(alignment:.bottom) {
            Color.black.opacity(dark ? 0.50 : 0.23).ignoresSafeArea().onTapGesture { dismiss() }.accessibilityHidden(true)
            ViewThatFits(in:.vertical) {
                content.fixedSize(horizontal:false,vertical:true)
                ScrollView { content }
            }.frame(maxWidth:560)
             .background(paper).clipShape(RoundedRectangle(cornerRadius:16,style:.continuous))
             .background(alignment:.bottom) { Rectangle().fill(paper).frame(height:18).background(paper,ignoresSafeAreaEdges:.bottom) }
             .offset(y:drag)
        }.accessibilityAction(.escape) { dismiss() }
        .alert("Option could not be changed",isPresented:$writeError) { Button("OK") {} }
        message: { Text("Close this panel and try again after the map loads.") }
    }
}
private struct PilotSwitch: ToggleStyle {
    let rail: Color
    func makeBody(configuration: Configuration) -> some View {
        Button { configuration.isOn.toggle() } label: {
            HStack(spacing:12) {
                configuration.label
                Capsule().fill(configuration.isOn ? pilotGold : rail).frame(width:48,height:28)
                    .overlay(alignment:configuration.isOn ? .trailing : .leading) {
                        Circle().fill(configuration.isOn ? Color(white:0.13) : .white).frame(width:22,height:22).padding(3)
                    }
            }.frame(minHeight:56).contentShape(Rectangle())
        }.accessibilityRepresentation { Toggle(isOn:configuration.$isOn) { configuration.label }.toggleStyle(.switch) }
    }
}
