import SwiftUI

/// Release year, country of origin, original language and age certification,
/// as values without labels.
struct Facts: View {
    let movie: Movie
    @Environment(LanguageStore.self) private var language

    static func values(_ movie: Movie, locale: Locale) -> [String] {
        [
            // TMDB dates are YYYY-MM-DD, so the year is the first four characters.
            movie.releaseDate.map { String($0.prefix(4)) } ?? "",
            movie.originCountries.map { locale.localizedString(forRegionCode: $0) ?? $0 }.joined(separator: ", "),
            movie.originalLanguage.map { locale.localizedString(forLanguageCode: $0) ?? $0 } ?? "",
            movie.certification ?? "",
        ].filter { !$0.isEmpty }
    }

    var body: some View {
        FlowLayout(spacing: Size.s1) {
            ForEach(Self.values(movie, locale: Locale(identifier: language.language)), id: \.self) { value in
                Text(value)
            }
        }
        .font(.plex(Size.s2, weight: .medium))
        .textCase(.uppercase)
        .tracking(Size.s2 * 0.1)
        .accessibilityElement(children: .combine)
    }
}
