# Locales

The UI labels of every app, one JSON file per language, named by its code (`nl.json`, or `pt-BR.json` for a regional variant). `en.json` is the source of truth and holds every key; other files hold any subset, and a missing label falls back along the chain from `GET /catalog/languages`, ending in English. Placeholders are written `{name}` and filled in by name.

Two apps read these files:

- **web**: `web/src/i18n/index.ts` imports them directly. A new file here shows up in the web language picker automatically.
- **iOS**: `scripts/locales-to-xcstrings.mjs` turns them into `ios/PickAFlick/Resources/Localizable.xcstrings`. Run it after any change here and commit the result; CI fails when the catalog is stale.

To add a language, add its file here, then run the script.

`web/test/i18n.test.ts` checks that every file has every English key with the same `{placeholders}`. The translations were written by Claude and haven't been checked by native speakers.
