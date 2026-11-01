import Testing
@testable import PickAFlick

@Suite struct TokensTests {
    @Test func sizeScaleMatchesWeb() {
        #expect(Size.step(0) == 16)
        #expect(abs(Size.step(1) - 21.256) < 0.001)
        #expect(abs(Size.step(-1) - 12.044) < 0.001)
        #expect(Size.base == 16)
        #expect(Size.l1 == Size.step(1))
        #expect(Size.s5 == Size.step(-5))
    }

    @Test func nestedRadiusAddsPadding() {
        #expect(Radius.nested(child: 8, padding: 12) == 20)
        // Sizes come from exp(), so compare with a tolerance: compilers may round the last bit differently.
        #expect(abs(Radius.card - (Radius.control + Size.s5)) < 0.0001)
        #expect(abs(Radius.screen - (Radius.card + Size.s1)) < 0.0001)
    }

    @Test func themesMatchTokensCSS() {
        #expect(ScreenTheme.home.accent == RGB(hex: 0xD2627A))
        #expect(ScreenTheme.join.accent == RGB(hex: 0x75F8E8))
        #expect(ScreenTheme.vote.screen == RGB(hex: 0x333333))
        // Themes without their own page colours use the home ones, as in CSS.
        #expect(ScreenTheme.e404.screen == ScreenTheme.home.screen)
    }

    @Test func fontNameFollowsLanguageAndWeight() {
        #expect(PlexFont.name(weight: .regular, language: "en-US") == "IBMPlexSans")
        #expect(PlexFont.name(weight: .medium, language: "nl") == "IBMPlexSans-Medm")
        #expect(PlexFont.name(weight: .thin, language: "ja") == "IBMPlexSansJP-Thin")
        #expect(PlexFont.name(weight: .medium, language: "ko-KR") == "IBMPlexSansKR-Medm")
        #expect(PlexFont.name(weight: .regular, language: "en", italic: true) == "IBMPlexSans-Italic")
        #expect(PlexFont.name(weight: .light, language: "nl") == "IBMPlexSans-Light")
        #expect(PlexFont.name(weight: .bold, language: "en") == "IBMPlexSans-Bold")
        #expect(PlexFont.name(weight: .bold, language: "ja") == "IBMPlexSansJP-Medm")
    }
}
