# Title lettering

Each screen's heading as artwork, in AVIF and WebP, since the display lettering isn't a web font.

- `index.ts`: `TITLES`, each title's files and size, used by the `Title` component. Most lettering is drawn in English, so other languages show the translated text instead. The app logo (`home`, marked `anyLanguage`) shows in every language. The heading's accessible name is always the translated text.
