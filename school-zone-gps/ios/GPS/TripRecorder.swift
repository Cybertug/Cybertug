import Foundation
import WebKit
import CoreLocation

struct TrackFilter {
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
        let threshold = fix.speed >= 0.5 ? max(4, uncertainty * 0.8) : max(9, uncertainty * 1.6)
        guard meters >= threshold, meters <= seconds * 65 else { return nil }
        anchor = fix
        let start = a.timestamp.timeIntervalSince1970 * 1000
        let end = fix.timestamp.timeIntervalSince1970 * 1000
        return [start, a.coordinate.longitude, a.coordinate.latitude, end, fix.coordinate.longitude, fix.coordinate.latitude, meters]
    }
}

@MainActor
final class TripRecorder: NSObject, @preconcurrency CLLocationManagerDelegate {
    weak var owner: Navigator?
    private let gps = CLLocationManager()
    private var filter = TrackFilter()
    private var file: URL?
    private var profile = ""
    private var mode = ""
    private var started = Date()
    private var count = 0
    private var distance = 0.0
    private var status = ""
    private var foreground = true
    private var pending = Set<URL>()
    private var lastUpdate = Date.distantPast
    private var folder: URL {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("TripQueue", isDirectory: true)
    }
    override init() {
        super.init()
        gps.delegate = self
        gps.desiredAccuracy = kCLLocationAccuracyBestForNavigation
        gps.distanceFilter = kCLDistanceFilterNone
        gps.activityType = .otherNavigation
        gps.pausesLocationUpdatesAutomatically = false
        gps.showsBackgroundLocationIndicator = true
    }
    func command(_ msg: [String:String]) {
        guard let id = msg["profile"], !id.isEmpty, id.count <= 256 else { return }
        if id != profile { stop(); profile = id; status = "" }
        switch msg["action"] {
        case "manual", "navigation":
            guard file == nil else { report(); return }
            let url = folder.appendingPathComponent(UUID().uuidString)
            do {
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                var dir = folder
                var values = URLResourceValues()
                values.isExcludedFromBackup = true
                try dir.setResourceValues(values)
                var data = try JSONEncoder().encode(id)
                data.append(10)
                try data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            } catch { status = "Cannot save a track. Check iPhone storage."; report(); return }
            file = url
            mode = msg["action"]!
            started = Date()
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
        guard file != nil else { return }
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
        guard let url = file else { return }
        do {
            var bytes = Data()
            var delta = 0.0
            for fix in locations where fix.timestamp >= started {
                status = (0...35).contains(fix.horizontalAccuracy) ? "GPS ±\(Int(max(0,fix.horizontalAccuracy))) m" : "Weak GPS signal"
                guard let row = filter.sampleRow(fix) else { continue }
                count += 1
                bytes.append(try JSONEncoder().encode(row))
                bytes.append(10)
                delta += row[5]
            }
            if !bytes.isEmpty {
                let handle = try FileHandle(forWritingTo: url)
                defer { try? handle.close() }
                try handle.seekToEnd()
                try handle.write(contentsOf: bytes)
                distance += delta
            }
        } catch { stop("Storage error. Track may be incomplete."); return }
        if Date().timeIntervalSince(lastUpdate) >= 2 { report() }
    }
    func stop(_ message: String? = nil) {
        guard file != nil else { return }
        gps.stopUpdatingLocation()
        gps.allowsBackgroundLocationUpdates = false
        file = nil
        mode = ""
        owner?.recording = false
        status = message ?? (count > 0 ? "Saving trip…" : "No GPS points recorded. Check GPS signal.")
        report()
        deliver()
    }
    func active(_ value: Bool) {
        foreground = value
        if value { report(); deliver() }
    }
    private func report() {
        guard foreground, !profile.isEmpty else { return }
        lastUpdate = Date()
        owner?.web.callAsyncJavaScript("window.zpTrackState?.(id,mode,meters,status)", arguments: ["id":profile,"mode":mode,"meters":distance,"status":mode.isEmpty ? status : "\(count) points · \(status)"], in:nil, in:.page, completionHandler:nil)
    }
    private func deliver() {
        guard foreground, !profile.isEmpty, let web = owner?.web,
              let files = try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys:nil) else { return }
        for url in files where url != file && !pending.contains(url) {
            guard let raw = try? String(contentsOf:url, encoding:.utf8),
                  let first = raw.firstIndex(of:"\n"),
                  let id = try? JSONDecoder().decode(String.self,from:Data(raw[..<first].utf8)), id == profile else { continue }
            let rows = String(raw[raw.index(after:first)...])
            if rows.isEmpty { try? FileManager.default.removeItem(at:url); continue }
            pending.insert(url)
            web.callAsyncJavaScript("return await (window.zpImportSamples?.(id,token,rows) ?? false)", arguments:["id":id,"token":url.lastPathComponent,"rows":rows], in:nil, in:.page) { [weak self] result in
                guard let self else { return }
                self.pending.remove(url)
                let saved = (try? result.get() as? Bool) == true
                if saved { try? FileManager.default.removeItem(at:url) }
                if self.profile == id && self.file == nil {
                    self.status = saved ? "Trip saved" : "Track pending. Check storage and reopen My mileage."
                    self.report()
                }
            }
        }
    }
}
