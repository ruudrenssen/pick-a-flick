import SwiftUI

/// The colours a screen draws with: its theme's, or on Vote and Match the
/// movie logo's (see LogoColours). Views read them from the environment.
struct ThemeColors: Equatable {
    var page: Color
    var screen: Color
    var accent: Color
    var ink: Color
    var inkLabel: Color

    init(_ theme: ScreenTheme) {
        page = theme.page.color
        screen = theme.screen.color
        accent = theme.accent.color
        ink = theme.ink.color
        inkLabel = theme.inkLabel.color
    }

    /// `theme` recoloured from a movie logo, as the web sets --screen,
    /// --accent, --ink-label and --ink on Vote and Match.
    init(_ theme: ScreenTheme, logo: LogoTheme) {
        self.init(theme)
        screen = logo.shade.color
        accent = logo.accent.color
        inkLabel = logo.inkLabel.color
        ink = logo.ink.color
    }

    static let onAccent = Palette.onAccent.color
    static let secondary = Palette.secondary.color
    static let muted = Palette.muted.color
    /// Fields: the page colour at 65 %.
    var field: Color { page.opacity(0.65) }
}

extension EnvironmentValues {
    @Entry var themeColors = ThemeColors(.home)
}
