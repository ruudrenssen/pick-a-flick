import Foundation

/// Where the app finds the API and what share links look like, per build
/// configuration (see ios/Config/*.xcconfig). Never hard-code these: the
/// domain is temporary.
struct AppConfig: Equatable, Sendable {
    enum Problem: Error, Equatable {
        case missing(String)
        case invalid(String)
    }

    let apiBaseURL: URL
    let shareBaseURL: URL

    init(info: [String: Any]) throws {
        apiBaseURL = try Self.url("API_BASE_URL", in: info)
        shareBaseURL = try Self.url("SHARE_BASE_URL", in: info)
    }

    private static func url(_ key: String, in info: [String: Any]) throws -> URL {
        guard let raw = info[key] as? String, !raw.isEmpty else { throw Problem.missing(key) }
        guard let url = URL(string: raw), url.scheme != nil, url.host() != nil else { throw Problem.invalid(key) }
        return url
    }

    /// The configuration built into this app's Info.plist.
    static let current: AppConfig = {
        do {
            var info = Bundle.main.infoDictionary ?? [:]
            #if DEBUG
            // UI tests point Debug builds at their own API (see PickAFlickUITests).
            if let api = ProcessInfo.processInfo.environment["API_BASE_URL"] { info["API_BASE_URL"] = api }
            #endif
            return try AppConfig(info: info)
        } catch {
            fatalError("Info.plist is missing a URL: \(error)")
        }
    }()
}
