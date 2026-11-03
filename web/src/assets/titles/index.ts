// Title lettering per screen, from Rudy's artwork. Sizes are the images' own.
import type { TitleArt, TitleImage } from '../../components/Title';
import createAvif from './create.avif';
import createWebp from './create.webp';
import e401Avif from './e401.avif';
import e401Webp from './e401.webp';
import e404Avif from './e404.avif';
import e404Webp from './e404.webp';
import homeAvif from './home.avif';
import homeWebp from './home.webp';
import homeDeAvif from './home-de.avif';
import homeDeWebp from './home-de.webp';
import homeElAvif from './home-el.avif';
import homeElWebp from './home-el.webp';
import homeEsAvif from './home-es.avif';
import homeEsWebp from './home-es.webp';
import homeFrAvif from './home-fr.avif';
import homeFrWebp from './home-fr.webp';
import homeItAvif from './home-it.avif';
import homeItWebp from './home-it.webp';
import homeKoAvif from './home-ko.avif';
import homeKoWebp from './home-ko.webp';
import homeNlAvif from './home-nl.avif';
import homeNlWebp from './home-nl.webp';
import homeRuAvif from './home-ru.avif';
import homeRuWebp from './home-ru.webp';
import homeJaAvif from './home-ja.avif';
import homeJaWebp from './home-ja.webp';
import joinAvif from './join.avif';
import joinWebp from './join.webp';
import joinDeAvif from './join-de.avif';
import joinDeWebp from './join-de.webp';
import joinElAvif from './join-el.avif';
import joinElWebp from './join-el.webp';
import joinEsAvif from './join-es.avif';
import joinEsWebp from './join-es.webp';
import joinFrAvif from './join-fr.avif';
import joinFrWebp from './join-fr.webp';
import joinItAvif from './join-it.avif';
import joinItWebp from './join-it.webp';
import joinKoAvif from './join-ko.avif';
import joinKoWebp from './join-ko.webp';
import joinNlAvif from './join-nl.avif';
import joinNlWebp from './join-nl.webp';
import joinRuAvif from './join-ru.avif';
import joinRuWebp from './join-ru.webp';
import nomatchAvif from './nomatch.avif';
import nomatchWebp from './nomatch.webp';

// Every localized Join drawing has the same size.
const localized = (avif: string, webp: string): TitleImage => ({ avif, webp, width: 792, height: 624 });

export const TITLES = {
  // The app's name reads the same in every language.
  home: { avif: homeAvif, webp: homeWebp, width: 722, height: 477, localized: {
    de: localized(homeDeAvif, homeDeWebp),
    el: localized(homeElAvif, homeElWebp),
    es: localized(homeEsAvif, homeEsWebp),
    fr: localized(homeFrAvif, homeFrWebp),
    it: localized(homeItAvif, homeItWebp),
    ko: localized(homeKoAvif, homeKoWebp),
    nl: localized(homeNlAvif, homeNlWebp),
    ru: localized(homeRuAvif, homeRuWebp),
    ja: localized(homeJaAvif, homeJaWebp),
    } },
  create: { avif: createAvif, webp: createWebp, width: 864, height: 285 },
  join: {
    avif: joinAvif,
    webp: joinWebp,
    width: 900,
    height: 642,
    // No Japanese drawing yet, so Japanese shows the translated text.
    localized: {
    de: localized(joinDeAvif, joinDeWebp),
    el: localized(joinElAvif, joinElWebp),
    es: localized(joinEsAvif, joinEsWebp),
    fr: localized(joinFrAvif, joinFrWebp),
    it: localized(joinItAvif, joinItWebp),
    ko: localized(joinKoAvif, joinKoWebp),
    nl: localized(joinNlAvif, joinNlWebp),
    ru: localized(joinRuAvif, joinRuWebp),
    },
  },
  nomatch: { avif: nomatchAvif, webp: nomatchWebp, width: 760, height: 846 },
  e401: { avif: e401Avif, webp: e401Webp, width: 864, height: 314 },
  e404: { avif: e404Avif, webp: e404Webp, width: 864, height: 323 },
} satisfies Record<string, TitleArt>;
