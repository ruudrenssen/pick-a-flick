# Locales

One JSON file of UI labels per language, named by its code (`nl.json`, or `pt-BR.json` for a regional variant). `en.json` is the source of truth and holds every key.

`web/test/i18n.test.ts` checks that every file has every English key with the same `{placeholders}`. A new file here shows up in the language picker automatically. The translations were written by Claude and haven't been checked by native speakers.
