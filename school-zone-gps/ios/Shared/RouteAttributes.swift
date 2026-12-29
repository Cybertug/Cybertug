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

@available(iOS 16.2, *)
struct DriveAttributes: ActivityAttributes {
    var session = UUID().uuidString
    struct ContentState: Codable, Hashable {
        var start: Date
        var elapsed: Int
        var miles: String
        var altitude: String
        var speed: String
        var paused: Bool
    }
}

extension Notification.Name {
    static let driveAction = Notification.Name("ZonePilot.driveAction")
}

@available(iOS 17.0, *)
struct DriveAction: LiveActivityIntent {
    static var title: LocalizedStringResource = "Control trip recording"
    static var openAppWhenRun: Bool = false
    @Parameter(title: "Session") var session: String
    @Parameter(title: "Action") var action: String
    init() {}
    init(_ id: String, _ command: String) { session = id; action = command }
    @MainActor func perform() async throws -> some IntentResult {
        let cards = Activity<DriveAttributes>.activities.filter { $0.attributes.session == session }
        guard !cards.isEmpty else { return .result() }
        NotificationCenter.default.post(name: .driveAction, object: session, userInfo: ["action":action])
        if action == "stop" {
            for card in cards { await card.end(nil, dismissalPolicy: .immediate) }
        }
        return .result()
    }
}
