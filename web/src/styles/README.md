# Styles

One global stylesheet over semantic HTML, loaded in this order by `index.tsx`:

- `fonts.css`: IBM Plex Sans and its per-script variants. `fonts-jp.css` and `fonts-kr.css` are loaded only for Japanese and Korean.
- `tokens.css`: the design tokens from the Figma file: the size scale (`--size-s5` … `--size-base` … `--size-l5`), nested radii, colours (including the red error and amber warning notifications), shadows and one theme per screen.
- `art.css`: each theme's poster artwork from `assets/art/`.
- `global.css`: styles the elements directly. The only class is `.primary`.

Components with their own layout add a CSS module next to the component.
