import Testing
@testable import PickAFlick

@Suite struct FlagEmojiTests {
    @Test func turnsRegionIntoFlag() {
        #expect(flagEmoji("NL") == "🇳🇱")
        #expect(flagEmoji("US") == "🇺🇸")
    }

    @Test func emptyUnlessTwoCapitalLetters() {
        #expect(flagEmoji("nl") == "")
        #expect(flagEmoji("NLD") == "")
        #expect(flagEmoji("N1") == "")
    }
}
