import Testing
@testable import PickAFlick

/// Label files as a dictionary per base language, standing in for the .lproj bundles.
let fakeLabelFiles: [String: [String: String]] = [
    "en": [
        "home.create": "Create a session",
        "join.notFound": "There is no session with code {code}. It may have expired.",
        "closest.approvals": "{approvals} of {members} approved",
    ],
    "nl": ["home.create": "Nieuwe sessie"],
]

func fakeLookup(_ code: String, _ key: String) -> String? {
    fakeLabelFiles[baseLanguage(code)]?[key]
}

@Suite struct LabelsTests {
    @Test func normalizesBrowserCodes() {
        #expect(normalizeLanguage("nl-nl") == "nl-NL")
        #expect(normalizeLanguage("pt_BR") == "pt-BR")
        #expect(normalizeLanguage("NL") == "nl")
        #expect(normalizeLanguage("klingon") == nil)
        #expect(normalizeLanguage(nil) == nil)
    }

    @Test func defaultChainRegionBaseEnglish() {
        #expect(defaultChain("pt-BR") == ["pt-BR", "pt", "en-US"])
        #expect(defaultChain("nl") == ["nl", "en-US"])
        #expect(defaultChain("en-US") == ["en-US", "en"])
    }

    @Test func fillsPlaceholdersByName() {
        let labels = Labels(chain: ["en-US"], lookup: fakeLookup)
        #expect(labels.t("join.notFound", ["code": "ABCD"]) == "There is no session with code ABCD. It may have expired.")
        #expect(labels.t("closest.approvals", ["members": "4", "approvals": "3"]) == "3 of 4 approved")
    }

    @Test func leavesUnknownPlaceholder() {
        let labels = Labels(chain: ["en-US"], lookup: fakeLookup)
        #expect(labels.t("join.notFound") == "There is no session with code {code}. It may have expired.")
    }

    @Test func fallsBackAlongChainToEnglish() {
        #expect(Labels(chain: ["fy", "nl", "en-US"], lookup: fakeLookup).t("home.create") == "Nieuwe sessie")
        #expect(Labels(chain: defaultChain("sv-SE"), lookup: fakeLookup).t("home.create") == "Create a session")
        #expect(Labels(chain: ["nl"], lookup: fakeLookup).t("join.notFound", ["code": "X"]).hasPrefix("There is no session"))
    }

    @Test func unknownKeyShowsKey() {
        #expect(Labels(chain: ["en"], lookup: fakeLookup).t("nope.missing") == "nope.missing")
    }

    @Test func optionsOnePerBaseLanguage() {
        struct Option: LanguageLike { let code: String }
        let listed = ["en", "nl", "nl-NL", "sv", "sv-SE"].map(Option.init)
        let hasLabels = { (code: String) in ["en", "nl"].contains(baseLanguage(code)) }
        #expect(languageOptions(listed, current: "en-US", hasLabels: hasLabels).map(\.code) == ["en", "nl"])
        #expect(languageOptions(listed, current: "nl-NL", hasLabels: hasLabels).map(\.code) == ["en", "nl-NL"])
    }
}
