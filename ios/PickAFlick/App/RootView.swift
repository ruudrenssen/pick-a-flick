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
    /// The app header: the language picker, with the screen's own action
    /// (such as Leave session) as a separate button after it, as on the web.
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
                // Items next to each other share one glass capsule; a fixed
                // spacer between them gives each its own button.
                content.toolbar {
                    ToolbarItem(placement: .topBarTrailing) { LanguagePicker() }
                    if let actions {
                        ToolbarSpacer(.fixed, placement: .topBarTrailing)
                        ToolbarItem(placement: .topBarTrailing) { actions }
                    }
                }
            } else {
                content.toolbar {
                    ToolbarItem(placement: .topBarTrailing) { LanguagePicker() }
                    if let actions {
                        ToolbarItem(placement: .topBarTrailing) { actions }
                    }
                }
            }
        }
        .toolbarBackground(.hidden, for: .navigationBar)
    }
}
