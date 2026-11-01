import SwiftUI

/// The language menu in the toolbar: one option per language with labels.
struct LanguagePicker: View {
    @Environment(AppModel.self) private var app
    @Environment(LanguageStore.self) private var language

    var body: some View {
        let options = languageOptions(app.languages, current: language.language, hasLabels: language.hasLabels)
        Menu {
            Picker(language.labels.t("language.label"), selection: Binding(get: { language.language }, set: { language.choose($0) })) {
                ForEach(options, id: \.code) { option in
                    Text(option.nativeName).tag(option.code)
                }
            }
        } label: {
            Label(Locale(identifier: language.language).localizedString(forLanguageCode: baseLanguage(language.language)) ?? language.language,
                  systemImage: "globe")
                .font(.plex(Size.s1))
                .foregroundStyle(ThemeColors.muted)
        }
        .disabled(options.isEmpty)
        .accessibilityIdentifier("language.picker")
    }
}
