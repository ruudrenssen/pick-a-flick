import SwiftUI

/// IBM Plex Sans, the app's only font. Japanese and Korean use their own
/// Plex cuts, as on the web. Names are the fonts' PostScript names.
enum PlexFont {
    enum Weight: Sendable {
        case thin, regular, medium
    }

    static func name(weight: Weight, language: String, italic: Bool = false) -> String {
        let base = language.split(separator: "-").first.map(String.init) ?? ""
        let family = switch base {
        case "ja": "IBMPlexSansJP"
        case "ko": "IBMPlexSansKR"
        default: "IBMPlexSans"
        }
        if italic && family == "IBMPlexSans" { return "IBMPlexSans-Italic" }
        return switch weight {
        case .thin: "\(family)-Thin"
        case .regular: family
        case .medium: "\(family)-Medm"
        }
    }
}

extension Font {
    /// Plex at a size from the scale, growing with Dynamic Type.
    static func plex(_ size: CGFloat, weight: PlexFont.Weight = .regular, language: String = "en", italic: Bool = false) -> Font {
        .custom(PlexFont.name(weight: weight, language: language, italic: italic), size: size)
    }
}
