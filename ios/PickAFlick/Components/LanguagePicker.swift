import SwiftUI

/// The language menu in the header: one option per language with labels.
/// It reads as the web's select, the language's name and a chevron; on iOS 26
/// and later it is a Liquid Glass button.
struct LanguagePicker: View {
    @Environment(AppModel.self) private var app
    @Environment(LanguageStore.self) private var language

    var body: some View {
        let options = languageOptions(app.languages, current: language.language, hasLabels: language.hasLabels)
        let current = options.first { $0.code == language.language }?.nativeName
            ?? Locale(identifier: language.language).localizedString(forLanguageCode: baseLanguage(language.language))
            ?? language.language
        Menu {
            Picker(language.labels.t("language.label"), selection: Binding(get: { language.language }, set: { language.choose($0) })) {
                ForEach(options, id: \.code) { option in
                    Text(option.nativeName).tag(option.code)
                }
            }
        } label: {
            HStack(spacing: Size.s4) {
                Text(current)
                Image(systemName: "chevron.down")
                    .font(.system(size: Size.s2, weight: .bold))
            }
            .font(.plex(Size.s1))
            .foregroundStyle(ThemeColors.muted)
        }
        .modifier(GlassMenu())
        .disabled(options.isEmpty)
        .accessibilityLabel(language.labels.t("language.label"))
        .accessibilityValue(current)
        .accessibilityIdentifier("language.picker")
    }
}

private struct GlassMenu: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOS 26, *) {
            content.menuStyle(.button).buttonStyle(.glass)
        } else {
            content
        }
    }
}
