import Foundation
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

@MainActor @Suite struct SwipeExclusionsTests {
    @Test func dragsStartingInARegisteredAreaAreExcluded() {
        let exclusions = SwipeExclusions()
        let cast = UUID()
        exclusions.set(cast, CGRect(x: 0, y: 500, width: 400, height: 120))
        #expect(exclusions.contains(CGPoint(x: 200, y: 560)))
        #expect(!exclusions.contains(CGPoint(x: 200, y: 300)))
        exclusions.set(cast, nil)
        #expect(!exclusions.contains(CGPoint(x: 200, y: 560)))
    }
}
