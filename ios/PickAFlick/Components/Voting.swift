import SwiftUI

/// The current movie to vote on, or the waiting message when none is offered.
/// The poster is the screen's artwork and the facts sit in its top row.
struct Voting: View {
    let model: SessionModel
    let session: SessionView
    let art: MovieArt
    @State private var command: Bool?
    @State private var buttonsHeight = Size.l3
    @Environment(LanguageStore.self) private var language

    var body: some View {
        let t = language.labels
        let colors = art.colours.map { ThemeColors(.vote, logo: $0) } ?? ThemeColors(.vote)
        if let movie = model.turn?.movie {
            // The buttons sit at the bottom of the card, as on the web, but stay
            // put while the card is swiped away.
            ZStack(alignment: .bottom) {
                SwipeCard(enabled: !model.busy, command: $command, onDecide: { await model.vote(movieId: movie.id, approve: $0) }) {
                    MovieScreen(art: art, bottomSpace: buttonsHeight) {
                        Facts(movie: movie)
                        MovieCard(movie: movie, facts: false, revealed: art.ready)
                        if let error = model.error { ErrorMessage(error: error) }
                    }
                }
                .id(movie.id)
                HStack(spacing: Size.s5) {
                    Button(t.t("vote.decline")) { command = false }
                        .actionButton(.secondary)
                        .accessibilityIdentifier("vote.decline")
                    Button(t.t("vote.approve")) { command = true }
                        .actionButton(.primary)
                        .accessibilityIdentifier("vote.approve")
                }
                .disabled(model.busy)
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { buttonsHeight = $0 }
                .padding(.horizontal, Size.s1 + Size.s5)
                .padding(.bottom, Size.s1 + Size.s5)
                .environment(\.themeColors, colors)
                // Above the card while it is dragged.
                .zIndex(1)
            }
            .overlay(alignment: .top) { progress(colors) }
            .background(colors.page.ignoresSafeArea())
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("screen.voting")
        } else {
            ScreenCard(theme: .vote) {
                Text(t.t("vote.waiting"))
                    .font(.plex(Size.base))
                    .multilineTextAlignment(.center)
                    .padding(.top, Size.l5)
                if let error = model.error { ErrorMessage(error: error) }
            }
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("screen.voting")
        }
    }

    /// How far through the 250 movies the Session is, as a line along the top.
    private func progress(_ colors: ThemeColors) -> some View {
        let done = Double(250 - session.moviesLeft) / 250
        return GeometryReader { geo in
            Capsule()
                .fill(colors.accent)
                .frame(width: geo.size.width * min(max(done, 0), 1), height: 2)
        }
        .frame(height: 2)
        .padding(.horizontal, Size.base)
        .accessibilityElement()
        .accessibilityLabel(language.labels.t("vote.moviesLeft", ["count": String(session.moviesLeft)]))
    }
}
