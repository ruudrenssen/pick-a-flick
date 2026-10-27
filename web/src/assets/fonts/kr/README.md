# Korean font

IBM Plex Sans KR, cut into Unicode-range slices (`{slice}-{weight}.woff2`, weights 300, 400 and 500) so a page downloads only the characters it shows. `web/src/styles/fonts-kr.css` declares them, and the i18n module imports that stylesheet only when the language is Korean.
