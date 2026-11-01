import Foundation
import Testing
@testable import PickAFlick

/// A scripted connection: each attempt either fails or yields its lines and then ends.
final class FakeConnections: @unchecked Sendable {
    enum Attempt { case fail, refuse(APIError), lines([String]) }
    private var attempts: [Attempt]
    private(set) var sleeps: [Duration] = []
    private(set) var connects = 0

    init(_ attempts: [Attempt]) { self.attempts = attempts }

    func lines(_ url: URL) async throws -> AsyncThrowingStream<String, Error> {
        connects += 1
        guard !attempts.isEmpty else {
            // Out of script: hang until cancelled, like an idle stream.
            return AsyncThrowingStream { _ in }
        }
        switch attempts.removeFirst() {
        case .fail: throw URLError(.networkConnectionLost)
        case .refuse(let error): throw error
        case .lines(let lines):
            return AsyncThrowingStream { continuation in
                for line in lines { continuation.yield(line) }
                continuation.finish()
            }
        }
    }

    func sleep(_ duration: Duration) async throws {
        sleeps.append(duration)
    }
}

// The fake sleep returns at once, so the stream may reconnect (and sleep) again
// before the consumer's stop reaches it: tests check the waits up to the last
// signal they count.
@Suite struct EventStreamTests {
    private let url = URL(string: "http://localhost/sessions/ABCD/events?token=t")!

    /// Collects `count` refresh signals.
    private func collect(_ stream: EventStream, _ count: Int) async -> Int {
        var seen = 0
        for await _ in stream.events() {
            seen += 1
            if seen == count { break }
        }
        return seen
    }

    @Test func reconnectsWithBackoffAndRefreshes() async {
        let fake = FakeConnections([.fail, .fail, .fail, .lines([": hello", "event: member_joined", "data: {}", ""])])
        let stream = EventStream(url: url, lines: fake.lines, sleep: fake.sleep)
        // One refresh for the connection, one for the event.
        #expect(await collect(stream, 2) == 2)
        #expect(Array(fake.sleeps.prefix(3)) == [.seconds(1), .seconds(2), .seconds(4)])
    }

    @Test func resetsBackoffAfterEvent() async {
        let fake = FakeConnections([.fail, .lines(["event: a", "data: {}", ""]), .fail, .lines([])])
        let stream = EventStream(url: url, lines: fake.lines, sleep: fake.sleep)
        // connect, event, (drop) … connect again
        #expect(await collect(stream, 3) == 3)
        // Back to 1 s after the event, then growing again.
        #expect(Array(fake.sleeps.prefix(3)) == [.seconds(1), .seconds(1), .seconds(2)])
    }

    @Test func stopsWithOneRefreshWhenRefused() async {
        let fake = FakeConnections([.refuse(.notFound)])
        let stream = EventStream(url: url, lines: fake.lines, sleep: fake.sleep)
        var seen = 0
        for await _ in stream.events() { seen += 1 }
        #expect(seen == 1)
        #expect(fake.sleeps.isEmpty)
    }

    @Test func capsAt15Seconds() async {
        let fake = FakeConnections(Array(repeating: .fail, count: 7) + [.lines([])])
        let stream = EventStream(url: url, lines: fake.lines, sleep: fake.sleep)
        #expect(await collect(stream, 1) == 1)
        #expect(Array(fake.sleeps.prefix(7)) == [1, 2, 4, 8, 15, 15, 15].map { Duration.seconds($0) })
    }
}
