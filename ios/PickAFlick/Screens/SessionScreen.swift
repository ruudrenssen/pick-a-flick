import SwiftUI

/// A Session by its code: Join for newcomers, otherwise the Session itself,
/// switching between Lobby, Vote, Match and Out of movies.
struct SessionScreen: View {
    let code: String
    @Environment(AppModel.self) private var app
    @State private var joined: Bool?

    var body: some View {
        Group {
            if joined == true {
                SessionContent(model: SessionModel(code: code, api: app.api(for: code), tokens: app.tokens)) {
                    joined = false
                }
            } else if joined == false {
                JoinView(code: code) { joined = true }
            } else {
                Color.clear
            }
        }
        .onAppear { if joined == nil { joined = app.tokens.token(for: code) != nil } }
    }
}

/// The Session's phases, following its event stream.
struct SessionContent: View {
    @State var model: SessionModel
    let onLostToken: () -> Void
    @Environment(AppModel.self) private var app
    @Environment(LanguageStore.self) private var language
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        phase
            .navigationBarBackButtonHidden()
            .appToolbar { LeaveButton(model: model) }
            // Following stops in the background and starts again, with a refresh, on return.
            .task(id: scenePhase == .background) {
                guard scenePhase != .background else { return }
                await model.follow()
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
            case .voting: Voting(model: model, session: session)
            case .matched: matched
            case .exhausted: exhausted
            }
        } else {
            ScreenCard(theme: .join) {
                if let error = model.error { ErrorMessage(error: error) }
            }
        }
    }

    private func lobby(_ session: SessionView) -> some View {
        ScreenCard(theme: .join) {
            Lobby(model: model, session: session)
            if let error = model.error { ErrorMessage(error: error) }
        }
    }

    private var matched: some View {
        ScreenCard(theme: .vote) {
            if let match = model.session?.match { MovieCard(movie: match) }
            if let error = model.error { ErrorMessage(error: error) }
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("screen.matched")
    }

    private var exhausted: some View {
        ScreenCard(theme: .nomatch) {
            if let error = model.error { ErrorMessage(error: error) }
        }
    }
}
