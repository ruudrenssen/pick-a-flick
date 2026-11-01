import SwiftUI

/// A Session by its code: Join for newcomers, otherwise the Session itself,
/// switching between Lobby, Vote, Match and Out of movies. A Member whose
/// token stops working sees the Unauthorized screen, as on the web.
struct SessionScreen: View {
    enum Phase { case checking, join, member, unauthorized }

    let code: String
    @Environment(AppModel.self) private var app
    @Environment(LanguageStore.self) private var language
    @State private var phase = Phase.checking

    var body: some View {
        Group {
            switch phase {
            case .checking:
                Color.clear
            case .join:
                JoinView(code: code) { phase = .member }
            case .member:
                SessionContent(model: SessionModel(code: code, api: app.api(for: code), tokens: app.tokens)) {
                    phase = .unauthorized
                }
            case .unauthorized:
                ErrorScreen(kind: .e401, title: language.labels.t("unauthorized.title"),
                            intro: language.labels.t("unauthorized.intro"))
                    .navigationBarBackButtonHidden()
                    .appToolbar()
            }
        }
        .onAppear {
            if phase == .checking { phase = app.tokens.token(for: code) != nil ? .member : .join }
        }
    }
}

/// The Session's phases, following its event stream.
struct SessionContent: View {
    @State var model: SessionModel
    let onLostToken: () -> Void
    @Environment(AppModel.self) private var app
    @Environment(LanguageStore.self) private var language
    @Environment(\.scenePhase) private var scenePhase
    /// The poster and logo colours of the movie on screen, kept from Vote to
    /// Match so the same movie doesn't load again.
    @State private var art = MovieArt()

    private var shownMovie: Movie? {
        switch model.session?.status {
        case .voting?: model.turn?.movie
        case .matched?: model.session?.match
        default: nil
        }
    }

    var body: some View {
        phase
            .navigationBarBackButtonHidden()
            .appToolbar { LeaveButton(model: model) }
            // Following stops in the background and starts again, with a refresh, on return.
            .task(id: scenePhase == .background) {
                guard scenePhase != .background else { return }
                await model.follow()
            }
            .task(id: shownMovie.map { [$0.posterUrl, $0.logoUrl] }) {
                if let movie = shownMovie { await art.load(movie) }
            }
            .onChange(of: language.language) { _, new in Task { await model.setLanguage(new) } }
            .onChange(of: model.exit) { _, exit in
                switch exit {
                case .join?: onLostToken()
                case .home?: app.goHome()
                case nil: break
                }
            }
    }

    @ViewBuilder private var phase: some View {
        if let session = model.session {
            switch session.status {
            case .lobby: lobby(session)
            case .voting: Voting(model: model, session: session, art: art)
            case .matched: matched(session)
            case .exhausted: Exhausted(model: model, session: session)
            }
        } else {
            ScreenCard(theme: .join) {
                if let error = model.error {
                    ErrorMessage(error: error)
                } else {
                    Text(language.labels.t("common.loading"))
                        .font(.plex(Size.base))
                        .padding(.top, Size.l5)
                }
            }
        }
    }

    private func lobby(_ session: SessionView) -> some View {
        ScreenCard(theme: .join) {
            Lobby(model: model, session: session)
            if let error = model.error { ErrorMessage(error: error) }
        }
    }

    @ViewBuilder private func matched(_ session: SessionView) -> some View {
        if let match = session.match {
            Matched(match: match, model: model, art: art)
        }
    }
}
