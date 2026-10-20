import { describe, expect, it, vi } from 'vitest';

import { addNoDataPatterns, hatchImage, NO_DATA_PATTERN } from './noDataPattern';

const alphaAt = ({ width, data }, x, y) => data[(y * width + x) * 4 + 3];

describe('hatchImage', () => {
  it('draws diagonal stripes that wrap across the tile edges', () => {
    const image = hatchImage([0, 0, 0, 255]);
    const { width, height } = image;
    expect(width).toBe(height);

    // Seamless when every pixel matches its up-right neighbour, wrapping at the edges
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        expect(alphaAt(image, x, y)).toBe(
          alphaAt(image, (x + 1) % width, (y + height - 1) % height)
        );
      }
    }
  });

  it('leaves the gaps between stripes transparent', () => {
    const image = hatchImage([0, 0, 0, 255]);
    expect(alphaAt(image, 0, 0)).toBe(255);
    expect(alphaAt(image, image.width / 2, 0)).toBe(0);
  });
});

describe('addNoDataPatterns', () => {
  it('adds each mode once', () => {
    const images = new Set();
    const map = {
      hasImage: (id) => images.has(id),
      addImage: vi.fn((id) => images.add(id)),
    };

    addNoDataPatterns(map);
    addNoDataPatterns(map);

    expect(map.addImage).toHaveBeenCalledTimes(Object.keys(NO_DATA_PATTERN).length);
    expect([...images]).toEqual(Object.values(NO_DATA_PATTERN));
  });
});
