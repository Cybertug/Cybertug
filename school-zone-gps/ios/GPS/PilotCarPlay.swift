import CarPlay
import MapKit
import WebKit

// Only the accepted phone route is shared. Never calculate a separate car route.
@MainActor
final class PilotCarPlay: UIResponder, CPTemplateApplicationSceneDelegate, CPMapTemplateDelegate, MKMapViewDelegate {
    static weak var connected: PilotCarPlay?
    static weak var phone: WKWebView?
    private var window: CPWindow?
    private var controller: CPInterfaceController?
    private let template = CPMapTemplate()
    private let map = MKMapView()
    private var path = [CLLocationCoordinate2D]()
    private var session: CPNavigationSession?
    private var trip: CPTrip?
    private var upcoming: MKPolyline?
    private var progress: CGFloat = 0
    private var lastDashboard = Date.distantPast
    private var lastFix: CLLocation?
    private var cameraTarget: CLLocation?
    private var bearing = 0.0
    private var freshness: Timer?
    private var previous = ""
    private let badge = SpeedBadge()
    private let vehicle = UIImageView(image: UIImage(systemName: "location.north.fill"))

    func templateApplicationScene(_ scene: CPTemplateApplicationScene, didConnect interfaceController: CPInterfaceController, to window: CPWindow) {
        Self.connected = self
        self.window = window
        controller = interfaceController
        let screen = UIViewController()
        screen.view = map
        map.delegate = self
        map.showsCompass = false
        map.preferredConfiguration = MKStandardMapConfiguration(elevationStyle: .flat, emphasisStyle: .muted)
        map.addSubview(vehicle)
        vehicle.translatesAutoresizingMaskIntoConstraints = false
        vehicle.tintColor = .systemBlue
        vehicle.backgroundColor = .white
        vehicle.layer.cornerRadius = 19
        vehicle.contentMode = .center
        vehicle.isHidden = true
        badge.translatesAutoresizingMaskIntoConstraints = false
        map.addSubview(badge)
        NSLayoutConstraint.activate([
            badge.leadingAnchor.constraint(equalTo: map.safeAreaLayoutGuide.leadingAnchor, constant: 8),
            badge.bottomAnchor.constraint(equalTo: map.safeAreaLayoutGuide.bottomAnchor, constant: -8)])
        NSLayoutConstraint.activate([vehicle.centerXAnchor.constraint(equalTo: map.centerXAnchor),
            vehicle.centerYAnchor.constraint(equalTo: map.centerYAnchor),
            vehicle.widthAnchor.constraint(equalToConstant: 38), vehicle.heightAnchor.constraint(equalToConstant: 38)])
        window.rootViewController = screen
        window.isHidden = false
        template.mapDelegate = self
        interfaceController.setRootTemplate(template, animated: false) { [weak self] ok,_ in
            guard ok else { return }
            self?.idle()
            Self.phone?.evaluateJavaScript("window.zpDashboardRefresh?.()", completionHandler: nil)
            SpeedGuide.shared.refresh()
        }
    }
    func speed(_ reading: SpeedReading?) { badge.show(reading) }
    func templateApplicationScene(_ scene: CPTemplateApplicationScene, didDisconnectInterfaceController interfaceController: CPInterfaceController, from window: CPWindow) {
        clearTracking()
        session?.cancelTrip()
        session = nil
        map.delegate = nil
        window.rootViewController = nil
        self.window = nil
        controller = nil
        Self.connected = nil
    }
    private func idle() {
        template.leadingNavigationBarButtons = [CPBarButton(title: "ZonePilot GPS") { _ in
            Self.phone?.evaluateJavaScript("window.zpDashboardRefresh?.()", completionHandler: nil)
        }]
        map.showsUserLocation = true
        map.setUserTrackingMode(.followWithHeading, animated: false)
    }
    func mapTemplateDidCancelNavigation(_ mapTemplate: CPMapTemplate) {
        guard session != nil else { return }
        session = nil
        Self.phone?.evaluateJavaScript("document.getElementById('exit')?.click()", completionHandler: nil)
        reset()
    }
    private func reset() {
        let old = session
        session = nil
        old?.finishTrip()
        clearTracking()
        idle()
    }
    private func clearTracking() {
        freshness?.invalidate()
        freshness = nil
        lastDashboard = .distantPast
        lastFix = nil
        cameraTarget = nil
        bearing = 0
        progress = 0
        previous = ""
        path = []
        trip = nil
        vehicle.isHidden = true
        map.removeOverlays(map.overlays)
        upcoming = nil
    }

    // SpeedGuide delivers these even when speed and speed limit are unchanged.
    func nativeLocation(_ fix: CLLocation) {
        guard session != nil, fix.timestamp > (lastFix?.timestamp ?? .distantPast),
              CLLocationCoordinate2DIsValid(fix.coordinate), abs(fix.timestamp.timeIntervalSinceNow) < 3 else { return }
        lastFix = fix
        guard Date().timeIntervalSince(lastDashboard) > 2.5 else { return }
        follow(fix.coordinate, course: fix.speed > 2 && fix.courseAccuracy >= 0 ? fix.course : nil)
    }

    private func follow(_ point: CLLocationCoordinate2D, course: Double?) {
        let target = CLLocation(latitude: point.latitude, longitude: point.longitude)
        let distance = cameraTarget?.distance(from: target) ?? .infinity
        let heading = course.flatMap { (0.0..<360.0).contains($0) ? $0 : nil } ?? bearing
        let change = abs(heading - bearing)
        vehicle.isHidden = false
        guard distance >= 1 || min(change, 360 - change) >= 3 else { return }
        cameraTarget = target
        bearing = heading
        let camera = MKMapCamera(lookingAtCenter: point, fromDistance: 750, pitch: 45, heading: heading)
        map.setCamera(camera, animated: distance < 150)
    }

    private func checkFreshness() {
        guard let session, Date().timeIntervalSince(lastDashboard) > 6 else { return }
        let lost = Date().timeIntervalSince(lastFix?.timestamp ?? .distantPast) > 6
        if lost {
            vehicle.isHidden = true
            cameraTarget = nil
        }
        let message = lost ? "Waiting for GPS" : "Directions paused"
        guard previous != message else { return }
        let warning = CPManeuver()
        warning.instructionVariants = [message]
        session.upcomingManeuvers = [warning]
        previous = message
    }

    // idx identifies the end of the matched segment. Trim the existing
    // renderer instead of copying the remaining route on every GPS tick.
    private func trim(_ center: CLLocationCoordinate2D, index: Int) {
        guard let line = upcoming, index > 0 else { return }
        let a = MKMapPoint(path[index - 1]), b = MKMapPoint(path[index])
        let p = MKMapPoint(center)
        let dx = b.x - a.x, dy = b.y - a.y
        let lengthSquared = dx * dx + dy * dy
        let dot = (p.x - a.x) * dx + (p.y - a.y) * dy
        let fraction = lengthSquared > 0 ? min(1, max(0, dot / lengthSquared)) : 0
        let start = line.location(atPointIndex: index - 1)
        let end = line.location(atPointIndex: index)
        progress = start + CGFloat(fraction) * (end - start)
        (map.renderer(for: line) as? MKPolylineRenderer)?.strokeStart = progress
    }

    private func coordinate(_ a: [Double]) -> CLLocationCoordinate2D? {
        guard a.count == 2 else { return nil }
        let c = CLLocationCoordinate2D(latitude:a[1],longitude:a[0])
        return CLLocationCoordinate2DIsValid(c) ? c : nil
    }
    func receive(_ d: [String:Any]) {
        if d["end"] as? Bool == true { reset(); return }
        guard let a = d["point"] as? [Double], let center = coordinate(a) else { return }
        if let raw = d["path"] as? [[Double]], raw.count >= 2 {
            let coords = raw.compactMap { coordinate($0) }
            guard coords.count == raw.count, let last = coords.last else { return }
            path = coords
            progress = 0
            map.setUserTrackingMode(.none, animated:false)
            map.showsUserLocation = false
            map.removeOverlays(map.overlays)
            map.addOverlay(MKPolyline(coordinates:coords,count:coords.count))
            let blue = MKPolyline(coordinates: coords, count: coords.count)
            upcoming = blue
            map.addOverlay(blue)
            previous = ""
            if session == nil {
                let choice = CPRouteChoice(summaryVariants:["ZonePilot"],additionalInformationVariants:[],selectionSummaryVariants:["Selected route"])
                let end = MKMapItem(placemark:MKPlacemark(coordinate:last))
                end.name = "Destination"
                let t = CPTrip(origin:MKMapItem.forCurrentLocation(),destination:end,routeChoices:[choice])
                trip = t
                session = template.startNavigationSession(for:t)
                freshness = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
                    Task { @MainActor in self?.checkFreshness() }
                }
                template.leadingNavigationBarButtons = [CPBarButton(title:"End") { [weak self] _ in
                    Self.phone?.evaluateJavaScript("document.getElementById('exit')?.click()", completionHandler:nil)
                    self?.reset()
                }]
            }
        }
        guard let session, let trip, let index = d["idx"] as? Int, path.indices.contains(index) else { return }
        lastDashboard = Date()
        trim(center, index: index)
        follow(center, course: d["course"] as? Double)
        let alert = d["alert"] as? String ?? ""
        let text = [alert,d["text"] as? String ?? ""].filter{!$0.isEmpty}.joined(separator:" · ")
        if previous != text {
            let turn = CPManeuver()
            turn.instructionVariants = [text]
            let symbol = ["↰":"arrow.turn.up.left","↱":"arrow.turn.up.right","⚑":"flag.fill","↑":"arrow.up"][d["turn"] as? String ?? ""] ?? "location.fill"
            turn.symbolImage = UIImage(systemName:symbol)
            session.upcomingManeuvers = [turn]
            previous = text
        }
        if let m = d["meters"] as? Double, let s = d["seconds"] as? Double, m >= 0, s >= 0 {
            template.updateEstimates(CPTravelEstimates(distanceRemaining:Measurement(value:m/1609.344,unit:.miles),timeRemaining:s),for:trip)
        }
    }
    func mapView(_ mapView: MKMapView, rendererFor overlay: MKOverlay) -> MKOverlayRenderer {
        guard let line = overlay as? MKPolyline else { return MKOverlayRenderer(overlay:overlay) }
        let renderer = MKPolylineRenderer(polyline:line)
        if line === upcoming { renderer.strokeStart = progress }
        renderer.strokeColor = line === upcoming ? .systemBlue : .systemGray
        renderer.lineWidth = line === upcoming ? 8 : 6
        return renderer
    }
}
