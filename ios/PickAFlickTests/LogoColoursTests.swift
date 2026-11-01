import Testing
@testable import PickAFlick

/// The cases from web/test/logoColours.test.ts, with the same pixel runs.
@Suite struct LogoColoursTests {
    /// A logo made of [colour, pixel count] runs, plus transparent pixels.
    private func logo(_ runs: ([UInt8], Int)...) -> [UInt8] {
        runs.flatMap { rgba, count in Array([[UInt8]](repeating: rgba, count: count).joined()) }
    }

    @Test func picksTheMostSaturatedCommonColour() throws {
        let colours = try #require(pickColours(logo(([240, 240, 240, 255], 70), ([230, 60, 40, 255], 30), ([0, 0, 0, 0], 100))))
        #expect(colours.accent.red > colours.accent.green)
        #expect(colours.accent.red > colours.accent.blue)
    }

    @Test func ignoresSpecksTooSmallToCount() throws {
        let colours = try #require(pickColours(logo(([200, 200, 200, 255], 99), ([0, 255, 0, 255], 1))))
        #expect(colours.accent == RGB(hex: 0xC8C8C8))
    }

    @Test func lightensADarkLogoUntilReadable() throws {
        let colours = try #require(pickColours(logo(([20, 30, 120, 255], 50))))
        #expect(contrast(colours.accent, RGB(hex: 0x18181C)) >= 4.5)
        #expect(contrast(colours.ink, RGB(red: 23, green: 23, blue: 24)) >= 4.5)
    }

    @Test func givesUpOnAFullyTransparentLogo() {
        #expect(pickColours(logo(([0, 0, 0, 0], 10))) == nil)
    }
}
