import ActivityKit
import CoreLocation
import Foundation
import UIKit

private struct Guide: Decodable {
    struct Turn: Decodable {
        let action: String
        let turn: String
        let end: Double
    }
    let commands: [Turn]
    let points: [[Double]]
    let meters: Double
    let seconds: Double
    let partial: Bool
}

@available(iOS 16.2, *)
@MainActor
final class RouteSession: NSObject, @preconcurrency CLLocationManagerDelegate {
    private let location = CLLocationManager()
    private var card: Activity<RouteAttributes>?
    private var guide: Guide?
    private var index = 0
    private var lastSent = Date.distantPast
    private var lastAction = ""
    private var timeout: Timer?
    private var started = Date()
    private var monitor: Task<Void, Never>?

    override init() {
        super.init()
        location.delegate = self
        location.activityType = .automotiveNavigation
        location.desiredAccuracy = kCLLocationAccuracyBestForNavigation
        location.distanceFilter = kCLDistanceFilterNone
        location.pausesLocationUpdatesAutomatically = false
        location.showsBackgroundLocationIndicator = true
    }

    var sessionID: String? { card?.attributes.sessionID }

    private static let dismissals = DispatchGroup()

    // Only wait on process termination. Normal exits and app switches never block.
    static func finishBeforeTermination() {
        _ = dismissals.wait(timeout: .now() + .milliseconds(750))
    }

    static func clearOrphans(including current: Activity<RouteAttributes>? = nil) {
        // Snapshot before scheduling so a newly started route is never ended.
        var pending = Activity<RouteAttributes>.activities
        if let current, !pending.contains(where: { $0.id == current.id }) { pending.append(current) }
        for old in pending {
            let group = dismissals
            group.enter()
            // A task inherited from MainActor can be stranded on the last run loop.
            Task.detached(priority: .userInitiated) {
                defer { group.leave() }
                await old.end(nil, dismissalPolicy: .immediate)
            }
        }
    }

    func begin(_ raw: String) {
        guard raw.utf8.count < 16000000,
              let decoded = try? JSONDecoder().decode(Guide.self, from: Data(raw.utf8)),
              !decoded.points.isEmpty, decoded.points.count <= 100000,
              decoded.points.allSatisfy({ $0.count == 9 && $0[8] >= 0 && $0[8] < Double(decoded.commands.count) }),
              ActivityAuthorizationInfo().areActivitiesEnabled,
              [.authorizedWhenInUse, .authorizedAlways].contains(location.authorizationStatus)
        else { stop(); return }
        TurnSpeaker.shared.reset()
        guide = decoded
        index = 0
        lastSent = .distantPast
        if card == nil {
            let state = RouteAttributes.ContentState(instruction: "Finding your position", symbol: "location.fill", distance: "GPS", eta: nil, remaining: "")
            do {
                let activity = try Activity.request(attributes: RouteAttributes(), content: ActivityContent(state: state, staleDate: Date().addingTimeInterval(20)), pushType: nil)
                card = activity
                started = Date()
                monitor = Task { [weak self] in
                    for await state in activity.activityStateUpdates {
                        if Task.isCancelled { return }
                        if state == .ended || state == .dismissed {
                            if self?.card?.id == activity.id { self?.stop() }
                            return
                        }
                    }
                }
            } catch { guide = nil; return }
        }
        location.allowsBackgroundLocationUpdates = true
        location.startUpdatingLocation()
        timeout?.invalidate()
        timeout = Timer.scheduledTimer(withTimeInterval: 8 * 3600, repeats: false) { [weak self] _ in
            Task { @MainActor in self?.stop() }
        }
        if let fix = location.location { update(fix) }
    }

    func stop() {
        TurnSpeaker.shared.silence()
        monitor?.cancel()
        monitor = nil
        location.stopUpdatingLocation()
        location.allowsBackgroundLocationUpdates = false
        timeout?.invalidate()
        timeout = nil
        guide = nil
        Self.clearOrphans(including: card)
        card = nil
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        if let fix = locations.last { update(fix) }
    }
    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if manager.authorizationStatus == .denied || manager.authorizationStatus == .restricted { stop() }
    }

    private func update(_ fix: CLLocation) {
        guard let g = guide, let activity = card else { return }
        if Date().timeIntervalSince(started) > 28800 { stop(); return }
        guard abs(fix.timestamp.timeIntervalSinceNow) < 15, fix.horizontalAccuracy >= 0, fix.horizontalAccuracy <= 50 else { return }
        let lat = fix.coordinate.latitude, lon = fix.coordinate.longitude
        let scale = 111195 * cos(lat * .pi / 180)
        var best = Double.infinity, chosen = index, fraction = 0.0
        for (i, p) in g.points.enumerated() {
            let u = (p[0]-lon)*scale, v = (p[1]-lat)*111195
            let dx = (p[2]-p[0])*scale, dy = (p[3]-p[1])*111195
            let k = min(1, max(0, -(u*dx+v*dy)/max(0.00001, dx*dx+dy*dy)))
            let d = hypot(u+k*dx,v+k*dy)
            if d < best-0.5 || (abs(d-best) <= 0.5 && abs(i-index) < abs(chosen-index)) {
                best = d; chosen = i; fraction = k
            }
        }
        var state = RouteAttributes.ContentState(instruction: "Off route · Open ZonePilot to recalculate", symbol: "location.slash.fill", distance: "GPS", eta: nil, remaining: "")
        if best <= 55 {
            index = chosen
            let p = g.points[index], cmd = g.commands[Int(p[8])]
            let at = p[4]+fraction*(p[5]-p[4])
            let remain = max(0, g.meters-at)
            let seconds = max(0, g.seconds-p[6]-fraction*(p[7]-p[6]))
            let feet = max(0, cmd.end-at)*3.28084
            if UIApplication.shared.applicationState != .active && best <= 30 && fix.horizontalAccuracy <= 40 {
                TurnSpeaker.shared.announce(Int(p[8]), cmd.action, feet, max(0, fix.speed))
            }
            let arrow: String
            if cmd.turn.contains("left") { arrow = "arrow.turn.up.left" }
            else if cmd.turn.contains("right") { arrow = "arrow.turn.up.right" }
            else if cmd.turn == "arrive" { arrow = "flag.checkered" }
            else if cmd.turn == "uturn" { arrow = "arrow.uturn.down" }
            else { arrow = "arrow.up" }
            if remain < 22 && best < 25 { stop(); return }
            state = RouteAttributes.ContentState(
                instruction: String(cmd.action.prefix(130)), symbol: arrow,
                distance: feet > 1000 ? String(format: "%.1f mi", feet/5280) : "\(Int((feet/10).rounded())*10) ft",
                eta: Date().addingTimeInterval(seconds),
                remaining: String(format: "%.0f min · %.1f mi", ceil(seconds/60), remain/1609.344))
        }
        if best > 55 { TurnSpeaker.shared.silence() }
        guard lastAction != state.instruction || Date().timeIntervalSince(lastSent) >= 5 else { return }
        lastAction = state.instruction
        lastSent = Date()
        let content = ActivityContent(state: state, staleDate: Date().addingTimeInterval(20))
        Task { await activity.update(content) }
    }
}
