import { describe, expect, it, vi } from 'vitest';
import { contrast, logoColours, pickColours } from '../src/logoColours';

/** A logo made of [colour, pixel count] runs, plus transparent pixels. */
function logo(...runs: Array<[[number, number, number, number], number]>) {
  return new Uint8ClampedArray(runs.flatMap(([rgba, count]) => Array.from({ length: count }, () => rgba).flat()));
}

const hexToRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

describe('pickColours', () => {
  it('picks the most saturated common colour over the most common one', () => {
    const colours = pickColours(logo([[240, 240, 240, 255], 70], [[230, 60, 40, 255], 30], [[0, 0, 0, 0], 100]))!;
    const [r, g, b] = hexToRgb(colours.accent);
    expect(r).toBeGreaterThan(g);
    expect(r).toBeGreaterThan(b);
  });

  it('ignores specks too small to count', () => {
    const colours = pickColours(logo([[200, 200, 200, 255], 99], [[0, 255, 0, 255], 1]))!;
    expect(colours.accent).toBe('#c8c8c8');
  });

  it('lightens a dark logo until buttons and labels stay readable', () => {
    const colours = pickColours(logo([[20, 30, 120, 255], 50]))!;
    expect(contrast(hexToRgb(colours.accent), [0x18, 0x18, 0x1c])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(hexToRgb(colours.ink), [23, 23, 24])).toBeGreaterThanOrEqual(4.5);
  });

  it('gives up on a fully transparent logo', () => {
    expect(pickColours(logo([[0, 0, 0, 0], 10]))).toBeNull();
  });
});

describe('logoColours', () => {
  // A canvas that hands back a solid red logo, and records what was drawn.
  function stubCanvas() {
    const drawn: unknown[] = [];
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: (image: unknown) => drawn.push(image),
      getImageData: (_x: number, _y: number, w: number, h: number) => ({
        data: new Uint8ClampedArray(Array.from({ length: w * h }, () => [220, 30, 30, 255]).flat()),
      }),
    } as unknown as CanvasRenderingContext2D);
    return drawn;
  }

  // Every logo load fails, the way a CORS load of a copy cached without CORS does.
  function failImageLoads() {
    vi.stubGlobal('Image', class {
      crossOrigin = '';
      src = '';
      decode = () => Promise.reject(new DOMException('The source image cannot be decoded.', 'EncodingError'));
    });
  }

  it("refetches with CORS when the browser's copy of the logo can't be read", async () => {
    const drawn = stubCanvas();
    // The <img> request cached the logo without CORS, so this load fails.
    failImageLoads();
    const bitmap = { width: 500, height: 200 };
    const fetchMock = vi.fn(async () => new Response('png'));
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('createImageBitmap', async () => bitmap);

    const colours = await logoColours('https://image.tmdb.org/l1.png');

    expect(fetchMock).toHaveBeenCalledWith('https://image.tmdb.org/l1.png', { mode: 'cors', cache: 'reload' });
    expect(drawn).toEqual([bitmap]);
    const [r, g] = hexToRgb(colours!.accent);
    expect(r).toBeGreaterThan(g);
    vi.restoreAllMocks();
  });

  it('falls back to the default theme when the logo is unreadable either way', async () => {
    stubCanvas();
    failImageLoads();
    vi.stubGlobal('fetch', async () => { throw new TypeError('CORS'); });

    expect(await logoColours('https://image.tmdb.org/l1.png')).toBeNull();
    vi.restoreAllMocks();
  });
});
