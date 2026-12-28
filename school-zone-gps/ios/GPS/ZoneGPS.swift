import SwiftUI
import GoogleSignIn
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
    @State private var confirmReload = false
    @Environment(\.scenePhase) private var phase
    var body: some View {
        VStack(spacing: 0) {
            ZStack {
                WebMap(model: model).ignoresSafeArea(.container, edges: .vertical)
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
        .onOpenURL { url in
            if Navigator.googleEnabled { _ = GIDSignIn.sharedInstance.handle(url) }
        }
        .onChange(of: phase) { model.setActive($0 == .active) }
        .sheet(isPresented: $model.info) {
            NavigationStack {
                List {
                    Section("Trip maps") {
                        Text("In My mileage, turn on Record trips to start. GPS stays active when locked and resumes when you reopen the app. Turn it off to save. Tap a trip to explore the recorded GPS track. Older trips may show only saved stops.")
                        LabeledContent("App build", value: Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "—")
                        Button {
                            confirmReload = true
                        } label: {
                            Label("Reload map", systemImage: "arrow.clockwise")
                        }
                        .disabled(model.following || model.recording || model.loading)
                        .alert("Reload the map?", isPresented: $confirmReload) {
                            Button("Cancel", role: .cancel) {}
                            Button("Reload") {
                                guard !model.following, !model.recording, !model.loading else { return }
                                model.info = false
                                model.open()
                            }
                        } message: {
                            Text("This clears the current search and route preview. Saved trips stay on this device.")
                        }
                        if model.recording { Text("Turn off Record trips in My mileage to save before reloading.").font(.footnote) }
                        if model.following { Text("Exit navigation to reload the map.").font(.footnote) }
                    }
                    ReceiptControls(receipt: receipt, reset: resetAgreement, model: model)
                    Section("Florida coverage") {
                        Text("The circles use school points, not property boundaries. Records may be incomplete. This app cannot establish legal clearance or safe parking.")
                        Text("NCES school points • public 2025–26 and private 2023–24. Road data © OpenStreetMap contributors.")
                    }
                    Section("Location and privacy") {
                        Text("This app requires internet access. Address searches and route coordinates are sent to online mapping and routing services, including Esri, OSRM and Valhalla. During navigation, Live Activities use location in the background for turns and ETA. Open ZonePilot for route changes and school alerts. Tap Exit to stop.")
                        Text("Mileage recording is optional. Recorded GPS tracks and trip summaries stay on this device, separately for guests and each Google profile. Online map providers receive the area you view. Signing out does not erase history.")
                        Button("Open Settings") {
                            if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
                        }
                    }
                }.navigationTitle("ZonePilot GPS")
                .toolbar { Button("Done") { model.info = false } }
            }
        }
    }
}

struct WebMap: UIViewRepresentable {
    let model: Navigator
    func makeUIView(context: Context) -> WKWebView { model.web }
    func updateUIView(_ view: WKWebView, context: Context) {}
}

@MainActor
final class Navigator: NSObject, ObservableObject, WKNavigationDelegate, WKUIDelegate, @preconcurrency CLLocationManagerDelegate {
    static let home = URL(string: "https://school-zone-gps.luciano-barrios.workers.dev/")!
    @Published var info = false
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
    var authBusy = false
    private var active = true
    private var monitor: Timer?
    private var attempt = 0

    override init() {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        let bridge = """
        window.zonePilotGoogle = \(Self.googleEnabled);
        window.addEventListener('load', () => {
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
        web = WKWebView(frame: .zero, configuration: config)
        super.init()
        recorder.owner = self
        config.userContentController.add(WeakHandler(self), name: "tripGPS")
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
        let insets = webView.window?.safeAreaInsets ?? webView.safeAreaInsets
        let script = "document.documentElement.style.setProperty('--top','\(Int(insets.top))px');document.documentElement.style.setProperty('--bottom','\(Int(insets.bottom))px')"
        webView.evaluateJavaScript(script, completionHandler: nil)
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
        UIApplication.shared.isIdleTimerDisabled = active && following
        if value && following {
            web.evaluateJavaScript("window.zonePilotResume?.()", completionHandler: nil)
        }
    }
    func setFollowing(_ value: Bool) {
        if !value {
            TurnSpeaker.shared.configure(false)
            if #available(iOS 16.2, *) { (live as? RouteSession)?.stop() }
        }
        following = value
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
        if message.name == "tripGPS" {
            if let msg = message.body as? [String:String] { model?.recorder.command(msg) }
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
            switch message.body as? String {
            case "googleSignIn", "googleSignOut", "googleRestore":
                if let command = message.body as? String { model?.accountAction(command) }
            case "about": model?.info = true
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
