import SwiftUI

/// Home: join by code, or create a Session.
struct HomeView: View {
    @Environment(AppModel.self) private var app
    @Environment(LanguageStore.self) private var language

    var body: some View {
        let t = language.labels
        ScreenCard(theme: .home) {
            Title(.home, label: Bundle.main.object(forInfoDictionaryKey: "CFBundleDisplayName") as? String ?? "Pick a Flick")
                .padding(.top, Size.l3)
            JoinForm { code in app.open(code) }
                .padding(.vertical, Size.l5)
            Text(t.t("home.create.description"))
                .font(.plex(Size.s1, weight: .thin))
                .multilineTextAlignment(.center)
            Button(t.t("home.create.cta")) { app.path.append(.create) }
                .actionButton(.secondary)
                .accessibilityIdentifier("home.create")
        }
        .appToolbar()
    }
}
