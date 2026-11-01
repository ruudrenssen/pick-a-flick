import SwiftUI

/// The Session's code, centred and large, so others can read it off the screen.
struct SessionCode: View {
    let code: String
    @Environment(\.themeColors) private var colors

    var body: some View {
        Text(code)
            .font(.plex(Size.l5, weight: .medium))
            .tracking(Size.s2)
            .foregroundStyle(colors.accent)
            .frame(maxWidth: .infinity)
            .accessibilityLabel(code.map(String.init).joined(separator: " "))
            .accessibilityIdentifier("session.code")
    }
}
