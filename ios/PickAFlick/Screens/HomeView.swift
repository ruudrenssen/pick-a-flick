import SwiftUI

/// Home: join by code, or create a Session.
struct HomeView: View {
    @Environment(AppModel.self) private var app
    @Environment(LanguageStore.self) private var language

    var body: some View {
        let t = language.labels
        ScreenCard(theme: .home, hidesBottomWhileTyping: true) {
            Title(.home, label: Bundle.main.object(forInfoDictionaryKey: "CFBundleDisplayName") as? String ?? "Pick a Flick")
            // The artwork shows between the title and the join form, as on the web.
            Spacer(minLength: Size.l5)
            JoinForm { code in app.open(code) }
                .padding(.vertical, Size.l3)
            Text(t.t("home.create.description"))
                .font(.plex(Size.s1, weight: .light))
                .multilineTextAlignment(.center)
                .padding(Size.s2)
        } bottom: {
            Button(t.t("home.create.cta")) { app.path.append(.create) }
                .actionButton(.secondary)
                .accessibilityIdentifier("home.create")
        }
        .appToolbar()
    }
}
