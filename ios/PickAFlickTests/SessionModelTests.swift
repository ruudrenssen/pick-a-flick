import Foundation
import Testing
@testable import PickAFlick

@MainActor @Suite struct SessionModelTests {
    let api = FakeAPI()
    let tokens = MemoryTokenStore()

    private func model(events: [FakeConnections.Attempt] = []) -> SessionModel {
        tokens.save("t", for: "ABCD")
        let fake = FakeConnections(events)
        return SessionModel(code: "ABCD", api: api, tokens: tokens, events: { EventStream(url: $0, lines: fake.lines, sleep: fake.sleep) })
    }

    @Test func refreshLoadsSessionAndTurnWhileVoting() async {
        api.sessionResult = .success(TestData.session(status: .voting))
        let session = model()
        await session.refresh()
        #expect(session.session?.status == .voting)
        #expect(session.turn?.movie?.id == 7)
        #expect(api.calls == ["session", "current"])
    }

    @Test func refreshSkipsTurnInLobby() async {
        let session = model()
        await session.refresh()
        #expect(api.calls == ["session"])
        #expect(session.turn == nil)
    }

    @Test func ignoresSecondVoteWhileBusy() async {
        api.sessionResult = .success(TestData.session(status: .voting))
        let session = model()
        await session.refresh()
        let (gate, open) = AsyncStream<Void>.makeStream()
        api.voteGate = { for await _ in gate { return } }
        async let first: Void = session.vote(movieId: 7, approve: true)
        await Task.yield()
        while !session.busy { await Task.yield() }
        await session.vote(movieId: 7, approve: false)
        open.yield()
        await first
        #expect(api.calls.filter { $0.hasPrefix("vote") } == ["vote 7 approve"])
    }

    @Test func ignoresVoteForMovieNoLongerShown() async {
        api.sessionResult = .success(TestData.session(status: .voting))
        let session = model()
        await session.refresh()
        await session.vote(movieId: 99, approve: true)
        #expect(!api.calls.contains { $0.hasPrefix("vote") })
    }

    @Test func followRefreshesBeforeTheStreamAndStopsWhenRefused() async {
        let session = model(events: [.refuse(.unauthorized)])
        api.sessionResult = .failure(.unauthorized)
        await session.follow()
        #expect(session.exit == .join)
        #expect(tokens.token(for: "ABCD") == nil)
    }

    @Test func unauthorizedClearsTokenAndExitsToJoin() async {
        api.sessionResult = .failure(.unauthorized)
        let session = model()
        await session.refresh()
        #expect(session.exit == .join)
        #expect(tokens.token(for: "ABCD") == nil)
    }

    @Test func expiredSessionClearsTokenAndGoesHome() async {
        api.sessionResult = .failure(.notFound)
        let session = model()
        await session.refresh()
        #expect(session.exit == .home)
        #expect(tokens.token(for: "ABCD") == nil)
    }

    @Test func otherErrorsShowAsNotice() async {
        api.sessionResult = .failure(.timeout)
        let session = model()
        await session.refresh()
        #expect(session.error == .timeout)
        #expect(session.exit == nil)
        #expect(tokens.token(for: "ABCD") == "t")
    }

    @Test func eventTriggersRefresh() async {
        let session = model(events: [.lines(["event: member_joined", "data: {}", ""])])
        let following = Task { await session.follow() }
        // One refresh on connect, one for the event.
        while api.calls.filter({ $0 == "session" }).count < 2 { await Task.yield() }
        following.cancel()
        // The fake stream reconnects at once, so a third refresh may land before the cancel.
        #expect(api.calls.filter { $0 == "session" }.count >= 2)
    }

    @Test func leaveClearsToken() async {
        let session = model()
        await session.leave()
        #expect(api.calls == ["leave"])
        #expect(tokens.token(for: "ABCD") == nil)
        #expect(session.exit == .home)
    }

    @Test func setLanguagePatchesThenRefreshes() async {
        let session = model()
        await session.setLanguage("nl")
        #expect(api.calls == ["setLanguage nl", "session"])
    }

    @Test func tokenStoreRoundTrip() {
        for store in [MemoryTokenStore(), KeychainTokenStore(service: "pick-a-flick.tests.\(UUID().uuidString)")] as [any TokenStore] {
            #expect(store.token(for: "WXYZ") == nil)
            store.save("secret", for: "WXYZ")
            #expect(store.token(for: "WXYZ") == "secret")
            store.remove(for: "WXYZ")
            #expect(store.token(for: "WXYZ") == nil)
        }
    }
}
