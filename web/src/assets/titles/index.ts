// Title lettering per screen, from Rudy's artwork. Sizes are the images' own.
import type { TitleArt } from '../../components/Title';
import joinAvif from './join.avif';
import joinWebp from './join.webp';

export const TITLES = {
  join: { avif: joinAvif, webp: joinWebp, width: 474, height: 362 },
} satisfies Record<string, TitleArt>;
