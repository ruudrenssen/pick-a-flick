import SwiftUI

/// IBM Plex Sans, the app's only font. Japanese and Korean use their own
/// Plex cuts, as on the web. Names are the fonts' PostScript names.
enum PlexFont {
    enum Weight: Sendable {
        case thin, light, regular, medium, bold
    }

    static func name(weight: Weight, language: String, italic: Bool = false) -> String {
        let base = language.split(separator: "-").first.map(String.init) ?? ""
        let family = switch base {
        case "ja": "IBMPlexSansJP"
        case "ko": "IBMPlexSansKR"
        default: "IBMPlexSans"
        }
        if italic && family == "IBMPlexSans" { return "IBMPlexSans-Italic" }
        // The Japanese and Korean cuts ship in three weights; light and bold use the nearest.
        let latin = family == "IBMPlexSans"
        return switch weight {
        case .thin: "\(family)-Thin"
        case .light: latin ? "IBMPlexSans-Light" : "\(family)-Thin"
        case .regular: family
        case .medium: "\(family)-Medm"
        case .bold: latin ? "IBMPlexSans-Bold" : "\(family)-Medm"
        }
    }
}

extension Font {
    /// Plex at a size from the scale, growing with Dynamic Type.
    static func plex(_ size: CGFloat, weight: PlexFont.Weight = .regular, language: String = "en", italic: Bool = false) -> Font {
        .custom(PlexFont.name(weight: weight, language: language, italic: italic), size: size)
    }

    /// IBM Plex Mono, for session codes as on the web.
    static func plexMono(_ size: CGFloat) -> Font {
        .custom("IBMPlexMono", size: size)
    }
}
