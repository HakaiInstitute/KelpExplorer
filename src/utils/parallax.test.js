import { describe, expect, it } from 'vitest';

import { getParallaxValues } from './parallax';

describe('getParallaxValues', () => {
  it('returns zero transforms at scrollTop 0', () => {
    const { imageTranslateY, textTranslateY } = getParallaxValues(0);
    expect(imageTranslateY).toBe(0);
    expect(Object.is(textTranslateY, -0)).toBe(false);
    expect(textTranslateY).toBe(0);
  });

  it('returns positive imageTranslateY and negative textTranslateY when scrolled', () => {
    const { imageTranslateY, textTranslateY } = getParallaxValues(100);
    expect(imageTranslateY).toBe(40);
    expect(textTranslateY).toBe(-20);
  });

  it('image moves faster than text (stronger parallax)', () => {
    const { imageTranslateY, textTranslateY } = getParallaxValues(200);
    expect(Math.abs(imageTranslateY)).toBeGreaterThan(Math.abs(textTranslateY));
  });

  it('normalizes -0 to 0 for textTranslateY', () => {
    // scrollTop 0 would produce -(0 * 0.2) = -0 without the guard
    const { textTranslateY } = getParallaxValues(0);
    expect(Object.is(textTranslateY, -0)).toBe(false);
    expect(textTranslateY).toBe(0);
  });

  it('does not return imageOpacity', () => {
    const result = getParallaxValues(100);
    expect(result).not.toHaveProperty('imageOpacity');
  });
});
