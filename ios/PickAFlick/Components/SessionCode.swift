import SwiftUI

/// The Session's code, centred and large, as shown in the Lobby and on Join.
/// Anything passed as content (the Lobby's invite link) sits below the code.
struct SessionCode<Content: View>: View {
    let code: String
    @ViewBuilder var content: Content
    @Environment(LanguageStore.self) private var language
    @Environment(\.themeColors) private var colors

    var body: some View {
        VStack(spacing: Size.s5) {
            Text(language.labels.t("session.code").lowercased())
                .font(.plex(Size.s1, weight: .medium))
                .foregroundStyle(ThemeColors.muted)
            Text(code)
                .font(.system(size: Size.l5, design: .monospaced))
                .foregroundStyle(colors.ink)
                .accessibilityLabel(code.map(String.init).joined(separator: " "))
                .accessibilityIdentifier("session.code")
            content
        }
        .padding(Radius.toggle)
        .background(colors.field, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
        .padding(.vertical, Size.l3)
        .frame(maxWidth: .infinity)
    }
}

extension SessionCode where Content == EmptyView {
    init(code: String) {
        self.init(code: code) { EmptyView() }
    }
}
