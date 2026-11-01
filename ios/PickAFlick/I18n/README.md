# I18n

- `Labels.swift`: label lookup with `{name}` placeholders and the fallback chain (the language, its base, English), plus the language helpers ported from `web/src/i18n/index.ts` (`normalizeLanguage`, `defaultChain`, `languageOptions`). `BundleLabels` reads the .lproj folders Xcode builds from `Resources/Localizable.xcstrings`, so the in-app choice can differ from the phone's language.
- `LanguageStore.swift`: the current language and its labels, remembered in UserDefaults, observed by the views.
