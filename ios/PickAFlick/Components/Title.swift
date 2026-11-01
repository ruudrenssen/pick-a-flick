import SwiftUI

/// Title lettering per screen, drawn by Rudy. Asset names are `title-<name>`.
enum TitleArt: String {
    case home, create, join, nomatch, e401, e404

    /// The app's name reads the same in every language.
    var anyLanguage: Bool { self == .home }
}

/// A screen's poster title. Most lettering is drawn in English, so other
/// languages get the translated text; either way VoiceOver reads the text.
struct Title: View {
    let art: TitleArt?
    let label: String
    @Environment(LanguageStore.self) private var language

    init(_ art: TitleArt?, label: String) {
        self.art = art
        self.label = label
    }

    var body: some View {
        Group {
            if let art, art.anyLanguage || baseLanguage(language.language) == "en" {
                Image("title-\(art.rawValue)")
                    .resizable()
                    .scaledToFit()
                    .frame(maxWidth: 432)
            } else {
                Text(label)
                    .font(.plex(Size.l3, language: language.language))
                    .multilineTextAlignment(.center)
            }
        }
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label)
        .accessibilityAddTraits(.isHeader)
    }
}
