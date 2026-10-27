# Fonts

IBM Plex Sans, the app's only web font, as WOFF2 files split per script so a browser downloads only what a page uses.

- `latin`, `latin-ext`, `cyrillic`, `cyrillic-ext`, `greek`, `vietnamese` (each with an `-italic`) and `mono`: loaded by `web/src/styles/fonts.css`.
- `arabic`, `hebrew`, `thai`, `devanagari` in weights 300, 400 and 500: Plex Sans Arabic, Hebrew, Thai and Devanagari, also in `fonts.css`.
- [jp/](jp/) and [kr/](kr/): Plex Sans JP and KR, loaded only when the app is in Japanese or Korean.

Chinese uses the system font.
