import CoreGraphics

/// When a swipe decides a vote: past a third of the card's width, right
/// approves and left declines.
enum SwipeDecision {
    enum Outcome: Equatable { case approve, decline, none }

    static func outcome(offset: CGFloat, width: CGFloat) -> Outcome {
        guard width > 0, abs(offset) >= width / 3 else { return .none }
        return offset > 0 ? .approve : .decline
    }

    /// True when a drag from `from` to `to` crosses the threshold outward,
    /// which ticks the haptic once.
    static func crossed(from: CGFloat, to: CGFloat, width: CGFloat) -> Bool {
        abs(from) < width / 3 && abs(to) >= width / 3
    }
}
