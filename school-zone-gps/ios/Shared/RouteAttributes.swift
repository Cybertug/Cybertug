import Foundation
import ActivityKit

@available(iOS 16.2, *)
struct RouteAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var instruction: String
        var symbol: String
        var distance: String
        var eta: Date?
        var remaining: String
    }
}
