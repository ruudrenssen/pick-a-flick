# Assets

Files Vite bundles with the app. All artwork is Rudy's own.

| Folder | What it holds |
| --- | --- |
| [art/](art/) | Poster artwork per screen |
| [titles/](titles/) | Title lettering per screen |
| [fonts/](fonts/) | IBM Plex Sans, self-hosted |

The service worker caches these as a device uses them instead of precaching every size and format (see `web/vite.config.ts`).
