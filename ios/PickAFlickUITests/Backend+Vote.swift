import Foundation

extension Backend {
    struct Turn: Decodable {
        struct Movie: Decodable { let id: Int; let title: String }
        let status: String
        let movie: Movie?
    }

    static func current(_ code: String, token: String) async throws -> Turn {
        try await request("GET", "sessions/\(code)/current", nil, token: token)
    }

    /// Votes as one Member until it has approved `title`, declining every other movie.
    static func vote(_ code: String, token: String, approving title: String) async throws {
        for _ in 0..<20 {
            let turn = try await current(code, token: token)
            guard let movie = turn.movie else {
                try await Task.sleep(for: .milliseconds(300))
                continue
            }
            let approve = movie.title == title
            let _: Turn = try await request("POST", "sessions/\(code)/votes",
                                            ["movieId": movie.id, "vote": approve ? "approve" : "decline"] as [String: Any],
                                            token: token)
            if approve { return }
        }
        throw URLError(.timedOut)
    }
}
