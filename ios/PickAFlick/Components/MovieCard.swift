import SwiftUI

/// A movie's details. Vote shows the facts in its top row and the poster as
/// the screen's artwork, so `facts: false` leaves them out here.
struct MovieCard: View {
    let movie: Movie
    var facts = true
    var services = false
    /// False until the poster and logo have loaded: the rating and title then fade in.
    var revealed = true
    @Environment(LanguageStore.self) private var language
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.themeColors) private var colors

    var body: some View {
        // As the web's .movie-card: a column with 1ex between its parts.
        VStack(alignment: .leading, spacing: Size.s2) {
            if facts {
                Facts(movie: movie)
            }
            Group {
                StarRating(value: movie.voteAverage)
                    .frame(maxWidth: .infinity)
                    .padding(.top, Size.base)
                // The title tops a 3:2 box, leaving room to see the poster below it.
                MovieTitle(movie: movie)
                    .padding(.horizontal, Size.l5)
                    .padding(.bottom, Size.l3)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                    .aspectRatio(3 / 2, contentMode: .fit)
            }
            .opacity(revealed ? 1 : 0)
            .animation(reduceMotion ? nil : .easeOut(duration: Motion.fade).delay(Motion.fade), value: revealed)
            if services {
                StreamingServices(services: movie.services)
                    .frame(maxWidth: .infinity)
            }
            Group {
                if !movie.genres.isEmpty {
                    Text(movie.genres.joined(separator: ", "))
                        .foregroundStyle(colors.inkLabel)
                }
                Text(movie.overview)
            }
            .font(.plex(Size.s1, language: language.language))
            .padding(.horizontal, Size.s1)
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
            .font(.plex(Size.l3, weight: .bold, language: language.language))
            .multilineTextAlignment(.center)
    }
}
