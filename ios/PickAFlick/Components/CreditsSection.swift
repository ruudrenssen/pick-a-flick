import SwiftUI

/// The web's `Credits`: Director, Writer and Music, then the top billed cast as a row to swipe through.
struct CreditsSection: View {
    static let portrait = Size.l4

    let credits: Credits
    @Environment(LanguageStore.self) private var language
    @Environment(\.themeColors) private var colors

    var body: some View {
        let t = language.labels
        let crew = [("credits.director", credits.directors), ("credits.writer", credits.writers), ("credits.music", credits.music)]
            .filter { !$0.1.isEmpty }
        VStack(alignment: .leading, spacing: Size.s2) {
            // The label above the names, side by side when they fit.
            FlowLayout(alignment: .leading, spacing: Size.base) {
                ForEach(crew, id: \.0) { key, names in
                    VStack(alignment: .leading, spacing: 2) {
                        label(t.t(key))
                        Text(names.joined(separator: ", ")).font(.plex(Size.s1, weight: .light))
                    }
                    .accessibilityElement(children: .combine)
                }
            }
            .padding(.horizontal, Size.s1)
            if !credits.cast.isEmpty {
                label(t.t("credits.cast"))
                    .accessibilityAddTraits(.isHeader)
                    .padding(.horizontal, Size.s1)
                ScrollView(.horizontal, showsIndicators: false) {
                    LazyHStack(alignment: .top, spacing: Size.s2) {
                        ForEach(Array(credits.cast.enumerated()), id: \.offset) { _, actor in
                            VStack(alignment: .leading, spacing: Size.s5) {
                                RemoteImage(actor.profileUrl) { $0.resizable().scaledToFill() } placeholder: {
                                    colors.field
                                }
                                .frame(width: Self.portrait, height: Self.portrait * 3 / 2)
                                .clipShape(RoundedRectangle(cornerRadius: Radius.thumb, style: .continuous))
                                .accessibilityHidden(true)
                                Text(actor.name).font(.plex(Size.s2, weight: .medium))
                                if !actor.character.isEmpty {
                                    Text(actor.character).font(.plex(Size.s2, weight: .light)).opacity(0.8)
                                }
                            }
                            .frame(width: Self.portrait, alignment: .leading)
                            .accessibilityElement(children: .combine)
                        }
                    }
                    .padding(.horizontal, Size.s3)
                }
                // Only as tall as the portraits: a card taller than its content
                // would otherwise stretch the row, and the swipe exclusion with it.
                .fixedSize(horizontal: false, vertical: true)
                // Scrolling the cast sideways must not swipe the Vote card.
                .excludedFromSwipe()
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func label(_ text: String) -> some View {
        Text(text)
            .font(.plex(Size.s2, weight: .medium))
            .textCase(.uppercase)
            .tracking(Size.s2 * 0.05)
            .foregroundStyle(colors.inkLabel)
    }
}
