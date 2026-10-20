import { describe, expect, it } from 'vitest';

import { FILL_OPACITY_BY_ZOOM, fillOpacity } from './fillOpacity';

describe('fillOpacity', () => {
  it('interpolates on zoom at the top level, as Mapbox requires', () => {
    const expr = fillOpacity(['has', 'x']);
    expect(expr.slice(0, 3)).toEqual(['interpolate', ['linear'], ['zoom']]);
    expect(expr).toHaveLength(3 + 2 * FILL_OPACITY_BY_ZOOM.length);
  });

  it('hides features that fail the test at every stop', () => {
    const visible = ['has', 'x'];
    const outputs = fillOpacity(visible)
      .slice(3)
      .filter((_, i) => i % 2 === 1);
    outputs.forEach((output, i) => {
      expect(output).toEqual(['case', visible, FILL_OPACITY_BY_ZOOM[i][1], 0]);
    });
  });

  it('starts solid and fades as you zoom in', () => {
    const opacities = FILL_OPACITY_BY_ZOOM.map(([, opacity]) => opacity);
    expect(opacities[0]).toBe(1);
    expect(opacities.at(-1)).toBeLessThan(1);
  });
});
