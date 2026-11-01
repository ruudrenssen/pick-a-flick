import Foundation
import Testing
@testable import PickAFlick

@MainActor @Suite struct LanguageStoreTests {
    private func defaults() -> UserDefaults {
        let name = "LanguageStoreTests-\(UUID().uuidString)"
        return UserDefaults(suiteName: name)!
    }

    private func store(_ defaults: UserDefaults, preferred: [String]) -> LanguageStore {
        LanguageStore(
            defaults: defaults,
            preferred: preferred,
            hasLabels: { ["en", "nl"].contains(baseLanguage($0)) },
            lookup: fakeLookup)
    }

    @Test func startsFromPreferredLanguages() {
        #expect(store(defaults(), preferred: ["sv-SE", "nl-BE", "en-US"]).language == "nl-BE")
        #expect(store(defaults(), preferred: ["sv-SE"]).language == "en-US")
    }

    @Test func remembersChoice() {
        let saved = defaults()
        let first = store(saved, preferred: ["en-US"])
        first.choose("nl")
        #expect(saved.string(forKey: "pick-a-flick:language") == "nl")
        #expect(store(saved, preferred: ["en-US"]).language == "nl")
        #expect(first.labels.t("home.create") == "Nieuwe sessie")
    }

    @Test func followsAPIChains() {
        let languages = store(defaults(), preferred: ["en-US"])
        languages.choose("fy")
        #expect(languages.labels.t("home.create") == "Create a session")
        languages.setFallbackChains(["fy": ["nl", "en-US"]])
        #expect(languages.labels.t("home.create") == "Nieuwe sessie")
    }
}
