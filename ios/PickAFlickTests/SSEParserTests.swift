import Foundation
import Testing
@testable import PickAFlick

@Suite struct SSEParserTests {
    private func events(_ lines: [String]) -> [String] {
        var parser = SSEParser()
        return lines.compactMap { parser.feed(line: $0) }
    }

    @Test func parsesNamedEvent() {
        #expect(events(["event: member_joined", "data: {}", ""]) == ["member_joined"])
    }

    @Test func ignoresComments() {
        #expect(events([": keep-alive", ""]) == [])
    }

    @Test func defaultsToMessage() {
        #expect(events(["data: {}", ""]) == ["message"])
    }

    @Test func parsesSeveralEvents() {
        #expect(events(["event: a", "data: 1", "", "event: b", "data: 2", ""]) == ["a", "b"])
    }
}
