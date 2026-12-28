import Foundation
import ActivityKit
import AppIntents

@available(iOS 16.2, *)
struct RouteAttributes: ActivityAttributes {
    var sessionID: String? = UUID().uuidString
    struct ContentState: Codable, Hashable {
        var instruction: String
        var symbol: String
        var distance: String
        var eta: Date?
        var remaining: String
    }
}


extension Notification.Name {
    static let zonePilotEndRoute = Notification.Name("ZonePilot.endRoute")
}

@available(iOS 17.0, *)
struct EndZonePilotRoute: LiveActivityIntent {
    static var title: LocalizedStringResource = "End navigation"
    static var openAppWhenRun: Bool = false
    @Parameter(title: "Route") var sessionID: String
    init() {}
    init(_ id: String) { sessionID = id }

    @MainActor
    func perform() async throws -> some IntentResult {
        let matches = Activity<RouteAttributes>.activities.filter { $0.attributes.sessionID == sessionID }
        NotificationCenter.default.post(name: .zonePilotEndRoute, object: sessionID)
        for activity in matches {
            await activity.end(nil, dismissalPolicy: .immediate)
        }
        return .result()
    }
}
