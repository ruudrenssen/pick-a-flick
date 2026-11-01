import Foundation
import Observation

/// The app's language: the user's choice, remembered on this device, or the
/// first of the phone's languages that has labels, or English. Views read
/// `labels`; a change re-renders them.
@MainActor @Observable
final class LanguageStore {
    static let storageKey = "pick-a-flick:language"

    private(set) var language: String
    private(set) var labels: Labels

    @ObservationIgnored private let defaults: UserDefaults
    @ObservationIgnored private let lookup: (String, String) -> String?
    @ObservationIgnored let hasLabels: (String) -> Bool
    @ObservationIgnored private var chains: [String: [String]] = [:]

    init(
        defaults: UserDefaults = .standard,
        preferred: [String] = Locale.preferredLanguages,
        hasLabels: @escaping (String) -> Bool = BundleLabels.hasLabels,
        lookup: @escaping (String, String) -> String? = BundleLabels.lookup
    ) {
        self.defaults = defaults
        self.lookup = lookup
        self.hasLabels = hasLabels
        let saved = normalizeLanguage(defaults.string(forKey: Self.storageKey))
        let phone = preferred.lazy.compactMap(normalizeLanguage).first(where: hasLabels)
        let language = saved ?? phone ?? defaultLanguage
        self.language = language
        self.labels = Labels(chain: defaultChain(language), lookup: lookup)
    }

    func choose(_ code: String) {
        language = code
        defaults.set(code, forKey: Self.storageKey)
        relabel()
    }

    /// The chains from GET /catalog/languages, by language code (without the code itself).
    func setFallbackChains(_ chains: [String: [String]]) {
        self.chains = chains
        relabel()
    }

    private func relabel() {
        let chain = chains[language].map { [language] + $0 } ?? defaultChain(language)
        labels = Labels(chain: chain, lookup: lookup)
    }
}
