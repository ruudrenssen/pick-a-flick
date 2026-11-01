import SwiftUI

/// The Lobby: share the invite, or start voting when this Member is the Host.
struct Lobby: View {
    let model: SessionModel
    let session: SessionView
    @Environment(AppModel.self) private var app
    @Environment(LanguageStore.self) private var language

    var body: some View {
        let t = language.labels
        let link = app.config.shareBaseURL.appending(path: session.code)
        ScreenCard(theme: .join) {
            MemberList(members: session.members, you: session.you.id)
            Title(.join, label: t.t("join.title"))
            // The artwork shows between the title and the code, as on the web.
            Spacer(minLength: Size.l5)
            SessionCode(code: session.code) {
                ShareLink(item: t.t("session.shareText", ["url": link.absoluteString])) {
                    Text(t.t("session.share"))
                        .font(.plex(Size.s1))
                        .textCase(.uppercase)
                        .tracking(Size.s1 * 0.09)
                        .frame(minHeight: Size.l3)
                }
                .accessibilityIdentifier("session.share")
            }
            if let error = model.error { ErrorMessage(error: error) }
        } bottom: {
            if session.you.isHost {
                Button(t.t("lobby.start")) { Task { await model.start() } }
                    .actionButton(.primary)
                    .disabled(model.busy)
                    .accessibilityIdentifier("lobby.start")
            } else {
                Text(t.t("lobby.waitingForHost"))
                    .font(.plex(Size.s1))
                    .textCase(.uppercase)
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: .infinity, minHeight: Size.l3)
            }
        }
    }
}
