import SwiftUI
import WidgetKit
import ActivityKit
import AppIntents

private struct ExitRouteButton: View {
    let id: String?
    var body: some View {
        if #available(iOS 17.0, *), let id {
            Button(intent: EndZonePilotRoute(id)) {
                Text("Exit").font(.body.bold()).frame(minWidth: 44, minHeight: 30)
            }.buttonStyle(.borderedProminent).tint(.red)
        }
    }
}

@main
struct ZoneWidgets: WidgetBundle {
    var body: some Widget { RouteWidget(); DriveWidget() }
}

struct RouteWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: RouteAttributes.self) { context in
            HStack(spacing: 14) {
                Image(systemName: context.isStale ? "location.slash" : context.state.symbol)
                    .font(.system(size: 34, weight: .bold)).foregroundStyle(.mint)
                    .frame(width: 40)
                VStack(alignment: .leading, spacing: 4) {
                    Text(context.isStale ? "Open ZonePilot for an update" : context.state.instruction)
                        .font(.title3.bold()).lineLimit(2).minimumScaleFactor(0.8)
                    if !context.isStale {
                        HStack(spacing: 8) {
                            Text(context.state.distance).bold().foregroundStyle(.mint)
                            if let eta = context.state.eta {
                                Text(eta, style: .time)
                                Text(context.state.remaining)
                            }
                        }.font(.subheadline).monospacedDigit().lineLimit(1).minimumScaleFactor(0.8)
                    }
                }
                Spacer(minLength: 0)
                ExitRouteButton(id: context.attributes.sessionID)
            }.padding(16).foregroundStyle(.white)
             .activityBackgroundTint(Color(red: 0.03, green: 0.13, blue: 0.15))
             .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { ctx in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Image(systemName: ctx.isStale ? "location.slash" : ctx.state.symbol).font(.largeTitle.bold()).foregroundStyle(.mint)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    if !ctx.isStale { Text(ctx.state.distance).font(.title2.bold()).foregroundStyle(.mint) }
                }
                DynamicIslandExpandedRegion(.bottom) {
                    HStack(spacing: 10) {
                        VStack(alignment: .leading, spacing: 4) {
                        Text(ctx.isStale ? "Open ZonePilot for an update" : ctx.state.instruction).font(.title2.bold()).lineLimit(2).minimumScaleFactor(0.78)
                        if !ctx.isStale, let eta = ctx.state.eta {
                            HStack { Text(eta, style: .time); Text(ctx.state.remaining) }.font(.body).monospacedDigit().lineLimit(1).minimumScaleFactor(0.8)
                        }
                        }.frame(maxWidth: .infinity, alignment: .leading)
                        ExitRouteButton(id: ctx.attributes.sessionID)
                    }
                }
            } compactLeading: {
                Image(systemName: ctx.isStale ? "location.slash" : ctx.state.symbol).resizable().scaledToFit().frame(width: 25, height: 25).fontWeight(.bold).foregroundStyle(.mint)
            } compactTrailing: {
                let distance = ctx.isStale ? "Open" : ctx.state.distance
                ViewThatFits(in: .horizontal) {
                    Text(distance).font(.system(size: 20, weight: .bold, design: .rounded)).fixedSize()
                    Text(distance).font(.system(size: 19, weight: .bold)).fontWidth(.condensed).fixedSize()
                    Text(distance).font(.system(size: 17, weight: .semibold)).minimumScaleFactor(0.65)
                }.lineLimit(1).monospacedDigit()
            } minimal: {
                Image(systemName: ctx.isStale ? "location.slash" : ctx.state.symbol).font(.system(size: 19, weight: .bold)).foregroundStyle(.mint)
            }
        }
    }
}

struct DriveWidget: Widget {
    private func title(_ date: Date) -> String {
        let clock = Calendar.current.component(.hour, from:date)
        let period = clock < 6 || clock >= 20 ? "Night" : clock < 12 ? "Morning" : clock < 17 ? "Afternoon" : "Evening"
        return date.formatted(.dateTime.weekday(.wide).locale(Locale(identifier:"en_US"))) + " " + period + " Drive"
    }
    @ViewBuilder private func panel(_ ctx: ActivityViewContext<DriveAttributes>) -> some View {
        let s = ctx.state
        VStack(spacing: 12) {
            HStack {
                Image(systemName: "car.fill").foregroundStyle(.yellow)
                Text(s.paused ? "Trip paused" : ctx.isStale ? "Check GPS" : title(s.start)).font(.headline).lineLimit(2).minimumScaleFactor(0.8)
                Spacer()
                if #available(iOS 17.0, *) {
                    Button(intent: DriveAction(ctx.attributes.session,s.paused ? "resume" : "pause")) {
                        Image(systemName:s.paused ? "play.fill" : "pause.fill").frame(width:28,height:30)
                    }.buttonStyle(.bordered).tint(.yellow).accessibilityLabel(s.paused ? "Resume" : "Pause")
                    Button(intent: DriveAction(ctx.attributes.session,"stop")) {
                        Image(systemName:"stop.fill").frame(width:28,height:30)
                    }.buttonStyle(.borderedProminent).tint(.red).accessibilityLabel("Stop and save")
                }
            }
            HStack(spacing:4) {
                VStack(alignment:.leading) {
                    Text("TIME").font(.caption2).foregroundStyle(.yellow)
                    if s.paused || ctx.isStale {
                        Text(String(format:"%d:%02d:%02d",s.elapsed/3600,s.elapsed/60%60,s.elapsed%60))
                    } else { Text(s.start,style:.timer) }
                }.frame(maxWidth:.infinity,alignment:.leading)
                metric("DISTANCE",s.miles)
                metric("ALTITUDE",ctx.isStale ? "—" : s.altitude)
                metric("SPEED",ctx.isStale || s.paused ? "—" : s.speed)
            }.font(.body.bold()).monospacedDigit().lineLimit(1).minimumScaleFactor(0.65)
        }.foregroundStyle(.white)
    }
    private func metric(_ label:String,_ value:String) -> some View {
        VStack(alignment:.leading) {
            Text(label).font(.caption2).foregroundStyle(.yellow)
            Text(value)
        }.frame(maxWidth:.infinity,alignment:.leading)
    }
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: DriveAttributes.self) { ctx in
            panel(ctx).padding(16).activityBackgroundTint(Color(red:0.06,green:0.10,blue:0.15))
        } dynamicIsland: { ctx in
            DynamicIsland {
                DynamicIslandExpandedRegion(.bottom) { panel(ctx) }
            } compactLeading: {
                Image(systemName: ctx.state.paused ? "pause.fill" : "car.fill").foregroundStyle(.yellow)
            } compactTrailing: {
                Text(ctx.state.miles).font(.caption.bold()).minimumScaleFactor(0.7)
            } minimal: {
                Image(systemName:"car.fill").foregroundStyle(.yellow)
            }
        }
    }
}
