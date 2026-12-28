import GoogleSignIn
import WebKit
import AuthenticationServices

extension Navigator {
    static var googleEnabled: Bool {
        guard let id = Bundle.main.object(forInfoDictionaryKey: "GIDClientID") as? String,
              id.hasSuffix(".apps.googleusercontent.com"),
              let entries = Bundle.main.object(forInfoDictionaryKey: "CFBundleURLTypes") as? [[String: Any]] else { return false }
        let scheme = id.split(separator: ".").reversed().joined(separator: ".")
        return entries.contains { ($0["CFBundleURLSchemes"] as? [String])?.contains(scheme) == true }
    }

    private func reportAccount(_ user: GIDGoogleUser?, error: String = "", reveal: Bool = false) {
        guard web.url?.host == Self.home.host, web.url?.scheme == "https" else { return }
        if !error.isEmpty { accountError = error; return }
        profileID = (user?.userID).map { "google." + $0 } ?? "guest"
        label = user?.profile?.email ?? (user == nil ? "" : "Google account")
        if reveal { info = false }
        // Keep Google tokens in the SDK. Only the local profile selector is needed by the web UI.
        let words = (user?.profile?.name ?? "").split(whereSeparator: { $0.isWhitespace })
        var initials = words.first.map { String($0.prefix(1)) } ?? ""
        if words.count > 1, let last = words.last { initials += String(last.prefix(1)) }
        web.callAsyncJavaScript("window.zonePilotAccount?.(subject,email,message,initials,'google',reveal)",
            arguments: ["reveal": reveal, "subject": user?.userID ?? "", "email": user?.profile?.email ?? "Google account", "message": error, "initials": initials],
            in: nil, in: .page, completionHandler: nil)
    }

    func accountAction(_ action: String) {
        guard Self.googleEnabled, !following, !authBusy else { return }
        let sdk = GIDSignIn.sharedInstance
        switch action {
        case "googleRestore":
            if let id = UserDefaults.standard.string(forKey: "zpAppleProfile") {
                authBusy = true
                ASAuthorizationAppleIDProvider().getCredentialState(forUserID: id) { [weak self] state, _ in
                    Task { @MainActor in
                        guard let self else { return }
                        self.authBusy = false
                        if state == .authorized {
                            self.appleProfile(id, email: UserDefaults.standard.string(forKey: "zpAppleEmail"), reveal: false)
                        } else if state == .revoked || state == .notFound {
                            self.accountAction("googleSignOut")
                        } else { self.accountError = "Sign in again to open your mileage." }
                    }
                }
                return
            }
            guard sdk.hasPreviousSignIn() else { return }
            authBusy = true
            sdk.restorePreviousSignIn { [weak self] user, error in
                self?.authBusy = false
                self?.reportAccount(user, error: error == nil ? "" : "Sign in again to open your mileage.")
            }
        case "googleSignIn":
            guard let root = web.window?.rootViewController else { return }
            let presenter = root.presentedViewController ?? root
            authBusy = true
            sdk.signIn(withPresenting: presenter) { [weak self] result, error in
                self?.authBusy = false
                guard let user = result?.user, user.userID != nil, error == nil else {
                    self?.reportAccount(nil, error: "Sign-in was not completed. Try again.")
                    return
                }
                self?.reportAccount(user, reveal: true)
            }
        case "googleSignOut":
            UserDefaults.standard.removeObject(forKey: "zpAppleProfile")
            UserDefaults.standard.removeObject(forKey: "zpAppleEmail")
            sdk.signOut()
            reportAccount(nil)
        default: break
        }
    }
}

extension Navigator {
    func appleProfile(_ id: String, email: String?, reveal: Bool) {
        guard !id.isEmpty, !recording, !following else { return }
        let defaults = UserDefaults.standard
        if reveal { GIDSignIn.sharedInstance.signOut() }
        defaults.set(id, forKey: "zpAppleProfile")
        defaults.set(email, forKey: "zpAppleEmail")
        profileID = "apple." + id
        label = email ?? "Apple account"
        if reveal { info = false }
        web.callAsyncJavaScript("window.zonePilotAccount?.(subject,email,'','AP','apple',reveal)", arguments: ["subject":id, "email":label, "reveal":reveal], in:nil, in:.page, completionHandler:nil)
    }
    func eraseProfile(_ expected: String) async throws {
        guard !following, !recording, !authBusy, profileID == expected, web.url?.host == Self.home.host else { throw CocoaError(.fileWriteUnknown) }
        try recorder.eraseQueue(for: expected)
        let ok = try await web.callAsyncJavaScript("return await window.pilotErase(id)", arguments:["id":expected], in:nil, in:.page)
        guard ok as? Bool == true, profileID == expected else { throw CocoaError(.fileWriteUnknown) }
        accountAction("googleSignOut")
    }
}
