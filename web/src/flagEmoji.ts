/** Offset from 'A' (U+0041) to REGIONAL INDICATOR SYMBOL LETTER A (U+1F1E6). */
const REGIONAL_INDICATOR_OFFSET = 0x1f1e6 - 0x41;

/**
 * Converts a two-letter ISO 3166-1 country code into its flag emoji (e.g. "NL" -> 🇳🇱)
 * by shifting each letter to the matching regional indicator symbol.
 * Returns '' for anything that is not exactly two letters A–Z, so a bad code never
 * turns into stray symbols. Note: Windows has no flag glyphs and shows the two letters.
 */
export function flagEmoji(countryCode: string | null | undefined): string {
  if (!countryCode || !/^[a-z]{2}$/i.test(countryCode)) return '';
  return String.fromCodePoint(...[...countryCode.toUpperCase()].map((char) => REGIONAL_INDICATOR_OFFSET + char.charCodeAt(0)));
}
