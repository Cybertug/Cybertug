import SwiftUI
import AVFoundation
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
    private let url = Bundle.main.url(forResource: UIDevice.current.userInterfaceIdiom == .pad
                                       ? "IntroPad" : "IntroPhone", withExtension: "mp4")

    var body: some View {
        ZStack {
            AgreementGate()
                .allowsHitTesting(finished)
                .accessibilityHidden(!finished)
            if !finished {
                Group {
                    if let url, !reduced {
                        IntroMovie(url: url) { finished = true }
                            .accessibilityLabel("ZonePilot GPS")
                            .onTapGesture { finished = true }
                    } else {
                        PilotSplash()
                    }
                }
                .ignoresSafeArea()
                .transition(.opacity)
                .zIndex(2)
                .task {
                    // Also release the UI if decoding stalls or playback is interrupted.
                    let delay: UInt64 = reduced || url == nil ? 450_000_000 : 3_000_000_000
                    try? await Task.sleep(nanoseconds: delay)
                    if !Task.isCancelled { finished = true }
                }
            }
        }
        .animation(reduced ? nil : .easeOut(duration: 0.18), value: finished)
    }
}

private struct IntroMovie: UIViewRepresentable {
    let url: URL
    let finish: () -> Void

    final class Screen: UIView {
        let movie = AVPlayerLayer()
        let backdrop = CAGradientLayer()
        let blend = CAGradientLayer()
        var events: [NSObjectProtocol] = []

        override func layoutSubviews() {
            super.layoutSubviews()
            guard bounds.width > 0, bounds.height > 0 else { return }
            CATransaction.begin()
            CATransaction.setDisableActions(true)
            backdrop.frame = bounds
            let aspect: CGFloat = traitCollection.userInterfaceIdiom == .pad ? 304.0/464 : 160.0/348
            let available = bounds.height - max(0, safeAreaInsets.bottom - bounds.height * 0.015)
            let h = min(available, bounds.width / aspect)
            let w = h * aspect
            movie.frame = CGRect(x: bounds.midX - w/2, y: (available - h)/2, width: w, height: h)
            blend.frame = movie.bounds
            let wide = bounds.width > w + 1
            blend.startPoint = wide ? CGPoint(x: 0, y: 0.5) : CGPoint(x: 0.5, y: 0)
            blend.endPoint = wide ? CGPoint(x: 1, y: 0.5) : CGPoint(x: 0.5, y: 1)
            blend.locations = wide ? [0, 0.12, 0.88, 1] : [0, 0.02, 0.98, 1]
            CATransaction.commit()
        }

        func stop() {
            events.forEach { NotificationCenter.default.removeObserver($0) }
            events.removeAll()
            movie.player?.pause()
            movie.player = nil
        }
    }

    func makeUIView(context: Context) -> Screen {
        let view = Screen()
        let colors: [Int] = [0x081528, 0x163456, 0x245386, 0x705564, 0xECA338]
        view.backdrop.colors = colors.map { rgb -> CGColor in
            let red = CGFloat(rgb >> 16) / 255
            let green = CGFloat((rgb >> 8) & 255) / 255
            let blue = CGFloat(rgb & 255) / 255
            return UIColor(red: red, green: green, blue: blue, alpha: 1).cgColor
        }
        view.backdrop.locations = [0, 0.25, 0.55, 0.8, 1]
        view.layer.addSublayer(view.backdrop)
        view.blend.colors = [UIColor.clear, .black, .black, .clear].map { $0.cgColor }
        view.movie.mask = view.blend
        view.movie.videoGravity = .resizeAspect
        view.layer.addSublayer(view.movie)
        let item = AVPlayerItem(url: url)
        let player = AVPlayer(playerItem: item)
        player.isMuted = true
        player.actionAtItemEnd = .pause
        view.movie.player = player
        for name in [AVPlayerItem.didPlayToEndTimeNotification, AVPlayerItem.failedToPlayToEndTimeNotification] {
            view.events.append(NotificationCenter.default.addObserver(forName: name, object: item, queue: .main) { _ in
                finish()
            })
        }
        player.play()
        return view
    }

    func updateUIView(_ view: Screen, context: Context) {}
    static func dismantleUIView(_ view: Screen, coordinator: ()) { view.stop() }
}

struct PilotSplash: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var drawn = false
    private let gold = Color(red: 1, green: 0.83, blue: 0.23)

    var body: some View {
        GeometryReader { frame in
            let side = min(frame.size.width, frame.size.height)
            let size = min(124, side * 0.4)
            let compact = frame.size.height < 460
            ZStack {
                Color("LaunchNavy")
                RadialGradient(colors: [Color(red: 0.10, green: 0.27, blue: 0.35), .clear],
                               center: UnitPoint(x: 0.5, y: 0.38), startRadius: 0, endRadius: side * 0.84)
                Canvas { context, bounds in
                    let center = CGPoint(x: bounds.width * 0.5, y: bounds.height * 0.38)
                    for i in 1...8 {
                        let radius = side * (0.23 + CGFloat(i) * 0.105)
                        let rect = CGRect(x: center.x - radius, y: center.y - radius,
                                          width: radius * 2, height: radius * 2)
                        context.stroke(Path(ellipseIn: rect), with: .color(.white.opacity(0.055)), lineWidth: 0.8)
                    }
                }.accessibilityHidden(true)
                VStack(spacing: compact ? 12 : 23) {
                    Image("ZonePilotLogo", bundle: .main)
                        .renderingMode(.original)
                        .resizable().scaledToFit()
                        .frame(width: size, height: size)
                        .shadow(color: .black.opacity(0.24), radius: 16, y: 8)
                        .accessibilityHidden(true)
                    VStack(spacing: 4) {
                        Text("ZonePilot").font(.system(size: size * 0.41, weight: .bold, design: .rounded))
                            .tracking(-1).foregroundStyle(.white)
                        Text("GPS").font(.system(size: size * 0.16, weight: .bold)).tracking(5)
                            .padding(.leading, 5).foregroundStyle(gold)
                    }
                    ZStack(alignment: .leading) {
                        Capsule().fill(.white.opacity(0.16))
                        Capsule().fill(gold).scaleEffect(x: drawn || reduceMotion ? 1 : 0, y: 1, anchor: .leading)
                    }
                    .frame(width: size * 1.22, height: 3)
                    .accessibilityHidden(true)
                }
                .offset(y: compact ? -10 : -22)
                VStack {
                    Spacer()
                    if compact && frame.size.height < 380 {
                        EmptyView()
                    } else {
                        Text("Tallor Technologies").tracking(0.7)
                    }
                }
                .font(.footnote.weight(.medium)).foregroundStyle(.white.opacity(0.76))
                .padding(.bottom, max(22, frame.safeAreaInsets.bottom + 12))
            }
            .accessibilityElement(children: .combine)
        }
        .ignoresSafeArea()
        .onAppear {
            if !reduceMotion { withAnimation(.easeOut(duration: 0.72)) { drawn = true } }
        }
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
        .fullScreenCover(item: $model.alertDestination) { GoogleAlertScreen(destination: $0) }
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
    @Published var alertDestination: AlertDestination?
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
        window.zonePilotAlerts = \(GoogleAlertScreen.ready);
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
        guard !recording else { return }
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
        recorder.stop()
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
            if let data = message.body as? [String: Any], data["command"] as? String == "trafficAlerts",
               let model, !model.following, model.alertDestination == nil, GoogleAlertScreen.ready {
                model.alertDestination = AlertDestination(data)
                return
            }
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
