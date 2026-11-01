import CoreGraphics
import Foundation

/// The size scale from web/src/styles/tokens.css: each step is
/// exp(0.28402542) times the one below, around a 16 pt base.
enum Size {
    static let base: CGFloat = 16
    static let ratio = 0.28402542

    static func step(_ n: Int) -> CGFloat {
        base * CGFloat(exp(Double(n) * ratio))
    }

    static let s5 = step(-5)
    static let s4 = step(-4)
    static let s3 = step(-3)
    static let s2 = step(-2)
    static let s1 = step(-1)
    static let l1 = step(1)
    static let l2 = step(2)
    static let l3 = step(3)
    static let l4 = step(4)
    static let l5 = step(5)
}

/// Corner radii. A parent's radius is its child's radius plus the padding
/// between them, so nested corners stay concentric.
enum Radius {
    static func nested(child: CGFloat, padding: CGFloat) -> CGFloat {
        child + padding
    }

    static let control = Size.base
    static let card = nested(child: control, padding: Size.s5)
    static let screen = nested(child: card, padding: Size.s1)
    static let thumb = Size.s4
    static let toggle = nested(child: thumb, padding: Size.s5)
}

/// Durations.
enum Motion {
    /// The poster and title fade (--fade).
    static let fade: TimeInterval = 0.6
}
