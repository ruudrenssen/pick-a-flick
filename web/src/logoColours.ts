// Vote and Match take their theme from the movie's logo: the logo's most
// saturated common colour becomes the accent, nudged lighter until the screen
// stays readable. Any failure leaves the screen's default theme in place.

export type ThemeColours = { shade: string, accent: string; inkLabel: string; ink: string };

type Rgb = [number, number, number];

// Text on the primary button (--on-accent) and the field background (--field).
const ON_ACCENT: Rgb = [0x18, 0x18, 0x1c];
const FIELD: Rgb = [23, 23, 24];
const MIN_CONTRAST = 4.5;
// A colour must cover this share of the logo to count as "common".
const MIN_SHARE = 0.05;
const SAMPLE_SIZE = 64;

/** Picks theme colours from a logo's RGBA pixels, or null when it has no usable colour. */
export function pickColours(pixels: Uint8ClampedArray): ThemeColours | null {
  // Group opaque pixels into coarse 3-bit-per-channel buckets, so the shades
  // that anti-aliasing adds around a colour count towards it.
  const buckets = new Map<number, { count: number; sum: Rgb }>();
  let opaque = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    opaque++;
    const key = ((pixels[i] >> 5) << 6) | ((pixels[i + 1] >> 5) << 3) | (pixels[i + 2] >> 5);
    const bucket = buckets.get(key) ?? { count: 0, sum: [0, 0, 0] };
    bucket.count++;
    bucket.sum[0] += pixels[i];
    bucket.sum[1] += pixels[i + 1];
    bucket.sum[2] += pixels[i + 2];
    buckets.set(key, bucket);
  }
  if (opaque === 0) return null;

  const common = [...buckets.values()]
    .filter((b) => b.count >= opaque * MIN_SHARE)
    .map((b) => b.sum.map((v) => v / b.count) as Rgb);
  if (common.length === 0) return null;
  const best = common.reduce((a, b) => (saturation(b) > saturation(a) ? b : a));

  const accent = lightenUntil(best, (c) => contrast(c, ON_ACCENT) >= MIN_CONTRAST && contrast(c, FIELD) >= MIN_CONTRAST);
  // Values and secondary buttons read as a paler tint of the accent, like the drawn themes.
  const ink = mix(accent, [255, 255, 255], 0.5);
  const shade = mix(accent, [0, 0, 0], 0.95);
  return { shade: hex(shade), accent: hex(accent), inkLabel: hex(accent), ink: hex(ink) };
}

/** Loads a logo and picks its colours; null when it can't be loaded or read. */
export async function logoColours(url: string): Promise<ThemeColours | null> {
  try {
    const image = new Image();
    // Reading pixels needs the image server to allow cross-origin reads.
    image.crossOrigin = 'anonymous';
    image.src = url;
    await image.decode();
    const scale = SAMPLE_SIZE / Math.max(image.naturalWidth, image.naturalHeight, 1);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return pickColours(context.getImageData(0, 0, canvas.width, canvas.height).data);
  } catch {
    return null;
  }
}

function saturation([r, g, b]: Rgb): number {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const lightness = (max + min) / 2;
  return max === min ? 0 : (max - min) / (1 - Math.abs(2 * lightness - 1));
}

function lightenUntil(colour: Rgb, ok: (c: Rgb) => boolean): Rgb {
  for (let amount = 0; amount < 1; amount += 0.05) {
    const candidate = mix(colour, [255, 255, 255], amount);
    if (ok(candidate)) return candidate;
  }
  return [255, 255, 255];
}

function mix(a: Rgb, b: Rgb, amount: number): Rgb {
  return a.map((v, i) => v + (b[i] - v) * amount) as Rgb;
}

function luminance(colour: Rgb): number {
  const [r, g, b] = colour.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: Rgb, b: Rgb): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

function hex(colour: Rgb): string {
  return `#${colour.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
}
