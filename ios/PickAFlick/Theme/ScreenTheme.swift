import SwiftUI

/// An sRGB colour as the web tokens write it.
struct RGB: Equatable, Hashable, Sendable {
    let red: UInt8
    let green: UInt8
    let blue: UInt8

    init(red: UInt8, green: UInt8, blue: UInt8) {
        self.red = red
        self.green = green
        self.blue = blue
    }

    init(hex: UInt32) {
        self.init(red: UInt8((hex >> 16) & 0xFF), green: UInt8((hex >> 8) & 0xFF), blue: UInt8(hex & 0xFF))
    }

    var color: Color {
        Color(.sRGB, red: Double(red) / 255, green: Double(green) / 255, blue: Double(blue) / 255)
    }
}

/// Colours shared by every screen (tokens.css :root).
enum Palette {
    static let secondary = RGB(hex: 0x1A181A)
    static let onAccent = RGB(hex: 0x18181C)
    static let muted = RGB(hex: 0x888888)
    static let errorBg = RGB(hex: 0xB3262D)
    static let errorInk = RGB(hex: 0xFFFFFF)
    static let warningBg = RGB(hex: 0xF0B429)
    static let warningInk = RGB(hex: 0x1C1400)
}

/// One theme per screen, as `data-theme` in tokens.css. Lobby uses `join`,
/// Vote and Match use `vote` (then the movie logo's colours), and Out of
/// movies uses `nomatch`.
enum ScreenTheme: String, CaseIterable, Sendable {
    case home, create, join, vote, nomatch, e401, e404, e408, e500

    var page: RGB {
        switch self {
        case .vote: RGB(hex: 0x111213)
        case .join: RGB(hex: 0x080708)
        default: RGB(hex: 0x070707)
        }
    }

    var screen: RGB {
        switch self {
        case .vote: RGB(hex: 0x333333)
        case .join: RGB(hex: 0x12161B)
        default: RGB(hex: 0x151717)
        }
    }

    var accent: RGB {
        switch self {
        case .home: RGB(hex: 0xD2627A)
        case .create: RGB(hex: 0xE7ECF0)
        case .vote: RGB(hex: 0xDFBFA4)
        case .join: RGB(hex: 0x75F8E8)
        case .nomatch: RGB(hex: 0xF2A1B0)
        case .e401: RGB(hex: 0xE8CE3D)
        case .e404, .e500: RGB(hex: 0xFFB0B4)
        case .e408: RGB(hex: 0xAEC6D6)
        }
    }

    var inkLabel: RGB {
        switch self {
        case .home: RGB(hex: 0xD39FAA)
        case .create: RGB(hex: 0xA4A7A9)
        case .vote: RGB(hex: 0xE0C6A0)
        case .join: RGB(hex: 0xA5D0CB)
        case .nomatch: RGB(hex: 0xDFBFD1)
        case .e401: RGB(hex: 0xEACA01)
        case .e404: RGB(hex: 0xCFE5F1)
        case .e408: RGB(hex: 0xAEC6D6)
        case .e500: RGB(hex: 0xACDFF3)
        }
    }

    var ink: RGB {
        switch self {
        case .home: RGB(hex: 0xC9C8C8)
        case .create: RGB(hex: 0xC2CAD1)
        case .vote: RGB(hex: 0xDFBFA4)
        case .join: RGB(hex: 0xDEF0FA)
        case .nomatch, .e401, .e404, .e408, .e500: inkLabel
        }
    }
}
