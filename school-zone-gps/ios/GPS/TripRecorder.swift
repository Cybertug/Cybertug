import ActivityKit
import UIKit
import Foundation
import WebKit
import CoreLocation

struct TrackFilter {
    // One switch arms detection. A journal is created only after a verified departure.
    struct Drive {
        enum Event { case waiting, points([CLLocation]), parked }
        private var buffer: [CLLocation] = []
        private var latest: Date?
        private var moving: CLLocation?
        private var driving = false
        private var fast: [CLLocation] = []
        // Independent evidence for sparse updates or missing Doppler speed.
        private var progress: [CLLocation] = []
        private mutating func roadMotion(_ fix: CLLocation) -> Bool {
            guard fix.horizontalAccuracy <= 35 else { return false }
            let now = fix.timestamp
            progress.removeAll { now.timeIntervalSince($0.timestamp) > 60 }
            if let previous = progress.last {
                let seconds = now.timeIntervalSince(previous.timestamp)
                guard seconds >= 2 else { return false }
                if seconds > 30 || fix.distance(from: previous) > seconds * 65 {
                    progress.removeAll()
                }
            }
            progress.append(fix)
            guard progress.count >= 3 else { return false }
            for start in progress.dropLast(2).reversed() {
                let elapsed = now.timeIntervalSince(start.timestamp)
                let meters = fix.distance(from: start)
                guard elapsed >= 8, meters >= max(75, 2 * (start.horizontalAccuracy + fix.horizontalAccuracy)),
                      meters / elapsed >= 4.5, meters / elapsed <= 65 else { continue }
                for mid in progress where mid.timestamp > start.timestamp && mid.timestamp < now {
                    let left = mid.timestamp.timeIntervalSince(start.timestamp)
                    let right = now.timeIntervalSince(mid.timestamp)
                    let a = mid.distance(from: start), b = fix.distance(from: mid)
                    if left >= 4 && right >= 4 && a >= max(18, 3.6 * left) && b >= max(18, 3.6 * right)
                        && a <= 65 * left && b <= 65 * right && a + b <= 1.6 * meters {
                        return true
                    }
                }
            }
            return false
        }

        mutating func receive(_ f: CLLocation) -> Event {
            let t = f.timestamp
            guard t.timeIntervalSince1970.isFinite, CLLocationCoordinate2DIsValid(f.coordinate),
                  f.horizontalAccuracy.isFinite, f.horizontalAccuracy >= 0,
                  latest.map({ t > $0 }) ?? true else { return .waiting }
            let gap = latest.map { t.timeIntervalSince($0) } ?? 0
            latest = t
            let accurate = f.horizontalAccuracy <= 20
            if driving, let last = moving {
                // Require a sustained stop, not just a red light. A signal gap alone isn't a stop.
                if f.horizontalAccuracy <= 35 && f.speed < 1.2 &&
                   t.timeIntervalSince(last.timestamp) >= 180 && f.distance(from: last) <= 40 {
                    self = Drive()
                    buffer = [f]
                    latest = t
                    return .parked
                }
                if f.horizontalAccuracy <= 35 && (f.speed >= 1.2 || f.distance(from: last) > 40) { moving = f }
                return .points([f])
            }
            if gap > 30 { buffer.removeAll(); fast.removeAll(); progress.removeAll() }
            buffer.append(f)
            buffer.removeAll { t.timeIntervalSince($0.timestamp) > 75 }
            if roadMotion(f), let origin = buffer.firstIndex(where: { $0.horizontalAccuracy <= 35 }) {
                return depart(f, origin)
            }
            if accurate && f.speed >= 0 && f.speed < 0.7 {
                if buffer.allSatisfy({ f.distance(from: $0) < 15 }) { buffer = [f] }
                fast.removeAll()
                return .waiting
            }

            fast.removeAll { t.timeIntervalSince($0.timestamp) > 12 }
            guard accurate else { return .waiting }
            if f.speed >= 0 && f.speed < 2 { fast.removeAll() }
            guard (3.6...65).contains(f.speed), f.speedAccuracy < 2.5 else { return .waiting }
            if let prev = fast.last {
                let dt = t.timeIntervalSince(prev.timestamp)
                if dt > 5 || f.distance(from: prev) > dt * 65 { fast.removeAll() }
            }
            fast.append(f)
            guard fast.count >= 3, let first = fast.first,
                  t.timeIntervalSince(first.timestamp) >= 4,
                  f.distance(from: first) >= 14,
                  let origin = buffer.firstIndex(where: { $0.horizontalAccuracy <= 20 && t.timeIntervalSince($0.timestamp) <= 35 }) else { return .waiting }
            let start = buffer[origin]
            let displacement = f.distance(from: start)
            guard displacement >= max(50, 1.5 * (start.horizontalAccuracy + f.horizontalAccuracy)),
                  displacement <= t.timeIntervalSince(start.timestamp) * 65 else { return .waiting }
            return depart(f, origin)
        }

        private mutating func depart(_ f: CLLocation, _ origin: Int) -> Event {
            progress.removeAll()
            driving = true
            moving = f
            var first = origin
            while first + 1 < buffer.count && buffer[first].speed >= 0 && buffer[first].speed < 0.7 &&
                  buffer[first + 1].speed >= 0 && buffer[first + 1].speed < 0.7 &&
                  buffer[first + 1].distance(from: buffer[origin]) < 15 { first += 1 }
            let points = Array(buffer[first...])
            buffer.removeAll()
            fast.removeAll()
            return .points(points)
        }
    }

    private var anchor: CLLocation?
    private var seen: Date?
    // Preserve every valid fix. Only the distance and its start time depend on motion filtering.
    mutating func sampleRow(_ fix: CLLocation) -> [Double]? {
        let time = fix.timestamp.timeIntervalSince1970 * 1000
        guard time.isFinite, CLLocationCoordinate2DIsValid(fix.coordinate),
              fix.horizontalAccuracy.isFinite, fix.horizontalAccuracy >= 0 else { return nil }
        let leg = segment(fix)
        return [time, fix.coordinate.longitude, fix.coordinate.latitude, fix.horizontalAccuracy,
                leg?[0] ?? time, leg?[6] ?? 0]
    }
    mutating func segment(_ fix: CLLocation) -> [Double]? {
        guard CLLocationCoordinate2DIsValid(fix.coordinate), (0...35).contains(fix.horizontalAccuracy),
              seen == nil || fix.timestamp > seen! else { return nil }
        let interrupted = seen.map { fix.timestamp.timeIntervalSince($0) > 30 } ?? true
        seen = fix.timestamp
        guard let a = anchor, !interrupted else { anchor = fix; return nil }
        let seconds = fix.timestamp.timeIntervalSince(a.timestamp)
        let meters = fix.distance(from: a)
        let uncertainty = (fix.horizontalAccuracy + a.horizontalAccuracy) * 0.5
        if fix.speed >= 0 && fix.speed < 0.5 && meters < 25 { return nil }
        let threshold = fix.speed >= 0.5 ? max(4, uncertainty * 0.8) : max(9, uncertainty * 1.6)
        guard meters >= threshold, meters <= seconds * 65 else { return nil }
        anchor = fix
        let start = a.timestamp.timeIntervalSince1970 * 1000
        let end = fix.timestamp.timeIntervalSince1970 * 1000
        return [start, a.coordinate.longitude, a.coordinate.latitude, end, fix.coordinate.longitude, fix.coordinate.latitude, meters]
    }
}

// Identity is the UUID, never URL equality. Directory enumeration can return
// a relative URL for the same file that was created using an absolute URL.
struct TripStore {
    let folder: URL
    private(set) var active: String? = nil
    private var writer: FileHandle? = nil
    var pending = Set<String>()
    init(folder: URL) { self.folder = folder }

    mutating func start(profile: String) throws {
        guard active == nil else { return }
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var dir = folder
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try dir.setResourceValues(values)
        let token = UUID().uuidString
        let url = folder.appendingPathComponent(token, isDirectory: false)
        var header = try JSONEncoder().encode(profile)
        header.append(10)
        #if os(iOS)
        try header.write(to:url, options:[.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        #else
        try header.write(to:url, options:.atomic)
        #endif
        let handle = try FileHandle(forWritingTo:url)
        try handle.seekToEnd()
        writer = handle
        active = token
    }

    func append(_ data: Data) throws {
        guard let writer else { throw CocoaError(.fileWriteUnknown) }
        try writer.write(contentsOf:data)
    }

    mutating func finish() throws {
        defer { writer = nil; active = nil }
        try writer?.close()
    }

    func ready() throws -> [URL] {
        try FileManager.default.contentsOfDirectory(at:folder, includingPropertiesForKeys:nil, options:.skipsHiddenFiles)
            .filter { canImport($0.lastPathComponent) }
    }

    func canImport(_ token: String) -> Bool {
        UUID(uuidString:token) != nil && token != active && !pending.contains(token)
    }

    mutating func complete(_ token: String, saved: Bool) throws {
        guard pending.remove(token) != nil, saved, canImport(token) else { return }
        try FileManager.default.removeItem(at:folder.appendingPathComponent(token))
    }

    static func failure(_ error: Error) -> String {
        let e = error as NSError
        if (e.domain == NSCocoaErrorDomain && e.code == NSFileWriteOutOfSpaceError) ||
           (e.domain == NSPOSIXErrorDomain && e.code == 28) {
            return "Storage is full. Free space on this device before recording again."
        }
        return "Could not write GPS data (\(e.domain) \(e.code)). Reopen My mileage to retry saved points."
    }
}

@MainActor
final class TripRecorder: NSObject, @preconcurrency CLLocationManagerDelegate {
    weak var owner: Navigator?
    private let gps = CLLocationManager()
    private var filter = TrackFilter()
    private var drive = TrackFilter.Drive()
    private var store = TripStore(folder: FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("TripQueue", isDirectory: true))
    private var profile = ""
    private var mode = ""
    private var started = Date()
    private var count = 0
    private var distance = 0.0
    private var status = ""
    private var foreground = true
    private var lastUpdate = Date.distantPast
    private var lastFix: Date?
    // Only the current drive is mirrored in memory. Disk keeps all original samples.
    private var trace: [[Double]] = []
    private var sent = 0
    private var latestReading: CLLocation?
    private var driveCard: AnyObject?
    private var paused = false
    private var lastCardUpdate = Date.distantPast
    private var navigating = false
    func navigationChanged(_ value: Bool) {
        navigating = value
        updateCard(force:true)
    }
    func closeCard() {
        if #available(iOS 16.2, *), let card = driveCard as? Activity<DriveAttributes> {
            driveCard = nil
            lastCardUpdate = .distantPast
            Task.detached { await card.end(nil, dismissalPolicy:.immediate) }
        }
    }
    @objc private func driveCommand(_ note: Notification) {
        guard #available(iOS 16.2, *), let card = driveCard as? Activity<DriveAttributes>,
              let id = note.object as? String, card.attributes.session == id,
              let action = note.userInfo?["action"] as? String else { return }
        if action == "stop" { stop(); return }
        if action == "pause", !paused {
            paused = true
            gps.stopUpdatingLocation()
            do { try store.finish() } catch { stop(TripStore.failure(error)); return }
            status = "Paused · Turn off to finish"
            updateCard(force:true)
            report()
            deliver()
        } else if action == "resume", paused {
            paused = false
            closeCard()
            drive = TrackFilter.Drive()
            filter = TrackFilter()
            started = Date()
            resetPreview()
            count = 0
            distance = 0
            status = "Waiting for driving…"
            enable()
            report()
        }
    }
    private func updateCard(force: Bool = false) {
        guard #available(iOS 16.2, *) else { return }
        guard !mode.isEmpty, !navigating, let first = trace.first, let fix = latestReading,
              ActivityAuthorizationInfo().areActivitiesEnabled else { closeCard(); return }
        if !force && Date().timeIntervalSince(lastCardUpdate) < 5 { return }
        let start = Date(timeIntervalSince1970:first[0]/1000)
        let state = DriveAttributes.ContentState(start:start, elapsed:max(0,Int(fix.timestamp.timeIntervalSince(start))),
            miles:String(format:"%.2f mi",distance/1609.344),
            altitude:fix.verticalAccuracy >= 0 ? String(format:"%.0f ft",fix.altitude*3.28084) : "—",
            speed:fix.speed >= 0 ? String(format:"%.1f mph",fix.speed*2.23694) : "—",paused:paused)
        let content = ActivityContent(state:state,staleDate:paused ? nil : fix.timestamp.addingTimeInterval(25))
        if let card = driveCard as? Activity<DriveAttributes> {
            Task { await card.update(content) }
        } else if foreground && UIApplication.shared.applicationState == .active {
            driveCard = try? Activity.request(attributes:DriveAttributes(),content:content,pushType:nil)
        }
        lastCardUpdate = Date()
    }
    private func resetPreview() {
        trace.removeAll()
        sent = 0
        latestReading = nil
    }
    override init() {
        super.init()
        NotificationCenter.default.addObserver(self,selector:#selector(driveCommand(_:)),name:.driveAction,object:nil)
        if #available(iOS 16.2, *) {
            for old in Activity<DriveAttributes>.activities { Task { await old.end(nil,dismissalPolicy:.immediate) } }
        }
        gps.delegate = self
        gps.desiredAccuracy = kCLLocationAccuracyBestForNavigation
        gps.distanceFilter = kCLDistanceFilterNone
        gps.activityType = .automotiveNavigation
        gps.pausesLocationUpdatesAutomatically = false
        gps.showsBackgroundLocationIndicator = true
    }
    func command(_ msg: [String:String]) {
        guard let id = msg["profile"], !id.isEmpty, id.count <= 256 else { return }
        if id != profile { stop(); profile = id; status = "" }
        switch msg["action"] {
        case "manual", "navigation":
            guard mode.isEmpty else { report(); deliver(); return }
            drive = TrackFilter.Drive()
            mode = msg["action"]!
            started = Date()
            lastFix = nil
            resetPreview()
            count = 0
            distance = 0
            filter = TrackFilter()
            status = "Waiting for GPS…"
            owner?.recording = true
            if gps.authorizationStatus == .notDetermined { gps.requestWhenInUseAuthorization() }
            else { enable() }
        case "exit": if mode == "navigation" { stop() }
        case "stop": stop()
        default: break
        }
        report()
        deliver()
    }
    private func enable() {
        guard !paused, !mode.isEmpty else { return }
        guard gps.authorizationStatus == .authorizedAlways || gps.authorizationStatus == .authorizedWhenInUse,
              gps.accuracyAuthorization == .fullAccuracy else {
            stop("Enable Precise Location while using ZonePilot in Settings."); return
        }
        gps.allowsBackgroundLocationUpdates = true
        gps.startUpdatingLocation()
    }
    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if manager.authorizationStatus != .notDetermined { enable() }
    }
    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        if (error as? CLError)?.code == .denied { stop("Location access denied. Check Settings.") }
        else { status = "Waiting for GPS…"; report() }
    }
    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard !paused, !mode.isEmpty else { return }
        do {
            for fix in locations where fix.timestamp >= started {
                guard fix.horizontalAccuracy.isFinite, (0...1000000).contains(fix.horizontalAccuracy) else { continue }
                lastFix = fix.timestamp
                switch drive.receive(fix) {
                case .waiting:
                    if store.active == nil { status = fix.horizontalAccuracy > 35 ? "Weak GPS signal" : "Waiting for driving · GPS ±\(Int(fix.horizontalAccuracy)) m" }
                case .parked:
                    try store.finish()
                    closeCard()
                    resetPreview()
                    count = 0
                    distance = 0
                    filter = TrackFilter()
                    status = "Waiting for driving…"
                    deliver()
                case .points(let points):
                    if store.active == nil { try store.start(profile:profile) }
                    var bytes = Data()
                    for point in points {
                        guard let row = filter.sampleRow(point) else { continue }
                        let speed = point.speed.isFinite && point.speed >= 0 && point.speed <= 65 && point.horizontalAccuracy <= 35 ? point.speed : -1
                        let altitude = point.altitude.isFinite && (0...10).contains(point.verticalAccuracy) ? point.altitude : -99999
                        bytes.append(try JSONEncoder().encode(row + [speed, altitude]))
                        bytes.append(10)
                        count += 1
                        distance += row[5]
                        if row[3] <= 35 {
                            latestReading = point
                            if trace.isEmpty || row[5] > 0 || row[0] - trace.last![0] > 30000 {
                                trace.append([row[0],row[1],row[2]])
                            }
                        }
                    }
                    if !bytes.isEmpty { try store.append(bytes) }
                    status = (0...35).contains(fix.horizontalAccuracy) ? "GPS ±\(Int(fix.horizontalAccuracy)) m" : "Weak GPS signal"
                }
            }
        } catch { stop(TripStore.failure(error)); return }
        updateCard()
        if Date().timeIntervalSince(lastUpdate) >= 2 { report() }
    }
    func stop(_ message: String? = nil) {
        guard !mode.isEmpty else { return }
        gps.stopUpdatingLocation()
        gps.allowsBackgroundLocationUpdates = false
        var failure = message
        do { try store.finish() } catch { failure = TripStore.failure(error) }
        mode = ""
        paused = false
        closeCard()
        resetPreview()
        owner?.recording = false
        drive = TrackFilter.Drive()
        status = failure ?? (count > 0 ? "Saving trip…" : "No new drive detected.")
        report()
        deliver()
    }
    func eraseQueue(for id: String) throws {
        guard mode.isEmpty, store.pending.isEmpty else { throw CocoaError(.fileWriteUnknown) }
        guard FileManager.default.fileExists(atPath: store.folder.path) else { return }
        for url in try store.ready() {
            let raw = try Data(contentsOf: url)
            guard let end = raw.firstIndex(of: 10) else { throw CocoaError(.fileReadCorruptFile) }
            let ownerID = try JSONDecoder().decode(String.self, from: Data(raw[..<end]))
            if ownerID == id { try FileManager.default.removeItem(at: url) }
        }
        if profile == id { profile = ""; status = ""; distance = 0; count = 0 }
    }
    func active(_ value: Bool) {
        foreground = value
        if value {
            sent = 0
            updateCard(force:true)
            if !paused && !mode.isEmpty && Date().timeIntervalSince(lastFix ?? started) > 30 {
                status = "No recent GPS fix. Reconnecting…"
                enable()
            }
            report()
            deliver()
        }
    }
    private func report() {
        guard foreground, !profile.isEmpty else { return }
        lastUpdate = Date()
        let fix = latestReading
        let speed = fix?.speed ?? -1
        let altitude = (fix?.verticalAccuracy ?? -1) >= 0 ? fix?.altitude : nil
        let args: [String:Any] = ["id":profile, "offset":sent, "points":Array(trace.dropFirst(sent)),
            "meters":distance, "paused":paused, "speed": !paused && speed.isFinite ? speed : -1,
            "alt":altitude?.isFinite == true ? altitude! : -99999.0,
            "time":(fix?.timestamp.timeIntervalSince1970 ?? 0) * 1000]
        sent = trace.count
        owner?.web.callAsyncJavaScript("return window.zpLiveTrail?.(id,offset,points,meters,speed,alt,time,paused) ?? false", arguments:args, in:nil, in:.page) { [weak self] result in
            if (try? result.get() as? Bool) != true { self?.sent = 0 }
        }
        owner?.web.callAsyncJavaScript("window.zpTrackState?.(id,mode,meters,status)", arguments: ["id":profile,"mode":mode,"meters":distance,"status":mode.isEmpty ? status : "\(count) points · \(status)"], in:nil, in:.page, completionHandler:nil)
    }
    private func deliver() {
        guard foreground, !profile.isEmpty, let web = owner?.web,
              let files = try? store.ready() else { return }
        for url in files {
            let token = url.lastPathComponent
            guard let raw = try? String(contentsOf:url, encoding:.utf8),
                  let first = raw.firstIndex(of:"\n"),
                  let id = try? JSONDecoder().decode(String.self,from:Data(raw[..<first].utf8)), id == profile else { continue }
            let rows = String(raw[raw.index(after:first)...])
            if rows.isEmpty {
                // Only a closed session with a verified header and no samples.
                store.pending.insert(token)
                try? store.complete(token, saved:true)
                continue
            }
            store.pending.insert(token)
            web.callAsyncJavaScript("return await (window.zpTrackImport?.(id,token,rows) ?? false)", arguments:["id":id,"token":url.lastPathComponent,"rows":rows], in:nil, in:.page) { [weak self] result in
                guard let self else { return }
                let saved = (try? result.get() as? Bool) == true
                try? self.store.complete(token, saved:saved)
                if self.profile == id && !saved {
                    self.status = "Track pending. Reopen My mileage to retry."
                    self.report()
                } else if self.profile == id && self.mode.isEmpty && (self.status == "Saving trip…" || self.status.isEmpty || self.status.hasPrefix("Track pending")) {
                    self.status = saved ? "Trip saved" : "Track pending. Reopen My mileage to retry."
                    self.report()
                }
            }
        }
    }
}
