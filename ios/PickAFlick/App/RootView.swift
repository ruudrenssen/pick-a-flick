import SwiftUI

/// The navigation stack: Home, then Create or a Session.
struct RootView: View {
    @State private var app = AppModel()

    var body: some View {
        NavigationStack(path: Bindable(app).path) {
            HomeView()
                .navigationDestination(for: Route.self) { route in
                    switch route {
                    case .create: CreateView()
                    case .session(let code): SessionScreen(code: code).id(code)
                    }
                }
        }
        .environment(app)
        .environment(app.language)
        .environment(\.locale, Locale(identifier: app.language.language))
        .preferredColorScheme(.dark)
        .task { await app.loadLanguages() }
        // Share links (https://<share domain>/<CODE>) open that Session. They
        // reach the app once the Associated Domains entitlement is on.
        .onOpenURL { url in
            if let code = sessionCode(from: url, shareBase: app.config.shareBaseURL) { app.open(code) }
        }
    }
}

extension View {
    /// The app header, as on the web: the language picker and, in a Session,
    /// Leave session, centred side by side as two separate buttons.
    func appToolbar() -> some View {
        modifier(AppToolbar(actions: Optional<EmptyView>.none))
    }

    func appToolbar<Actions: View>(@ViewBuilder actions: () -> Actions) -> some View {
        modifier(AppToolbar(actions: actions()))
    }
}

private struct AppToolbar<Actions: View>: ViewModifier {
    let actions: Actions?

    func body(content: Content) -> some View {
        Group {
            if #available(iOS 26, *) {
                // Each control is its own Liquid Glass button (see LanguagePicker
                // and headerAction), so the item's shared capsule is hidden.
                content.toolbar {
                    ToolbarItem(placement: .principal) { items }
                        .sharedBackgroundVisibility(.hidden)
                }
            } else {
                content.toolbar {
                    ToolbarItem(placement: .principal) { items }
                }
            }
        }
        .toolbarBackground(.hidden, for: .navigationBar)
        // No title, so no large-title space: every card starts right under the header.
        .navigationBarTitleDisplayMode(.inline)
    }

    private var items: some View {
        HStack(spacing: Size.s2) {
            LanguagePicker()
            if let actions { actions }
        }
    }
}
