# Title lettering

Each screen's heading as artwork, in AVIF and WebP, since the display lettering isn't a web font.

- `index.ts`: `TITLES`, each title's files and size, used by the `Title` component. Most lettering is drawn in English only. `join` is also drawn per language (`join-<language>.avif/.webp`, keyed by base language code in `localized`); a language without its own drawing shows the translated text instead. The app logo (`home`, marked `anyLanguage`) shows in every language. The heading's accessible name is always the translated text.
