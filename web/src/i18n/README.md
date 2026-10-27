# UI labels

- `index.ts`: the label lookup `t()`, the current language, and the list the language picker offers. English is always loaded; other languages load on demand, and a missing label falls back along the chain from `GET /catalog/languages`, ending in English. For Japanese and Korean it also loads their font.
- [locales/](locales/): the labels, one JSON file per language.

Movie titles and descriptions aren't here: the API sends them in each Member's language.
