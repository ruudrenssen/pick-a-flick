import Foundation

/// The API the UI tests run against (started by CI, see ios.yml), for the
/// other members, who can't be a second app on the same Simulator.
enum Backend {
    static let url = URL(string: ProcessInfo.processInfo.environment["UITEST_API_BASE_URL"] ?? "http://127.0.0.1:3100")!

    struct Joined: Decodable {
        struct Session: Decodable { let code: String }
        let token: String
        let session: Session
    }

    static func createSession(nickname: String = "Kane", providers: [Int] = [8]) async throws -> Joined {
        try await request("POST", "sessions", ["nickname": nickname, "language": "en-US",
                                               "settings": ["region": "US", "providers": providers, "kidsMode": false, "shuffle": false]])
    }

    static func join(_ code: String, nickname: String) async throws -> Joined {
        try await request("POST", "sessions/\(code)/members", ["nickname": nickname, "language": "en-US"])
    }

    static func start(_ code: String, token: String) async throws {
        let _: Ignored = try await request("POST", "sessions/\(code)/start", [String: String](), token: token)
    }

    /// Any JSON response whose content the test doesn't need.
    struct Ignored: Decodable {}

    static func request<T: Decodable>(_ method: String, _ path: String, _ body: Any?, token: String? = nil) async throws -> T {
        var request = URLRequest(url: url.appending(path: path))
        request.httpMethod = method
        if let body {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try JSONSerialization.data(withJSONObject: body)
        }
        if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw URLError(.badServerResponse, userInfo: ["body": String(decoding: data, as: UTF8.self)])
        }
        return try JSONDecoder().decode(T.self, from: data)
    }
}

import XCTest

extension XCUIApplication {
    /// The app against the test API, in English, with no remembered language.
    static func launched() -> XCUIApplication {
        let app = XCUIApplication()
        app.launchEnvironment["API_BASE_URL"] = Backend.url.absoluteString
        app.launchArguments += ["-AppleLanguages", "(en)", "-AppleLocale", "en_US", "-pick-a-flick:language", "en-US"]
        app.launch()
        return app
    }
}
