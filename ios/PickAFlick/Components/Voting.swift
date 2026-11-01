import SwiftUI

/// The current movie to vote on, or the waiting message when none is offered.
/// The poster is the screen's artwork and the facts sit in its top row.
struct Voting: View {
    let model: SessionModel
    let session: SessionView
    @State private var poster: UIImage?
    @State private var command: Bool?
    @Environment(LanguageStore.self) private var language

    var body: some View {
        let t = language.labels
        let colors = ThemeColors(.vote)
        if let movie = model.turn?.movie {
            VStack(spacing: 0) {
                SwipeCard(enabled: !model.busy, command: $command, onDecide: { await model.vote(approve: $0) }) {
                    ScreenCard(theme: .vote, art: poster.map { Image(uiImage: $0) }) {
                        Facts(movie: movie)
                        MovieCard(movie: movie, facts: false)
                        if let error = model.error { ErrorMessage(error: error) }
                    }
                }
                .id(movie.id)
                HStack(spacing: Size.s2) {
                    Button(t.t("vote.decline")) { command = false }
                        .buttonStyle(.secondary)
                        .accessibilityIdentifier("vote.decline")
                    Button(t.t("vote.approve")) { command = true }
                        .buttonStyle(.primary)
                        .accessibilityIdentifier("vote.approve")
                }
                .disabled(model.busy)
                .padding(.horizontal, Size.s1)
                .padding(.bottom, Size.s1)
                .environment(\.themeColors, colors)
            }
            .overlay(alignment: .top) { progress(colors) }
            .background(colors.page.ignoresSafeArea())
            .task(id: movie.posterUrl) {
                poster = nil
                guard let url = movie.posterUrl.flatMap(URL.init(string:)) else { return }
                poster = try? await ImageLoader.shared.image(for: url)
            }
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
