import CoreGraphics
import Testing
@testable import PickAFlick

@Suite struct SwipeDecisionTests {
    @Test func underThirdIsNone() {
        #expect(SwipeDecision.outcome(offset: 99, width: 300) == .none)
    }

    @Test func atThirdApproves() {
        #expect(SwipeDecision.outcome(offset: 100, width: 300) == .approve)
    }

    @Test func leftDeclines() {
        #expect(SwipeDecision.outcome(offset: -100, width: 300) == .decline)
    }

    @Test func crossingFiresOnceOutward() {
        #expect(SwipeDecision.crossed(from: 0, to: 120, width: 300))
        #expect(!SwipeDecision.crossed(from: 120, to: 150, width: 300))
        #expect(!SwipeDecision.crossed(from: 120, to: 90, width: 300))
        #expect(SwipeDecision.crossed(from: 90, to: 110, width: 300))
        #expect(SwipeDecision.crossed(from: -90, to: -110, width: 300))
    }
}
