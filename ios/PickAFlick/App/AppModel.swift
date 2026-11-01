import Foundation
import Observation

/// Where the navigation stack can go.
enum Route: Hashable {
    case create
    case session(String)
}

/// What every screen shares: configuration, member tokens, the language and
/// the navigation path.
@MainActor @Observable
final class AppModel {
    let config: AppConfig
    let tokens: TokenStore
    let language: LanguageStore
    var path: [Route] = []
    private(set) var languages: [Language] = []

    init(config: AppConfig = .current, tokens: TokenStore = KeychainTokenStore(), language: LanguageStore = LanguageStore()) {
        self.config = config
        self.tokens = tokens
        self.language = language
    }

    /// The API, sending the member token for `code` when this device has one.
    func api(for code: String? = nil) -> SessionAPI {
        let tokens = tokens
        return APIClient(baseURL: config.apiBaseURL, token: { code.flatMap { tokens.token(for: $0) } })
    }

    /// Loads the languages for the picker, and the fallback chains labels follow.
    func loadLanguages() async {
        guard let list = try? await api().languages() else { return }
        languages = list
        language.setFallbackChains(Dictionary(list.map { ($0.code, $0.fallbacks) }, uniquingKeysWith: { first, _ in first }))
    }

    func open(_ code: String) {
        path = [.session(code.uppercased())]
    }

    func goHome() {
        path = []
    }
}
