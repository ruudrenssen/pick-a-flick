import SwiftUI

/// The Match: the movie everyone approved, and where to stream it. It
/// arrives with a success haptic and a short reveal.
struct Matched: View {
    let match: Movie
    let model: SessionModel
    let art: MovieArt
    @State private var revealed = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        MovieScreen(art: art) {
            MovieCard(movie: match, services: true, revealed: art.ready)
            if let error = model.error { ErrorMessage(error: error) }
        }
        .scaleEffect(revealed || reduceMotion ? 1 : 0.92)
        .opacity(revealed ? 1 : 0)
        .sensoryFeedback(.success, trigger: revealed) { _, now in now }
        .onAppear {
            withAnimation(reduceMotion ? .easeOut(duration: 0.2) : .spring(duration: 0.5, bounce: 0.3)) { revealed = true }
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("screen.matched")
    }
}

/// Vote's and Match's card: the vote theme recoloured from the logo, with the
/// poster as its artwork.
struct MovieScreen<Content: View>: View {
    let art: MovieArt
    /// Room kept free at the bottom of the card, for Vote's buttons laid over it.
    var bottomSpace: CGFloat = 0
    @ViewBuilder var content: Content

    var body: some View {
        let colors = art.colours.map { ThemeColors(.vote, logo: $0) } ?? ThemeColors(.vote)
        ScreenCard(theme: .vote, colors: colors, background: AnyView(PosterBackground(poster: art.poster, ready: art.ready))) {
            content
        } bottom: {
            if bottomSpace > 0 { Color.clear.frame(height: bottomSpace) }
        }
        .animation(.easeOut(duration: Motion.fade), value: colors)
    }
}
