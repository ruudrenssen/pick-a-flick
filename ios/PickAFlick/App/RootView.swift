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
    /// The app header: the language picker on the right, and the screen's own actions.
    func appToolbar<Actions: View>(@ViewBuilder actions: () -> Actions = { EmptyView() }) -> some View {
        toolbar {
            ToolbarItemGroup(placement: .topBarTrailing) {
                actions()
                LanguagePicker()
            }
        }
        .toolbarBackground(.hidden, for: .navigationBar)
    }
}
