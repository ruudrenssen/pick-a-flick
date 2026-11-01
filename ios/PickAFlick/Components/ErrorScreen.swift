import SwiftUI

/// A screen for when things went wrong, with its own theme and lettering,
/// and the way back home.
struct ErrorScreen: View {
    enum Kind: String { case e401, e404 }

    let kind: Kind
    let title: String
    var intro: String?
    @Environment(AppModel.self) private var app
    @Environment(LanguageStore.self) private var language

    var body: some View {
        ScreenCard(theme: kind == .e401 ? .e401 : .e404) {
            Title(kind == .e401 ? .e401 : .e404, label: title)
                .padding(.top, Size.l5)
            if let intro {
                Text(intro)
                    .font(.plex(Size.base))
                    .multilineTextAlignment(.center)
            }
        } bottom: {
            Button(language.labels.t("common.backHome")) { app.goHome() }
                .actionButton(.primary)
                .accessibilityIdentifier("error.backHome")
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("screen.\(kind.rawValue)")
    }
}
