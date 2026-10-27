# Screen artwork

The poster artwork behind each screen, one set per theme: `home`, `create`, `join`, `nomatch`, and the error screens `e401`, `e404`, `e408`, `e500`. Each comes 450 px and 900 px wide (`-450`, `-900`), in AVIF and WebP.

`web/src/styles/art.css` picks the right file per theme, size and format. They are optimised copies of the originals in the repo-root `artwork/` folder. Vote and Match use the movie's TMDB poster instead.
