import Foundation
@testable import PickAFlick

/// A scripted SessionAPI that records calls.
final class FakeAPI: SessionAPI, @unchecked Sendable {
    private(set) var calls: [String] = []
    var sessionResult: Result<SessionView, APIError> = .success(TestData.session())
    var turnResult: Result<Turn, APIError> = .success(Turn(status: .movie, movie: TestData.movie()))
    /// Holds each vote until the test lets it through, to test overlapping votes.
    var voteGate: (() async -> Void)?

    private func record(_ call: String) { calls.append(call) }

    func regions() async throws -> [Region] { record("regions"); return [] }
    func kidsRatings() async throws -> [KidsRating] { record("kidsRatings"); return [] }
    func languages() async throws -> [Language] { record("languages"); return [] }
    func providers(region: String) async throws -> [Provider] { record("providers \(region)"); return [] }
    func create(nickname: String, language: String, settings: Settings) async throws -> Joined {
        record("create"); return Joined(token: "t", session: try sessionResult.get())
    }
    func join(code: String, nickname: String, language: String) async throws -> Joined {
        record("join \(code)"); return Joined(token: "t", session: try sessionResult.get())
    }
    func session(code: String) async throws -> SessionView { record("session"); return try sessionResult.get() }
    func setLanguage(code: String, language: String) async throws -> SessionView {
        record("setLanguage \(language)"); return try sessionResult.get()
    }
    func leave(code: String) async throws { record("leave") }
    func start(code: String) async throws -> SessionView { record("start"); return try sessionResult.get() }
    func current(code: String) async throws -> Turn { record("current"); return try turnResult.get() }
    func vote(code: String, movieId: Int, approve: Bool) async throws -> Turn {
        record("vote \(movieId) \(approve ? "approve" : "decline")")
        if let voteGate { await voteGate() }
        return try turnResult.get()
    }
    func loadMore(code: String) async throws -> SessionView { record("loadMore"); return try sessionResult.get() }
    func closest(code: String) async throws -> Closest { record("closest"); return Closest(movie: nil, approvals: 0, members: 2) }
    func eventsURL(code: String, token: String) -> URL { URL(string: "http://localhost/sessions/\(code)/events?token=\(token)")! }
}

enum TestData {
    static func movie(id: Int = 7) -> Movie {
        Movie(id: id, title: "Alien", overview: "", releaseDate: nil, posterUrl: nil, voteAverage: 8, logoUrl: nil,
              credits: Credits(directors: [], writers: [], music: [], cast: []), genres: [], originCountries: [],
              originalLanguage: nil, certification: nil, services: [])
    }

    static let ripley = Member(id: "m1", nickname: "Ripley", language: "en", isHost: true)
    static let dallas = Member(id: "m2", nickname: "Dallas", language: "en", isHost: false)

    static func session(status: SessionView.Status = .lobby, you: Member = ripley, members: [Member] = [ripley, dallas]) -> SessionView {
        SessionView(code: "ABCD", status: status, settings: Settings(region: "NL", providers: [8], kidsMode: false, shuffle: false),
                    you: you, members: members, moviesLeft: 250, canLoadMore: false, match: nil)
    }
}
