import { readFileSync } from 'node:fs';

/** The app's version, from package.json (one level up from both src/ and dist/). */
export const VERSION: string = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
