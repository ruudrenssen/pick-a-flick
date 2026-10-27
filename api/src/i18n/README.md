# Languages

- `language.ts`: the default language (`en-US`, which every Movie Pool is loaded in), the pattern for a language code (`nl` or `pt-BR`), and `fallbackChain`, which turns `pt-BR` into `pt-BR` → `pt` → `en-US`.

The movie localizer (`tmdb/localizer.ts`) uses the chain per field, and `GET /catalog/languages` sends it to clients so the web app's labels fall back the same way.
