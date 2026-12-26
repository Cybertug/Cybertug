import GoogleSignIn
import WebKit

extension Navigator {
    static var googleEnabled: Bool {
        guard let id = Bundle.main.object(forInfoDictionaryKey: "GIDClientID") as? String,
              id.hasSuffix(".apps.googleusercontent.com"),
              let entries = Bundle.main.object(forInfoDictionaryKey: "CFBundleURLTypes") as? [[String: Any]] else { return false }
        let scheme = id.split(separator: ".").reversed().joined(separator: ".")
        return entries.contains { ($0["CFBundleURLSchemes"] as? [String])?.contains(scheme) == true }
    }

    private func reportAccount(_ user: GIDGoogleUser?, error: String = "") {
        guard web.url?.host == Self.home.host, web.url?.scheme == "https" else { return }
        // Keep Google tokens in the SDK. Only the local profile selector is needed by the web UI.
        let words = (user?.profile?.name ?? "").split(whereSeparator: { $0.isWhitespace })
        var initials = words.first.map { String($0.prefix(1)) } ?? ""
        if words.count > 1, let last = words.last { initials += String(last.prefix(1)) }
        web.callAsyncJavaScript("window.zonePilotAccount?.(subject,email,message,initials)",
            arguments: ["subject": user?.userID ?? "", "email": user?.profile?.email ?? "Google account", "message": error, "initials": initials],
            in: nil, in: .page, completionHandler: nil)
    }

    func accountAction(_ action: String) {
        guard Self.googleEnabled, !following, !authBusy else { return }
        let sdk = GIDSignIn.sharedInstance
        switch action {
        case "googleRestore":
            guard sdk.hasPreviousSignIn() else { return }
            authBusy = true
            sdk.restorePreviousSignIn { [weak self] user, error in
                self?.authBusy = false
                self?.reportAccount(user, error: error == nil ? "" : "Sign in again to open your mileage.")
            }
        case "googleSignIn":
            guard let presenter = web.window?.rootViewController else { return }
            authBusy = true
            sdk.signIn(withPresenting: presenter) { [weak self] result, error in
                self?.authBusy = false
                guard let user = result?.user, user.userID != nil, error == nil else {
                    self?.reportAccount(nil, error: "Sign-in was not completed. Try again.")
                    return
                }
                self?.reportAccount(user)
            }
        case "googleSignOut":
            sdk.signOut()
            reportAccount(nil)
        default: break
        }
    }
}
