import CoreLocation
import UIKit
import WebKit

struct SpeedReading: Equatable {
    var speed: Int?
    var limit: Int?
    var over: Bool { if let speed, let limit { return speed > limit }; return false }
}

/// Posted limits along the accepted route, from OpenStreetMap data served by the Valhalla router.
struct SpeedPiece {
    var points: [CLLocationCoordinate2D]
    var limits: [Int?] // limits[i] is for the segment points[i] -> points[i+1]

    /// Nearest segment travelled in the same direction. nil when the car is not on this piece.
    func match(_ here: CLLocationCoordinate2D, course: Double, reach: Double) -> (meters: Double, limit: Int?)? {
        guard points.count > 1 else { return nil }
        let kx = 111195 * cos(here.latitude * .pi / 180), ky = 111195.0
        var best: (meters: Double, limit: Int?)?
        for i in 0..<(points.count - 1) {
            let ax = (points[i].longitude - here.longitude) * kx, ay = (points[i].latitude - here.latitude) * ky
            let dx = (points[i+1].longitude - points[i].longitude) * kx, dy = (points[i+1].latitude - points[i].latitude) * ky
            let size = dx*dx + dy*dy
            guard size > 0.01 else { continue }
            let k = min(1, max(0, -(ax*dx + ay*dy) / size))
            let away = hypot(ax + k*dx, ay + k*dy)
            guard away <= reach, away < (best?.meters ?? .infinity) else { continue }
            if course >= 0 {
                let line = atan2(dx, dy) * 180 / .pi
                let turn = abs((line - course + 540).truncatingRemainder(dividingBy: 360) - 180)
                if turn > 50 { continue }
            }
            best = (away, limits[i])
        }
        return best
    }

    static func encode(_ path: [CLLocationCoordinate2D]) -> String {
        var out = "", lastLat = 0, lastLon = 0
        func put(_ value: Int) {
            var v = value < 0 ? ~(value << 1) : value << 1
            while v >= 0x20 { out.unicodeScalars.append(UnicodeScalar(UInt8((0x20 | (v & 0x1f)) + 63))); v >>= 5 }
            out.unicodeScalars.append(UnicodeScalar(UInt8(v + 63)))
        }
        for p in path {
            let lat = Int((p.latitude * 1e6).rounded()), lon = Int((p.longitude * 1e6).rounded())
            put(lat - lastLat); put(lon - lastLon)
            lastLat = lat; lastLon = lon
        }
        return out
    }

    static func decode(_ text: String) -> [CLLocationCoordinate2D] {
        var out = [CLLocationCoordinate2D](), lat = 0, lon = 0
        let bytes = Array(text.utf8)
        var at = 0
        func next() -> Int? {
            var n = 0, shift = 0
            while at < bytes.count, shift < 40 {
                let c = Int(bytes[at]) - 63
                at += 1
                guard c >= 0 else { return nil }
                n |= (c & 0x1f) << shift
                if c < 0x20 { return n & 1 == 1 ? ~(n >> 1) : n >> 1 }
                shift += 5
            }
            return nil
        }
        while at < bytes.count {
            guard let a = next(), let b = next() else { return [] }
            lat += a; lon += b
            out.append(CLLocationCoordinate2D(latitude: Double(lat) / 1e6, longitude: Double(lon) / 1e6))
        }
        return out
    }

    static func parse(_ data: Data) -> SpeedPiece? {
        guard let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let shape = json["shape"] as? String, let edges = json["edges"] as? [[String: Any]] else { return nil }
        let points = decode(shape)
        guard points.count > 1 else { return nil }
        var limits = [Int?](repeating: nil, count: points.count - 1)
        for edge in edges {
            guard let from = edge["begin_shape_index"] as? Int, let to = edge["end_shape_index"] as? Int,
                  from >= 0, to <= limits.count, from < to,
                  let value = (edge["speed_limit"] as? NSNumber)?.doubleValue, (5...90).contains(value) else { continue }
            // Signs here are always in fives, so undo any km/h rounding from the server.
            let sign = Int((value / 5).rounded()) * 5
            for i in from..<to { limits[i] = sign }
        }
        // Junctions often have no limit of their own. Bridge a short gap only when both sides agree.
        var i = 0
        while i < limits.count {
            guard limits[i] == nil else { i += 1; continue }
            var end = i, meters = 0.0
            while end < limits.count, limits[end] == nil {
                let k = cos(points[end].latitude * .pi / 180)
                meters += 111195 * hypot((points[end+1].longitude - points[end].longitude) * k, points[end+1].latitude - points[end].latitude)
                end += 1
            }
            if i > 0, end < limits.count, meters < 80, limits[i-1] == limits[end] { for j in i..<end { limits[j] = limits[end] } }
            i = end
        }
        return SpeedPiece(points: points, limits: limits)
    }
}

@MainActor
final class SpeedGuide: NSObject, @preconcurrency CLLocationManagerDelegate {
    static let shared = SpeedGuide()
    weak var web: WKWebView?
    private let location = CLLocationManager()
    private var running = false
    private var ranges = [[CLLocationCoordinate2D]]()
    private var pieces = [Int: SpeedPiece]()
    private var pending = Set<Int>()
    private var retry = [Int: Date]()
    private var generation = 0
    private var key = ""
    private var last = SpeedReading()
    private var seen = Date.distantPast
    private var clock: Timer?
    private static let endpoint = URL(string: "https://valhalla1.openstreetmap.de/trace_attributes")!

    override init() {
        super.init()
        location.delegate = self
        location.activityType = .automotiveNavigation
        location.desiredAccuracy = kCLLocationAccuracyBestForNavigation
        location.pausesLocationUpdatesAutomatically = false
    }

    func setRunning(_ value: Bool) {
        guard value != running else { return }
        running = value
        clock?.invalidate()
        clock = nil
        if value {
            guard [.authorizedWhenInUse, .authorizedAlways].contains(location.authorizationStatus) else { running = false; return }
            location.allowsBackgroundLocationUpdates = true
            location.startUpdatingLocation()
            clock = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in
                Task { @MainActor in
                    guard let self, self.running else { return }
                    // Restarting the same route does not send its path again unless asked.
                    if self.ranges.isEmpty { self.web?.evaluateJavaScript("window.zpDashboardRefresh?.()", completionHandler: nil) }
                    guard Date().timeIntervalSince(self.seen) > 6 else { return }
                    self.show(SpeedReading())
                }
            }
            show(SpeedReading(), force: true)
        } else {
            location.stopUpdatingLocation()
            location.allowsBackgroundLocationUpdates = false
            generation += 1
            key = ""
            ranges = []; pieces = [:]; pending = []; retry = [:]
            last = SpeedReading()
            web?.evaluateJavaScript("window.zpSpeed?.(null)", completionHandler: nil)
            PilotCarPlay.connected?.speed(nil)
        }
    }

    /// Receives every accepted or recalculated route.
    func route(_ raw: [[Double]]) {
        let path = raw.compactMap { p -> CLLocationCoordinate2D? in
            guard p.count == 2 else { return nil }
            let c = CLLocationCoordinate2D(latitude: p[1], longitude: p[0])
            return CLLocationCoordinate2DIsValid(c) ? c : nil
        }
        guard path.count == raw.count, let first = path.first, let end = path.last, path.count > 1 else { return }
        let id = "\(path.count),\(first.latitude),\(first.longitude),\(end.latitude),\(end.longitude)"
        guard id != key else { return }
        key = id
        generation += 1
        pieces = [:]; pending = []; retry = [:]
        // Long trips are requested in parts, and only when the car gets near them.
        ranges = []
        var part = [first], meters = 0.0
        for i in 1..<path.count {
            meters += CLLocation(latitude: path[i-1].latitude, longitude: path[i-1].longitude)
                .distance(from: CLLocation(latitude: path[i].latitude, longitude: path[i].longitude))
            part.append(path[i])
            if meters > 40000 || part.count >= 4000 { ranges.append(part); part = [path[i]]; meters = 0 }
        }
        if part.count > 1 { ranges.append(part) }
        load(0)
    }

    private func load(_ index: Int) {
        guard ranges.indices.contains(index), pieces[index] == nil, !pending.contains(index),
              Date() > (retry[index] ?? .distantPast) else { return }
        pending.insert(index)
        let ticket = generation
        var request = URLRequest(url: Self.endpoint, timeoutInterval: 20)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("ZonePilotGPS (+https://tallortech.com)", forHTTPHeaderField: "User-Agent")
        request.httpBody = try? JSONSerialization.data(withJSONObject: [
            "encoded_polyline": SpeedPiece.encode(ranges[index]), "costing": "auto", "shape_match": "map_snap", "units": "miles",
            "filters": ["action": "include", "attributes": ["edge.speed_limit", "edge.begin_shape_index", "edge.end_shape_index", "shape"]]
        ])
        Task {
            let reply = try? await URLSession.shared.data(for: request)
            guard ticket == generation else { return }
            pending.remove(index)
            if let reply, (reply.1 as? HTTPURLResponse)?.statusCode == 200, let piece = SpeedPiece.parse(reply.0) { pieces[index] = piece }
            else { retry[index] = Date().addingTimeInterval(60) }
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard running, let fix = locations.last, abs(fix.timestamp.timeIntervalSinceNow) < 6,
              fix.horizontalAccuracy >= 0, fix.horizontalAccuracy <= 50 else { return }
        seen = Date()
        PilotCarPlay.connected?.nativeLocation(fix)
        var reading = SpeedReading()
        if fix.speed >= 0 { reading.speed = fix.speed < 0.7 ? 0 : Int((fix.speed * 2.236936).rounded()) }
        let course = fix.speed > 3 && fix.courseAccuracy >= 0 ? fix.course : -1
        let reach = min(35, max(20, fix.horizontalAccuracy * 1.5))
        var best: (index: Int, meters: Double, limit: Int?)?
        for (i, piece) in pieces {
            if let hit = piece.match(fix.coordinate, course: course, reach: reach), hit.meters < (best?.meters ?? .infinity) {
                best = (i, hit.meters, hit.limit)
            }
        }
        reading.limit = best?.limit
        if let best, let end = ranges[best.index].last,
           fix.distance(from: CLLocation(latitude: end.latitude, longitude: end.longitude)) < 10000 { load(best.index + 1) }
        else if best == nil, let near = ranges.indices.first(where: { i in
            pieces[i] == nil && ranges[i].contains { abs($0.latitude - fix.coordinate.latitude) < 0.002 && abs($0.longitude - fix.coordinate.longitude) < 0.002 }
        }) { load(near) }
        show(reading)
    }
    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {}

    func refresh() { if running { show(last, force: true) } }

    private func show(_ reading: SpeedReading, force: Bool = false) {
        guard force || reading != last else { return }
        last = reading
        let speed = reading.speed.map(String.init) ?? "-1", limit = reading.limit.map(String.init) ?? "0"
        web?.evaluateJavaScript("window.zpSpeed?.(\(speed),\(limit),\(reading.over))", completionHandler: nil)
        PilotCarPlay.connected?.speed(reading)
    }

    static let script = #"""
(()=>{
'use strict';
const nav=document.getElementById('nav');if(!nav)return;
const style=document.createElement('style');
style.textContent=`
#zpSpeed{position:fixed;z-index:1090;left:4vw;bottom:calc(var(--zpNavTop,120px) + 12px);display:none;align-items:center;font-family:system-ui;font-variant-numeric:tabular-nums;pointer-events:none;filter:drop-shadow(0 2px 5px #0005)}
body.navMode #zpSpeed.on{display:flex}
#zpSpeed .now{order:2;min-width:44px;height:42px;margin-left:-14px;padding:0 13px 0 21px;border-radius:0 21px 21px 0;background:#fff;color:#202124;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1}
#zpSpeed .now b{font-size:20px;font-weight:700}
#zpSpeed .now small{font-size:10px;margin-top:1px;color:#5f6368}
#zpSpeed .lim{order:1;position:relative;z-index:1;width:54px;height:54px;box-sizing:border-box;border-radius:50%;border:4px solid #202124;outline:2px solid #fff;background:#fff;color:#202124;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1}
#zpSpeed .lim small{font-size:8px;font-weight:700;letter-spacing:.3px}
#zpSpeed .lim b{font-size:21px;font-weight:800}
#zpSpeed.noLimit .lim{display:none}
#zpSpeed.noLimit .now{margin:0;width:54px;height:54px;padding:0;border-radius:50%;box-sizing:border-box}
#zpSpeed.over .now{background:#d93025;color:#fff}
#zpSpeed.over .now small{color:#fff}
#zpSpeed.over .lim{border-color:#d93025}
[data-theme=dark] #zpSpeed:not(.over) .now{background:#202124;color:#fff}
[data-theme=dark] #zpSpeed:not(.over) .now small{color:#bdc1c6}
`;
document.head.append(style);
const box=document.createElement('div');box.id='zpSpeed';box.setAttribute('role','img');
box.innerHTML='<div class="lim"><small>LIMIT</small><b></b></div><div class="now"><b></b><small>mph</small></div>';
document.body.append(box);
const [limit,now]=box.querySelectorAll('b');
const place=()=>{const r=nav.getBoundingClientRect();if(r.height)document.documentElement.style.setProperty('--zpNavTop',Math.round(innerHeight-r.top)+'px')};
new ResizeObserver(place).observe(nav);addEventListener('resize',place);
new MutationObserver(place).observe(document.body,{attributes:true,attributeFilter:['class']});
window.zpSpeed=(speed,max,over)=>{
 const on=speed!==null;box.classList.toggle('on',on);if(!on)return;
 const s=speed<0?'—':String(speed);
 now.textContent=s;limit.textContent=max||'';
 box.classList.toggle('noLimit',!max);box.classList.toggle('over',!!over);
 box.setAttribute('aria-label',(speed<0?'Speed unavailable':speed+' miles per hour')+(max?', limit '+max:'')+(over?', over the limit':''));
 place()
};
})();
"""#
}

/// The same badge, drawn over the map on the car screen.
final class SpeedBadge: UIView {
    private let sign = UIView(), pill = UIView()
    private let limit = UILabel(), caption = UILabel(), now = UILabel(), unit = UILabel()
    private var joined = [NSLayoutConstraint](), alone = [NSLayoutConstraint]()

    override init(frame: CGRect) {
        super.init(frame: frame)
        isUserInteractionEnabled = false
        for v in [pill, sign] { v.translatesAutoresizingMaskIntoConstraints = false; addSubview(v) }
        caption.text = "LIMIT"; unit.text = "mph"
        caption.font = .systemFont(ofSize: 8, weight: .bold)
        limit.font = .monospacedDigitSystemFont(ofSize: 20, weight: .heavy)
        now.font = .monospacedDigitSystemFont(ofSize: 20, weight: .bold)
        unit.font = .systemFont(ofSize: 10)
        for (labels, home) in [([caption, limit], sign), ([now, unit], pill)] {
            let stack = UIStackView(arrangedSubviews: labels)
            stack.axis = .vertical; stack.alignment = .center; stack.spacing = -2
            stack.translatesAutoresizingMaskIntoConstraints = false
            home.addSubview(stack)
            stack.centerYAnchor.constraint(equalTo: home.centerYAnchor).isActive = true
            stack.centerXAnchor.constraint(equalTo: home.centerXAnchor, constant: home === pill ? 5 : 0).isActive = true
        }
        sign.backgroundColor = .white
        sign.layer.cornerRadius = 25; sign.layer.borderWidth = 4
        pill.layer.cornerRadius = 20
        caption.textColor = .black; limit.textColor = .black
        NSLayoutConstraint.activate([
            heightAnchor.constraint(equalToConstant: 50), widthAnchor.constraint(equalToConstant: 104),
            sign.leadingAnchor.constraint(equalTo: leadingAnchor), sign.centerYAnchor.constraint(equalTo: centerYAnchor),
            sign.widthAnchor.constraint(equalToConstant: 50), sign.heightAnchor.constraint(equalToConstant: 50),
            pill.centerYAnchor.constraint(equalTo: centerYAnchor), pill.heightAnchor.constraint(equalToConstant: 40)])
        joined = [pill.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 34), pill.widthAnchor.constraint(equalToConstant: 68)]
        alone = [pill.leadingAnchor.constraint(equalTo: leadingAnchor), pill.widthAnchor.constraint(equalToConstant: 60)]
        isHidden = true
    }
    required init?(coder: NSCoder) { nil }

    func show(_ reading: SpeedReading?) {
        guard let reading else { isHidden = true; return }
        isHidden = false
        now.text = reading.speed.map(String.init) ?? "—"
        limit.text = reading.limit.map(String.init) ?? ""
        let known = reading.limit != nil, red = UIColor(red: 0.85, green: 0.19, blue: 0.145, alpha: 1)
        sign.isHidden = !known
        NSLayoutConstraint.deactivate(known ? alone : joined)
        NSLayoutConstraint.activate(known ? joined : alone)
        pill.backgroundColor = reading.over ? red : .white
        now.textColor = reading.over ? .white : .black
        unit.textColor = reading.over ? .white : .darkGray
        sign.layer.borderColor = (reading.over ? red : UIColor.black).cgColor
    }
}
