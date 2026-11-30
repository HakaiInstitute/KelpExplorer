import * as d3 from 'd3';
import { describe, expect, it, vi } from 'vitest';

import {
  bindTooltip,
  chartMarginLeft,
  compactTick,
  plotZoom,
  sameZoom,
  sharedZoom,
  TIP_ATTR,
  tooltipLeft,
  zoomFilter,
} from './chartTouch';

describe('compactTick', () => {
  it('shortens thousands and millions and leaves small values bare', () => {
    expect(compactTick(12000)).toBe('12k');
    expect(compactTick(2500)).toBe('2.5k');
    expect(compactTick(1500000)).toBe('1.5M');
    expect(compactTick(250)).toBe('250');
    expect(compactTick(0.5)).toBe('0.5');
    expect(compactTick(0)).toBe('0');
  });
});

describe('chartMarginLeft', () => {
  it('keeps the TimeSlider-aligned margin on desktop', () => {
    expect(chartMarginLeft(false)).toBe(84);
    expect(chartMarginLeft(true)).toBeLessThan(84);
  });
});

/** Enough of a d3 selection and document to drive bindTooltip */
const setup = (options = {}) => {
  const handlers = {};
  const attrs = {};
  const selection = {
    attr: (name, value) => ((attrs[name] = value), selection),
    on: (type, fn) => ((handlers[type] = fn), selection),
  };
  const docHandlers = {};
  const doc = {
    addEventListener: vi.fn((type, fn) => (docHandlers[type] = fn)),
    removeEventListener: vi.fn((type) => delete docHandlers[type]),
  };
  const show = vi.fn();
  const hide = vi.fn();
  const cleanup = bindTooltip(selection, { show, hide, ...options }, doc);
  return { handlers, attrs, docHandlers, doc, show, hide, cleanup };
};

const mark = { closest: () => ({}) };
const elsewhere = { closest: () => null };

describe('bindTooltip', () => {
  it('shows and hides on mouse hover as before', () => {
    const { handlers, attrs, show, hide } = setup();
    expect(attrs).toHaveProperty(TIP_ATTR);

    handlers.pointerover({ pointerType: 'mouse' }, 'd');
    expect(show).toHaveBeenCalledWith({ pointerType: 'mouse' }, 'd');
    expect(hide).not.toHaveBeenCalled();

    handlers.pointerout({ pointerType: 'mouse' });
    expect(hide).toHaveBeenCalledTimes(1);
  });

  it('keeps a tapped tooltip until a tap off the marks', () => {
    const { handlers, docHandlers, show, hide } = setup();

    handlers.pointerover({ pointerType: 'touch' }, 'd');
    expect(show).toHaveBeenCalled();
    hide.mockClear();

    // Lifting the finger fires pointerout; the tooltip stays
    handlers.pointerout({ pointerType: 'touch' });
    docHandlers.pointerdown({ pointerType: 'touch', target: mark });
    expect(hide).not.toHaveBeenCalled();

    docHandlers.pointerdown({ pointerType: 'touch', target: elsewhere });
    expect(hide).toHaveBeenCalledTimes(1);
  });

  it('ignores mouse presses elsewhere and hides when a touch turns into a scroll', () => {
    const { handlers, docHandlers, hide } = setup();
    docHandlers.pointerdown({ pointerType: 'mouse', target: elsewhere });
    expect(hide).not.toHaveBeenCalled();

    handlers.pointercancel({ pointerType: 'touch' });
    expect(hide).toHaveBeenCalledTimes(1);
  });

  it('follows the pointer on overlays and shows on a tap', () => {
    const { handlers, show } = setup({ follow: true });
    expect(handlers.pointerover).toBeUndefined();

    handlers.pointermove({ pointerType: 'mouse' });
    handlers.pointerdown({ pointerType: 'mouse' });
    expect(show).toHaveBeenCalledTimes(1);

    handlers.pointerdown({ pointerType: 'touch' });
    expect(show).toHaveBeenCalledTimes(2);
  });

  it('removes its document listener and hides the tooltip on cleanup', () => {
    const { doc, hide, cleanup } = setup();
    cleanup();
    expect(doc.removeEventListener).toHaveBeenCalledWith('pointerdown', expect.any(Function));
    expect(hide).toHaveBeenCalledTimes(1);
  });

  it("clears another chart's tapped tooltip before showing its own", () => {
    const first = setup();
    const second = setup();
    first.handlers.pointerover({ pointerType: 'touch' }, 'a');
    first.hide.mockClear();

    second.handlers.pointerover({ pointerType: 'touch' }, 'b');
    expect(first.hide).toHaveBeenCalledTimes(1);
    expect(first.hide.mock.invocationCallOrder[0]).toBeLessThan(
      second.show.mock.invocationCallOrder[0]
    );
    first.cleanup();
    second.cleanup();
  });
});

describe('tooltipLeft', () => {
  const vw = { viewportWidth: 375 };

  it('sits right of the pointer when there is room', () => {
    expect(tooltipLeft(100, 120, vw)).toBe(110);
  });

  it('flips left near the right edge', () => {
    expect(tooltipLeft(300, 120, vw)).toBe(170);
  });

  it('stays on screen when neither side fits', () => {
    // A 200px tooltip at x=200 on a 375px screen fits neither side
    expect(tooltipLeft(200, 200, vw)).toBe(8);
    expect(tooltipLeft(40, 120, { ...vw, preferLeft: true })).toBe(8);
  });

  it('honours preferLeft when it fits', () => {
    expect(tooltipLeft(300, 120, { ...vw, gap: 12, preferLeft: true })).toBe(168);
  });
});

describe('zoomFilter', () => {
  it('leaves one finger to scroll the panel and zooms on two', () => {
    expect(zoomFilter({ type: 'touchstart', touches: [{}] })).toBe(false);
    expect(zoomFilter({ type: 'touchstart', touches: [{}, {}] })).toBe(true);
  });

  it("keeps d3's default for mouse and wheel", () => {
    expect(zoomFilter({ type: 'mousedown', button: 0, ctrlKey: false })).toBe(true);
    expect(zoomFilter({ type: 'mousedown', button: 2, ctrlKey: false })).toBe(false);
    expect(zoomFilter({ type: 'wheel', button: 0, ctrlKey: true })).toBe(true);
  });
});

describe('sharedZoom', () => {
  it('shows the same part of the domain on plots of different widths', () => {
    const live = d3.zoomIdentity.translate(-300, 0).scale(3);
    const shared = sharedZoom(live, 300);
    const exported = plotZoom(shared, 552);

    const domain = [1985, 2025];
    const liveYears = live.rescaleX(d3.scaleLinear().domain(domain).range([0, 300])).domain();
    const exportYears = exported.rescaleX(d3.scaleLinear().domain(domain).range([0, 552])).domain();
    expect(exportYears[0]).toBeCloseTo(liveYears[0]);
    expect(exportYears[1]).toBeCloseTo(liveYears[1]);
    expect(sameZoom(sharedZoom(exported, 552), shared)).toBe(true);
  });
});
