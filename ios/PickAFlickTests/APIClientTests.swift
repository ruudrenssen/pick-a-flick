import Foundation
import HTTPTypes
import Testing
@testable import PickAFlick

@Suite struct APIClientTests {
    let base = URL(string: "http://localhost:3000")!

    @Test func addsBearerToken() async throws {
        let transport = FakeTransport { _ in (200, Fixtures.session()) }
        let api = APIClient(baseURL: base, transport: transport, token: { "abc" })
        _ = try await api.session(code: "ABCD")
        #expect(transport.sent.first?.request.headerFields[.authorization] == "Bearer abc")
        #expect(transport.sent.first?.request.path == "/sessions/ABCD")
    }

    @Test func omitsTokenWhenNone() async throws {
        let transport = FakeTransport { _ in (200, "[]") }
        let api = APIClient(baseURL: base, transport: transport, token: { nil })
        _ = try await api.regions()
        #expect(transport.sent.first?.request.headerFields[.authorization] == nil)
    }

    @Test func decodesSession() async throws {
        let transport = FakeTransport { _ in (200, Fixtures.session(status: "matched", match: Fixtures.movie())) }
        let session = try await APIClient(baseURL: base, transport: transport, token: { "t" }).session(code: "ABCD")
        #expect(session.status == .matched)
        #expect(session.members.map(\.nickname) == ["Ripley", "Dallas"])
        #expect(session.match?.title == "Alien")
        #expect(session.match?.credits.directors == ["Ridley Scott"])
    }

    @Test func sendsVoteBody() async throws {
        let transport = FakeTransport { _ in (200, #"{"status":"movie","movie":\#(Fixtures.movie(id: 8))}"#) }
        let turn = try await APIClient(baseURL: base, transport: transport, token: { "t" }).vote(code: "ABCD", movieId: 7, approve: true)
        let body = try JSONSerialization.jsonObject(with: Data(transport.sent[0].body.utf8)) as? [String: Any]
        #expect(body?["movieId"] as? Int == 7)
        #expect(body?["vote"] as? String == "approve")
        #expect(turn.movie?.id == 8)
    }

    @Test(arguments: zip([404, 401, 409], [APIError.notFound, .unauthorized, .conflict]))
    func mapsStatusesToErrors(status: Int, expected: APIError) async {
        let transport = FakeTransport { _ in (status, Fixtures.error) }
        let api = APIClient(baseURL: base, transport: transport, token: { "t" })
        await #expect(throws: expected) { try await api.join(code: "ABCD", nickname: "Ash", language: "en") }
    }

    @Test func mapsTimeout() async {
        let transport = FakeTransport { _ in throw URLError(.timedOut) }
        let api = APIClient(baseURL: base, transport: transport, token: { "t" })
        await #expect(throws: APIError.timeout) { try await api.session(code: "ABCD") }
    }

    @Test func eventsURLCarriesToken() {
        let api = APIClient(baseURL: URL(string: "https://example.test/api")!, token: { nil })
        #expect(api.eventsURL(code: "ABCD", token: "t+1").absoluteString == "https://example.test/api/sessions/ABCD/events?token=t%2B1")
    }
}
