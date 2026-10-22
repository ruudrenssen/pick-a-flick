import { describe, expect, it } from 'vitest';
import { contrast, pickColours } from '../src/logoColours';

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
