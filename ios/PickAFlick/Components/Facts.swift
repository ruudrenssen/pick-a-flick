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
        // Spread across the card's width when they fit, as the web's
        // `justify-content: space-between`; they wrap when they don't.
        ViewThatFits(in: .horizontal) {
            HStack(spacing: Size.base) {
                ForEach(Array(values.enumerated()), id: \.offset) { index, value in
                    if index > 0 { Spacer(minLength: 0) }
                    Text(value).lineLimit(1)
                }
            }
            FlowLayout(spacing: Size.base) {
                ForEach(values, id: \.self) { Text($0) }
            }
        }
        .font(.plex(Size.s2, weight: .light))
        .textCase(.uppercase)
        .padding(.horizontal, Size.s1)
        .padding(.top, Size.s2)
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .combine)
    }

    private var values: [String] {
        Self.values(movie, locale: Locale(identifier: language.language))
    }
}
