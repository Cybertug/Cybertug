import SwiftUI
import Foundation

enum GPSDocuments {
    static let version = "1.2"
    static let provider = "Tallor Technologies"
    static let contact = "admin@tallortech.com"
    static var ready: Bool { !provider.hasPrefix("[") && !contact.hasPrefix("[") }
    static let terms = """
    ZonePilot GPS • Terms of Use • v\(version)
    Operated by \(provider)

    1. Agreement
    These terms govern your use of ZonePilot GPS. Sign only if you have authority to agree. You may decline and leave the app. Any applicable App Store software license continues to apply.

    2. Driving and directions
    Plan your trip while parked. Follow traffic laws, posted restrictions, temporary closures and official directions. Use your own judgment. Never handle the phone while driving. If guidance conflicts with actual conditions, follow the road signs and stop somewhere lawful before changing your route.

    3. School information
    Florida alerts and optional detours use distances from mapped school points. A 1,000-foot circle does not represent property lines, an official school zone or a legal boundary. The public 2025–26 and private 2023–24 NCES records may omit schools or use inaccurate locations. Check official sources independently. ZonePilot cannot determine legal clearance, permission to park or compliance with any restriction.

    4. Service limits
    GPS, maps, routes, voice prompts, alerts, mileage and arrival times can be incomplete, delayed or wrong. Detours can increase distance. A traffic overlay does not mean arrival estimates account for traffic. Internet and device settings affect availability. Reopen the app for rerouting and school alerts. Do not rely on this service for emergencies or as your only record of expenses.

    5. Use and changes
    Use ZonePilot lawfully. Do not interfere with its operation or misuse third-party services. You can stop using it at any time. We will ask you to sign again when these documents change. These terms do not limit rights you have under applicable law.

    6. Google Maps
    When you use Google Maps features, the Google Terms of Service (https://policies.google.com/terms) and Google Maps/Google Earth Additional Terms of Service (https://maps.google.com/help/terms_maps/) apply and are incorporated into these terms for those features. Other providers calculate routes using OpenStreetMap road data. Review these conditions before signing.

    7. Electronic records
    By selecting Sign & Continue you intend your typed name to serve as your electronic signature. Tallor Technologies keeps the server copy for 5 years from signing. You can save the documents before signing and your signed copy afterward. Contact \(contact) with questions.
    """
    static let privacy = """
    ZonePilot GPS • Privacy Policy • v\(version)
    \(provider) • \(contact)

    Before you continue
    The app stores your typed name, timestamp, app build, confirmations and document text locally to remember your acceptance on this installation. This receipt is shared across profiles on the device. Anyone with access to the app may view it. When you sign, Tallor Technologies also stores your typed name, a random receipt ID, server time, app build, document version, content and confirmations in a Cloudflare database for 5 years from signing to document your agreement. The receipt does not include routes, GPS coordinates or Google account details. Cloudflare processes network information such as IP addresses to deliver the service and limit abuse. If you export a copy, you choose its destination.

    Maps and search
    Opening the map connects to our Cloudflare service and external map or resource providers including Google Maps, OpenStreetMap, OpenFreeMap, jsDelivr and unpkg. They may receive your IP address, technical request information and the map area you view. Address and business searches may send text and nearby coordinates to Cloudflare, Esri and OpenStreetMap services as you type. Looking up trip addresses can send endpoint coordinates to Esri.

    Google services
    The Google Privacy Policy (https://policies.google.com/privacy) is incorporated here for Google services. Google may receive and retain IP addresses, map coordinates, queries and technical information to operate and improve its services. Optional Google Sign-In can record an account identifier and estimate approximate location from an IP address for fraud prevention. Your signature record is separate from map requests.

    Location and guidance
    With permission, we use precise location for positioning, guidance, school alerts and optional mileage. Routing services including OSRM and Valhalla may receive start, destination and intermediate coordinates to calculate routes. Route requests can be logged by those services. We combine your location with road and school data for guidance. During active navigation the iPhone can continue updating location in the background. Turn details and arrival estimates may appear on your Lock Screen or Dynamic Island. Optional voice guidance can be heard nearby. Tap Exit to stop guidance. Change location access in iPhone Settings at any time. Some features will then be unavailable.

    Profiles and trips
    Guest mode is available. Optional Google Sign-In uses Google's SDK and gives the app a profile identifier, email and name for profile selection and display. Credentials are managed by the SDK. Settings and optional trip records, including times, distances and endpoints, stay in app storage separated by profile for mileage. Signing out does not delete trips. Turn off mileage recording to stop new records and use Delete in My mileage to remove a trip.

    Retention and choices
    We use these requests to deliver the features described above. Providers may log requests and retain data under their own policies. Removing local records does not erase provider logs or backups. Local data remains until deleted, replaced or cleared. Use the agreement controls to delete the local copy and stop using the app. To request removal of a server copy, email us with your receipt ID if available. Server records expire in the daily cleanup following the retention period. Backup copies may persist for a limited recovery period. To clear app storage, delete the app instead of offloading it. Manage Google access separately in your Google Account. For access, correction, deletion or privacy questions, contact \(contact).
    """
    static let agreement = "I agree to the Terms of Use and to sign electronically."
    static let notice = "I have read the Privacy Policy and understand how map and route requests use my data."
    static let copy = terms + "\n\n" + privacy
}

struct GPSReceipt: Codable {
    let name: String
    let signedAt: Date
    let build: String
    let documents: String
    let confirmations: String
    var reference: UUID? = nil

    struct Submission: Encodable {
        let id: UUID
        let name: String
        let build: String
        let revision = GPSDocuments.version
        let documents = GPSDocuments.copy
        let confirmations = GPSReceipt.statements
        let terms = true
        let privacy = true
    }
    struct Confirmation: Decodable {
        let id: UUID
        let received: String
    }
    static func submit(name: String, id: UUID) async throws -> Self {
        var request = URLRequest(url: URL(string: "https://zonepilot-agreements.luciano-barrios.workers.dev/receipts")!)
        request.httpMethod = "POST"
        request.timeoutInterval = 18
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        let build = Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "0"
        request.httpBody = try JSONEncoder().encode(Submission(id: id, name: name, build: build))
        let session = URLSession(configuration: .ephemeral)
        defer { session.finishTasksAndInvalidate() }
        let (data, response) = try await session.data(for: request)
        guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        let result = try JSONDecoder().decode(Confirmation.self, from: data)
        guard result.id == id, let date = ISO8601DateFormatter().date(from: result.received) else {
            throw URLError(.cannotParseResponse)
        }
        return Self(name: name, signedAt: date, build: build, documents: GPSDocuments.copy, confirmations: statements, reference: id)
    }

    static var statements: String { GPSDocuments.agreement + "\n" + GPSDocuments.notice }
    var current: Bool {
        GPSDocuments.ready && documents == GPSDocuments.copy && confirmations == Self.statements && Self.valid(name)
    }
    static func valid(_ name: String) -> Bool {
        name.count <= 120 && name.contains(where: { $0.isLetter }) && !name.contains(where: { $0.isNewline || ($0.asciiValue ?? 32) < 32 })
    }
    var copy: String {
        documents + "\n\n" + confirmations + "\nSigned electronically by \(name)\n\(signedAt.ISO8601Format()) • Build \(build)\nReceipt ID • \(reference?.uuidString ?? "Local copy")"
    }
    static func file() throws -> URL {
        let root = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
        return root.appendingPathComponent("zonepilot-acceptance.json")
    }
    static func read() -> Self? {
        try? JSONDecoder().decode(Self.self, from: Data(contentsOf: file()))
    }
    func save() throws {
        try JSONEncoder().encode(self).write(to: Self.file(), options: [.atomic, .completeFileProtection])
    }
}

struct AgreementGate: View {
    @State private var review = false
    @State private var explained = CLLocationManager().authorizationStatus != .notDetermined
    @State private var receipt = GPSReceipt.read()
    var body: some View {
        if let receipt, receipt.current {
            if explained {
                Dashboard(receipt: receipt, resetAgreement: { self.receipt = nil; review = false })
            } else {
                PilotIntro(location: true) { explained = true }
            }
        } else if review {
            AgreementForm(previous: receipt) { self.receipt = $0 }
        } else {
            PilotIntro(location: false) { review = true }
        }
    }
}

struct AgreementForm: View {
    let previous: GPSReceipt?
    let accept: (GPSReceipt) -> Void
    @State private var name = ""
    @State private var agreed = false
    @State private var acknowledged = false
    @State private var declined = false
    @State private var failed = false
    @State private var pendingID = UUID()
    @State private var pendingName = ""
    @State private var submitting = false
    private var signature: String { name.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var canSign: Bool {
        GPSDocuments.ready && agreed && acknowledged && GPSReceipt.valid(signature)
    }
    var body: some View {
        NavigationStack {
            if declined {
                VStack(spacing: 18) {
                    Image(systemName: "lock").font(.largeTitle)
                    Text("You haven’t signed").font(.title2.bold())
                    Text("The map will stay closed. You can leave the app or review the documents again.").multilineTextAlignment(.center)
                    Button("Review documents") { declined = false }.buttonStyle(.borderedProminent)
                }.padding()
            } else {
                Form {
                    Section {
                        Label("Before your first drive", systemImage: "location.north.circle.fill").font(.headline)
                        Text("Review these documents while parked. Online maps and routing providers receive search and route information. School alerts can miss locations.").font(.subheadline)
                        if !GPSDocuments.ready { Text("Draft for review • Signing unavailable").foregroundStyle(.orange) }
                    }
                    Section("Documents • v\(GPSDocuments.version)") {
                        NavigationLink("Terms of Use") { DocumentReader(title: "Terms of Use", text: GPSDocuments.terms) }
                        NavigationLink("Privacy Policy") { DocumentReader(title: "Privacy Policy", text: GPSDocuments.privacy) }
                        ShareLink(item: GPSDocuments.copy) { Label("Save or share both", systemImage: "square.and.arrow.up") }
                        if let previous {
                            ShareLink(item: previous.copy) { Text("Save previous signed copy") }
                        }
                    }
                    Section("Your electronic signature") {
                        Toggle(GPSDocuments.agreement, isOn: $agreed)
                        Toggle(GPSDocuments.notice, isOn: $acknowledged)
                        TextField("Type your full name", text: $name)
                            .textContentType(.name).textInputAutocapitalization(.words).autocorrectionDisabled()
                        Text("Your typed name signs both confirmations. Tallor Technologies keeps the signed record for 5 years from signing. All profiles on this device can see the local copy. Location permission is separate.").font(.footnote).foregroundStyle(.secondary)
                        Button(action: sign) { Text(submitting ? "Saving…" : "Sign & Continue").frame(maxWidth: .infinity) }
                            .buttonStyle(.borderedProminent).disabled(!canSign)
                        Button("Decline") {
                            name = ""
                            agreed = false
                            acknowledged = false
                            declined = true
                        }
                    }
                }.disabled(submitting).navigationTitle("ZonePilot GPS").scrollDismissesKeyboard(.interactively)
                .alert("Couldn’t save your signature", isPresented: $failed) { Button("OK") {} }
                message: { Text("The server may have received your signature. Check your connection and storage, then retry with the same name.") }
            }
        }.tint(.teal)
    }
    private func sign() {
        guard canSign else { return }
        let signer = signature
        if pendingName != signer { pendingID = UUID(); pendingName = signer }
        submitting = true
        Task { @MainActor in
            defer { submitting = false }
            do {
                let record = try await GPSReceipt.submit(name: signer, id: pendingID)
                try record.save()
                accept(record)
            } catch { failed = true }
        }
    }
}

struct DocumentReader: View {
    let title: String
    let text: String
    var body: some View {
        ScrollView {
            Text(text).frame(maxWidth: .infinity, alignment: .leading).lineSpacing(4).textSelection(.enabled).padding()
        }.navigationTitle(title).navigationBarTitleDisplayMode(.inline)
        .toolbar { ShareLink(item: text) }
    }
}

struct ReceiptControls: View {
    let receipt: GPSReceipt
    let reset: () -> Void
    @ObservedObject var model: Navigator
    @State private var confirm = false
    @State private var failed = false
    var body: some View {
        Section("Agreements & privacy") {
            NavigationLink("Terms of Use") { DocumentReader(title: "Terms of Use", text: GPSDocuments.terms) }
            NavigationLink("Privacy Policy") { DocumentReader(title: "Privacy Policy", text: GPSDocuments.privacy) }
            NavigationLink("Signed copy") { DocumentReader(title: "Signed copy", text: receipt.copy) }
            Button("Delete local copy & stop using app", role: .destructive) { confirm = true }
                .disabled(model.following)
                .confirmationDialog("Delete the local copy? The server copy, trips and iPhone permissions will stay unchanged. Contact admin@tallortech.com to request server deletion.", isPresented: $confirm, titleVisibility: .visible) {
                    Button("Delete local copy", role: .destructive) {
                        guard !model.following else { return }
                        do {
                            try FileManager.default.removeItem(at: GPSReceipt.file())
                            model.setFollowing(false)
                            model.web.stopLoading()
                            model.info = false
                            reset()
                        } catch { failed = true }
                    }
                }
                .alert("Couldn’t delete the receipt", isPresented: $failed) { Button("OK") {} }
            if model.following { Text("Exit navigation before deleting the receipt.") }
        }
    }
}

import CoreLocation

struct PilotPaper<Content: View>: View {
    @Environment(\.colorScheme) var scheme
    @ViewBuilder var content: () -> Content
    var body: some View {
        GeometryReader { geo in
            ScrollView {
                VStack(alignment: .leading, spacing: 16) { content() }
                    .font(.system(size: 16)).lineSpacing(4)
                    .frame(maxWidth: 570, minHeight: max(0, geo.size.height - 44), alignment: .topLeading)
                    .padding(.horizontal, 24).padding(.vertical, 22)
                    .frame(maxWidth: .infinity)
            }
        }
        .foregroundColor(scheme == .dark ? Color(white: 0.92) : Color(white: 0.13))
        .background((scheme == .dark ? Color(red: 0.106, green: 0.114, blue: 0.122) : Color.white).ignoresSafeArea())
        .tint(scheme == .dark ? pilotGold : Color(red: 0.02, green: 0.28, blue: 0.56))
    }
}
let pilotGold = Color(red: 1, green: 0.83, blue: 0.21)
struct PilotCTA: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(.system(size: 16, weight: .semibold))
            .foregroundColor(Color(white: 0.12)).frame(maxWidth: .infinity).frame(minHeight: 50)
            .background(pilotGold, in: Capsule()).opacity(configuration.isPressed ? 0.7 : 1)
    }
}
struct PilotItems: View {
    let lines: [String]
    var body: some View {
        ForEach(lines, id: \.self) { item in
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Text("•")
                Text(item).fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}
struct PilotIntro: View {
    let location: Bool
    let next: () -> Void
    var body: some View {
        NavigationStack {
            PilotPaper {
                Text(location ? "Your location" : "Welcome to ZonePilot GPS").font(.system(size: 26, weight: .semibold)).padding(.top,18)
                if location {
                    Text("ZonePilot uses your location to")
                    PilotItems(lines: ["Show where you are on the map", "Guide turns and arrival time", "Alert you near mapped school points", "Record trips only if you turn that on"])
                    Text("During navigation or trip recording, location stays on when the screen is locked. Your device shows an indicator while it is in use.")
                    Text("Your device will ask for permission next. You can change it at any time in Settings.").foregroundStyle(.secondary)
                } else {
                    Text("Before your first drive, please read this while parked.").foregroundStyle(.secondary)
                    PilotItems(lines: ["Routes and school circles are estimates and may miss locations. Follow posted signs and traffic laws.", "Do not handle the phone while driving.", "Search, map and route requests are sent to our map providers."])
                    VStack(spacing: 0) {
                        Divider()
                        ForEach(["Terms of Use","Privacy Policy"], id: \.self) { name in
                            NavigationLink { DocumentReader(title: name, text: name == "Terms of Use" ? GPSDocuments.terms : GPSDocuments.privacy) } label: {
                                HStack { Text(name); Spacer(); Image(systemName: "chevron.right").foregroundStyle(.secondary).font(.footnote) }.frame(minHeight: 50).contentShape(Rectangle())
                            }.buttonStyle(.plain)
                            Divider()
                        }
                    }
                }
                Spacer(minLength: 12)
                if !location { Text("Review and sign the Terms of Use and Privacy Policy on the next screen.").font(.footnote).foregroundStyle(.secondary) }
                Button(location ? "Continue" : "Agree and continue", action: next).buttonStyle(PilotCTA())
            }
        }
    }
}
