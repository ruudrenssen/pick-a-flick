// Title lettering per screen, from Rudy's artwork. Sizes are the images' own.
import type { TitleArt } from '../../components/Title';
import createAvif from './create.avif';
import createWebp from './create.webp';
import e401Avif from './e401.avif';
import e401Webp from './e401.webp';
import e404Avif from './e404.avif';
import e404Webp from './e404.webp';
import homeAvif from './home.avif';
import homeWebp from './home.webp';
import joinAvif from './join.avif';
import joinWebp from './join.webp';
import nomatchAvif from './nomatch.avif';
import nomatchWebp from './nomatch.webp';

export const TITLES = {
  // The app's name reads the same in every language.
  home: { avif: homeAvif, webp: homeWebp, width: 864, height: 586, anyLanguage: true },
  create: { avif: createAvif, webp: createWebp, width: 864, height: 285 },
  join: { avif: joinAvif, webp: joinWebp, width: 864, height: 660 },
  nomatch: { avif: nomatchAvif, webp: nomatchWebp, width: 760, height: 846 },
  e401: { avif: e401Avif, webp: e401Webp, width: 864, height: 314 },
  e404: { avif: e404Avif, webp: e404Webp, width: 864, height: 323 },
} satisfies Record<string, TitleArt>;
