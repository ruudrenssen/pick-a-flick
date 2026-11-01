# Web source

The SolidJS app. `index.tsx` loads the stylesheets and renders `App.tsx`, which sets up the routes (Home, Create, a Session by its code, and Not Found) inside `components/Layout`, the header with the language picker.

- `config.ts`: the product name and the API's base URL, from `VITE_APP_NAME` and `VITE_API_BASE_URL`, so a rename or a new domain is a config change.
- `theme.ts`: `useTheme`, which gives each screen its own poster theme by setting `data-theme` on `<body>`.
- `logoColours.ts`: picks Vote and Match colours from the movie's logo on a canvas, keeping the text readable.
- `flagEmoji.ts`: turns a two-letter country code into its flag emoji, for the Watching in picker.
- `headerSlot.ts`: the spot in the header, next to the language picker, where a screen puts its own actions (Leave session).

| Folder | What it holds |
| --- | --- |
| [api/](api/) | The typed API client |
| [assets/](assets/) | Artwork, title lettering and fonts |
| [components/](components/) | The pieces screens are built from |
| [i18n/](i18n/) | UI labels per language |
| [pages/](pages/) | One component per route |
| [session/](session/) | Member tokens saved on the device |
| [styles/](styles/) | Global CSS and design tokens |
