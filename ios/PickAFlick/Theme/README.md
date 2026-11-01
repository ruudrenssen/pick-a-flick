# Theme

The design tokens from `web/src/styles/tokens.css`, in Swift, with the same names:

- `Tokens.swift`: the size scale (`Size.s5` … `Size.base` … `Size.l5`), nested radii (`Radius`) and durations (`Motion`).
- `ScreenTheme.swift`: one colour theme per screen, plus the shared `Palette`.
- `PlexFont.swift`: IBM Plex Sans, choosing the Japanese or Korean cut by language.
- `ThemeColors.swift`: the colours a screen draws with, passed down the view tree in the environment.
- `LogoColours.swift`: a port of `web/src/logoColours.ts`: picks the accent from the movie logo, lightened until readable. Keep the two alike.
