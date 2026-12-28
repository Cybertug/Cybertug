import SwiftUI
import GoogleMaps
import GoogleNavigation
import CoreLocation

struct AlertDestination: Identifiable {
    let id = UUID()
    let point: CLLocationCoordinate2D
    let title: String
    let highways: Bool
    let tolls: Bool

    init?(_ data: [String: Any]) {
        guard data["strict"] as? Bool == false,
              let lat = data["lat"] as? Double, let lon = data["lon"] as? Double,
              (24...31.1).contains(lat), (-87.8 ... -79.8).contains(lon),
              let h = data["highways"] as? Bool, let t = data["tolls"] as? Bool,
              let name = data["title"] as? String, !name.isEmpty else { return nil }
        point = CLLocationCoordinate2D(latitude: lat, longitude: lon)
        title = String(name.prefix(180))
        highways = h
        tolls = t
    }
}

@MainActor
struct GoogleAlertScreen: View {
    let destination: AlertDestination
    @Environment(\.dismiss) private var dismiss
    @State private var confirmed = false
    @State private var error: String?
    static let ready: Bool = {
        guard let url = Bundle.main.url(forResource: "NavigationKey", withExtension: "txt"),
              let raw = try? String(contentsOf: url, encoding: .utf8) else { return false }
        let key = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        return !key.isEmpty && GMSServices.provideAPIKey(key)
    }()

    var body: some View {
        VStack(spacing: 0) {
            HStack {
                Text("Google traffic alerts").font(.headline)
                Spacer()
                Button("Exit") { dismiss() }.buttonStyle(.borderedProminent).tint(.red)
            }.padding(.horizontal).frame(minHeight: 52)
            if let error {
                Spacer()
                Text(error).multilineTextAlignment(.center).padding()
                Button("Back to ZonePilot") { dismiss() }
                Spacer()
            } else if confirmed {
                GoogleGuidance(destination: destination) { error = $0 }
            } else {
                ScrollView {
                    VStack(alignment: .leading, spacing: 20) {
                        Label("From your current location", systemImage: "location.fill")
                        Text(destination.title).font(.title2.bold())
                        Label("School avoidance is off", systemImage: "exclamationmark.triangle.fill").font(.headline)
                        Text("Google calculates its own route and may change it during the trip. This mode does not check school zones. Your location and destination are sent to Google.")
                        Text("Traffic alerts, police reports, cameras and road hazards depend on local coverage. Tap the report button during guidance to share an incident where available.")
                        if destination.highways { Label("Avoid freeways", systemImage: "checkmark") }
                        if destination.tolls { Label("Avoid tolls", systemImage: "checkmark") }
                        Button("Start Google navigation") {
                            let auth = CLLocationManager().authorizationStatus
                            guard auth == .authorizedWhenInUse || auth == .authorizedAlways else {
                                error = "Allow location access in Settings to start navigation."
                                return
                            }
                            confirmed = true
                        }.buttonStyle(.borderedProminent).controlSize(.large)
                    }.frame(maxWidth: 520, alignment: .leading).padding(24)
                }
            }
        }
    }
}

private struct GoogleGuidance: UIViewControllerRepresentable {
    let destination: AlertDestination
    let fail: (String) -> Void
    func makeUIViewController(context: Context) -> GuideController {
        let controller = GuideController()
        controller.destination = destination
        controller.fail = fail
        return controller
    }
    func updateUIViewController(_ controller: GuideController, context: Context) {}
    static func dismantleUIViewController(_ controller: GuideController, coordinator: ()) {
        controller.stop()
    }
}

private final class GuideController: UIViewController {
    var destination: AlertDestination!
    var fail: ((String) -> Void)?
    private let map = GMSMapView(options: GMSMapViewOptions())
    private var started = false
    private var cancelled = false
    private var timeout: Task<Void, Never>?
    private let spinner = UIActivityIndicatorView(style: .large)

    override func loadView() {
        view = map
        spinner.translatesAutoresizingMaskIntoConstraints = false
        map.addSubview(spinner)
        NSLayoutConstraint.activate([spinner.centerXAnchor.constraint(equalTo: map.centerXAnchor),
                                     spinner.centerYAnchor.constraint(equalTo: map.centerYAnchor)])
        spinner.startAnimating()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        guard !started else { return }
        started = true
        GMSNavigationServices.showTermsAndConditionsDialogIfNeeded(withCompanyName: "Tallor Technologies") { [weak self] accepted in
            guard let self, !self.cancelled else { return }
            guard accepted else { self.fail?("Google navigation terms were not accepted."); return }
            self.begin()
        }
    }

    private func begin() {
        map.isNavigationEnabled = true
        guard let nav = map.navigator,
              let goal = GMSNavigationWaypoint(location: destination.point, title: destination.title) else {
            fail?("Google navigation is unavailable.")
            return
        }
        // Show incident callouts on nearby roads as well as along the selected route.
        map.isTrafficEnabled = true
        map.settings.showsIncidentCards = true
        map.settings.isNavigationReportIncidentButtonEnabled = true
        nav.shouldDisplayPrompts = true
        nav.avoidsHighways = destination.highways
        nav.avoidsTolls = destination.tolls
        nav.stopGuidanceAtArrival = true
        timeout = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 35_000_000_000)
            guard !Task.isCancelled else { return }
            self?.fail?("Google navigation timed out. Check GPS and your connection.")
        }
        nav.setDestinations([goal]) { [weak self] status in
            guard let self, !self.cancelled else { return }
            self.timeout?.cancel()
            self.spinner.stopAnimating()
            guard status == .OK else {
                self.fail?("Google could not start this route. Check your location and connection.")
                return
            }
            self.map.navigator?.isGuidanceActive = true
            self.map.cameraMode = .following
        }
    }

    func stop() {
        cancelled = true
        timeout?.cancel()
        fail = nil
        map.navigator?.isGuidanceActive = false
        map.navigator?.clearDestinations()
        map.isNavigationEnabled = false
    }
}
