import Foundation
import OpenAPIRuntime
import OpenAPIURLSession

/// Every API call the app makes. SessionModel depends on this, so tests can fake it.
protocol SessionAPI: Sendable {
    func regions() async throws -> [Region]
    func kidsRatings() async throws -> [KidsRating]
    func languages() async throws -> [Language]
    func providers(region: String) async throws -> [Provider]
    func create(nickname: String, language: String, settings: Settings) async throws -> Joined
    func join(code: String, nickname: String, language: String) async throws -> Joined
    func session(code: String) async throws -> SessionView
    func setLanguage(code: String, language: String) async throws -> SessionView
    func leave(code: String) async throws
    func start(code: String) async throws -> SessionView
    func current(code: String) async throws -> Turn
    func vote(code: String, movieId: Int, approve: Bool) async throws -> Turn
    func loadMore(code: String) async throws -> SessionView
    func closest(code: String) async throws -> Closest
    func eventsURL(code: String, token: String) -> URL
}

/// The API over HTTP, through the client generated from api/openapi.json.
/// Request and response bodies pass through the app's own Codable models, so
/// views never depend on generated type names.
struct APIClient: SessionAPI {
    private let baseURL: URL
    private let client: Client

    init(baseURL: URL, transport: any ClientTransport = URLSessionTransport(), token: @escaping @Sendable () -> String?) {
        self.baseURL = baseURL
        client = Client(serverURL: baseURL, transport: transport, middlewares: [BearerMiddleware(token: token), StatusMiddleware()])
    }

    func regions() async throws -> [Region] {
        try await call { try convert(try await client.listRegions().ok.body.json) }
    }

    func kidsRatings() async throws -> [KidsRating] {
        try await call { try convert(try await client.listKidsRatings().ok.body.json) }
    }

    func languages() async throws -> [Language] {
        try await call { try convert(try await client.listLanguages().ok.body.json) }
    }

    func providers(region: String) async throws -> [Provider] {
        try await call { try convert(try await client.listProviders(query: .init(region: region)).ok.body.json) }
    }

    func create(nickname: String, language: String, settings: Settings) async throws -> Joined {
        struct Body: Encodable { let nickname: String; let language: String; let settings: Settings }
        return try await call {
            try convert(try await client.createSession(body: .json(convert(Body(nickname: nickname, language: language, settings: settings)))).created.body.json)
        }
    }

    func join(code: String, nickname: String, language: String) async throws -> Joined {
        struct Body: Encodable { let nickname: String; let language: String }
        return try await call {
            try convert(try await client.joinSession(path: .init(code: code), body: .json(convert(Body(nickname: nickname, language: language)))).created.body.json)
        }
    }

    func session(code: String) async throws -> SessionView {
        try await call { try convert(try await client.getSession(path: .init(code: code)).ok.body.json) }
    }

    func setLanguage(code: String, language: String) async throws -> SessionView {
        struct Body: Encodable { let language: String }
        return try await call {
            try convert(try await client.setLanguage(path: .init(code: code), body: .json(convert(Body(language: language)))).ok.body.json)
        }
    }

    func leave(code: String) async throws {
        try await call { _ = try await client.leaveSession(path: .init(code: code)).noContent }
    }

    func start(code: String) async throws -> SessionView {
        try await call { try convert(try await client.startSession(path: .init(code: code)).ok.body.json) }
    }

    func current(code: String) async throws -> Turn {
        try await call { try convert(try await client.getCurrentMovie(path: .init(code: code)).ok.body.json) }
    }

    func vote(code: String, movieId: Int, approve: Bool) async throws -> Turn {
        struct Body: Encodable { let movieId: Int; let vote: String }
        return try await call {
            try convert(try await client.vote(path: .init(code: code), body: .json(convert(Body(movieId: movieId, vote: approve ? "approve" : "decline")))).ok.body.json)
        }
    }

    func loadMore(code: String) async throws -> SessionView {
        try await call { try convert(try await client.loadMore(path: .init(code: code)).ok.body.json) }
    }

    func closest(code: String) async throws -> Closest {
        try await call { try convert(try await client.getClosest(path: .init(code: code)).ok.body.json) }
    }

    /// The event stream; the token goes in the query because the stream is read without the generated client.
    func eventsURL(code: String, token: String) -> URL {
        var components = URLComponents(url: baseURL.appending(path: "sessions/\(code)/events"), resolvingAgainstBaseURL: false)!
        components.percentEncodedQueryItems = [URLQueryItem(name: "token", value: token.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? token)]
        return components.url!
    }

    private func call<T>(_ body: () async throws -> T) async throws -> T {
        do {
            return try await body()
        } catch {
            throw APIError(error)
        }
    }
}

/// Re-types a value through JSON: from the app's models to generated payloads and back.
func convert<T: Decodable>(_ value: some Encodable) throws -> T {
    try JSONDecoder().decode(T.self, from: JSONEncoder().encode(value))
}
