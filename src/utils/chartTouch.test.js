import { describe, expect, it, vi } from 'vitest';

import { bindTooltip, chartMarginLeft, compactTick, TIP_ATTR } from './chartTouch';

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

  it('removes its document listener on cleanup', () => {
    const { doc, cleanup } = setup();
    cleanup();
    expect(doc.removeEventListener).toHaveBeenCalledWith('pointerdown', expect.any(Function));
  });
});
