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
        map.preferredConfiguration = MKStandardMapConfiguration(elevationStyle: .realistic, emphasisStyle: .muted)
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
        trip = nil
        previous = ""
        path = []
        vehicle.isHidden = true
        map.removeOverlays(map.overlays)
        upcoming = nil
        idle()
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
            map.setUserTrackingMode(.none, animated:false)
            map.showsUserLocation = false
            map.removeOverlays(map.overlays)
            map.addOverlay(MKPolyline(coordinates:coords,count:coords.count))
            previous = ""
            if session == nil {
                let choice = CPRouteChoice(summaryVariants:["ZonePilot"],additionalInformationVariants:[],selectionSummaryVariants:["Selected route"])
                let end = MKMapItem(placemark:MKPlacemark(coordinate:last))
                end.name = "Destination"
                let t = CPTrip(origin:MKMapItem.forCurrentLocation(),destination:end,routeChoices:[choice])
                trip = t
                session = template.startNavigationSession(for:t)
                template.leadingNavigationBarButtons = [CPBarButton(title:"End") { [weak self] _ in
                    Self.phone?.evaluateJavaScript("document.getElementById('exit')?.click()", completionHandler:nil)
                    self?.reset()
                }]
            }
        }
        guard let session, let trip, let index = d["idx"] as? Int, path.indices.contains(index) else { return }
        if let upcoming { map.removeOverlay(upcoming) }
        let rest = [center] + Array(path[index...])
        let blue = MKPolyline(coordinates:rest,count:rest.count)
        upcoming = blue
        map.addOverlay(blue)
        vehicle.isHidden = false
        map.setCamera(MKMapCamera(lookingAtCenter:center,fromDistance:750,pitch:57,heading:d["course"] as? Double ?? 0),animated:false)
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
        renderer.strokeColor = line === upcoming ? .systemBlue : .systemGray
        renderer.lineWidth = line === upcoming ? 8 : 6
        return renderer
    }
}
