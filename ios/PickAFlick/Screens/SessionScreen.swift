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
        let t = language.labels
        phase
            .navigationBarBackButtonHidden()
            .appToolbar {
                Button(t.t("session.leave")) { Task { await model.leave() } }
                    .buttonStyle(.headerAction)
                    .accessibilityIdentifier("session.leave")
            }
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
        switch model.session?.status {
        case nil:
            ScreenCard(theme: .join) {
                if let error = model.error { ErrorMessage(error: error) }
            }
        case .lobby?:
            ScreenCard(theme: .join) {
                SessionCode(code: model.code)
                if let error = model.error { ErrorMessage(error: error) }
            }
        case .voting?, .matched?:
            ScreenCard(theme: .vote) {
                Text(model.turn?.movie?.title ?? model.session?.match?.title ?? "")
                if let error = model.error { ErrorMessage(error: error) }
            }
        case .exhausted?:
            ScreenCard(theme: .nomatch) {
                if let error = model.error { ErrorMessage(error: error) }
            }
        }
    }
}
