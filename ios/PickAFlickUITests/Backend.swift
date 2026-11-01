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

    static func createSession(nickname: String = "Kane") async throws -> Joined {
        try await post("sessions", ["nickname": nickname, "language": "en-US",
                                    "settings": ["region": "US", "providers": [8], "kidsMode": false, "shuffle": false]])
    }

    static func join(_ code: String, nickname: String) async throws -> Joined {
        try await post("sessions/\(code)/members", ["nickname": nickname, "language": "en-US"])
    }

    static func start(_ code: String, token: String) async throws {
        let _: EmptyBody = try await post("sessions/\(code)/start", [String: String](), token: token)
    }

    struct EmptyBody: Decodable {}

    private static func post<T: Decodable>(_ path: String, _ body: some Any, token: String? = nil) async throws -> T {
        var request = URLRequest(url: url.appending(path: path))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        request.httpBody = try JSONSerialization.data(withJSONObject: body)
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
