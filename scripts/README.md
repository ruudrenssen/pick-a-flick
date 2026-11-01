# Scripts

Repo-wide scripts that don't belong to one app. They need only Node 22.

- `locales-to-xcstrings.mjs`: turns the labels in [/locales](../locales/) into the iOS app's String Catalog, `ios/PickAFlick/Resources/Localizable.xcstrings`. Run `node scripts/locales-to-xcstrings.mjs` after changing a label; the Web workflow fails when the catalog is stale.
- `locales-to-xcstrings.test.mjs`: its tests, run with `node --test scripts/*.test.mjs`.
