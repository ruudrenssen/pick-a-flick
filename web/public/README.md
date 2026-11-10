# Public files

Files Vite copies to the root of the build as they are, without a hash in the name: the favicon and the app icons. Browsers ask for `/favicon.ico` by that name, and the install manifest needs fixed URLs, so these can't live in `src/assets/`.

| File | Used for |
| --- | --- |
| `favicon.svg` | Browser tab icon in browsers that take SVG |
| `favicon.ico`, `favicon-32x32.png`, `favicon-16x16.png` | Browser tab icon elsewhere |
| `apple-touch-icon.png` (180 × 180) | iPhone and iPad home screen |
| `android-chrome-192x192.png`, `android-chrome-512x512.png` | Install manifest icons (Android, desktop Chrome) |

`index.html` links the favicons and the touch icon; `vite.config.ts` lists the manifest icons and has the service worker precache all of them. The artwork is Rudy's own.
