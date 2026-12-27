import SwiftUI
import WidgetKit
import ActivityKit

@main
struct RouteWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: RouteAttributes.self) { context in
            HStack(spacing: 14) {
                Image(systemName: context.isStale ? "location.slash" : context.state.symbol)
                    .font(.system(size: 29, weight: .bold)).foregroundStyle(.mint)
                    .frame(width: 40)
                VStack(alignment: .leading, spacing: 4) {
                    Text(context.isStale ? "Open ZonePilot for an update" : context.state.instruction)
                        .font(.headline).lineLimit(2).minimumScaleFactor(0.8)
                    if !context.isStale {
                        HStack(spacing: 8) {
                            Text(context.state.distance).bold().foregroundStyle(.mint)
                            if let eta = context.state.eta {
                                Text(eta, style: .time)
                                Text(context.state.remaining)
                            }
                        }.font(.caption).monospacedDigit().lineLimit(1).minimumScaleFactor(0.8)
                    }
                }
                Spacer(minLength: 0)
            }.padding(16).foregroundStyle(.white)
             .activityBackgroundTint(Color(red: 0.03, green: 0.13, blue: 0.15))
             .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { ctx in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Image(systemName: ctx.isStale ? "location.slash" : ctx.state.symbol).font(.title).foregroundStyle(.mint)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    if !ctx.isStale { Text(ctx.state.distance).font(.headline).foregroundStyle(.mint) }
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(ctx.isStale ? "Open ZonePilot for an update" : ctx.state.instruction).font(.headline).lineLimit(2)
                        if !ctx.isStale, let eta = ctx.state.eta {
                            HStack { Text(eta, style: .time); Text(ctx.state.remaining) }.font(.caption)
                        }
                    }.frame(maxWidth: .infinity, alignment: .leading)
                }
            } compactLeading: {
                Image(systemName: ctx.isStale ? "location.slash" : ctx.state.symbol).foregroundStyle(.mint)
            } compactTrailing: {
                Text(ctx.isStale ? "GPS" : ctx.state.distance).font(.caption2).monospacedDigit().minimumScaleFactor(0.7)
            } minimal: {
                Image(systemName: ctx.isStale ? "location.slash" : ctx.state.symbol).foregroundStyle(.mint)
            }
        }
    }
}
