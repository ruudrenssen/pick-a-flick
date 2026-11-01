import SwiftUI

/// A movie's details. Vote shows the facts in its top row and the poster as
/// the screen's artwork, so `facts: false` leaves them out here.
struct MovieCard: View {
    let movie: Movie
    var facts = true
    @Environment(LanguageStore.self) private var language

    var body: some View {
        VStack(spacing: Size.s1) {
            if facts {
                Facts(movie: movie)
            }
            StarRating(value: movie.voteAverage)
                .padding(.top, Size.base)
            MovieTitle(movie: movie)
            if !movie.genres.isEmpty {
                Text(movie.genres.joined(separator: ", "))
                    .font(.plex(Size.s1, weight: .medium))
                    .multilineTextAlignment(.center)
            }
            Text(movie.overview)
                .font(.plex(Size.base, language: language.language))
                .frame(maxWidth: .infinity, alignment: .leading)
            CreditsSection(credits: movie.credits)
        }
    }
}

/// The movie's logo, or its title as text when it has none.
struct MovieTitle: View {
    let movie: Movie
    @Environment(LanguageStore.self) private var language

    var body: some View {
        Group {
            if let logo = movie.logoUrl {
                RemoteImage(logo) { $0.resizable().scaledToFit() } placeholder: { text }
                    .frame(maxWidth: 320, maxHeight: 140)
            } else {
                text
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(movie.title)
        .accessibilityAddTraits(.isHeader)
        .accessibilityIdentifier("movie.title")
    }

    private var text: some View {
        Text(movie.title)
            .font(.plex(Size.l3, weight: .medium, language: language.language))
            .multilineTextAlignment(.center)
    }
}
