import * as d3 from 'd3';

/** Marks an element whose tap shows a tooltip, so that tap doesn't dismiss it */
export const TIP_ATTR = 'data-tip';

/** Desktop lines the plot up with TimeSlider; mobile gives that room to the plot */
export const chartMarginLeft = (isMobile) => (isMobile ? 48 : 84);

const siFormat = d3.format('~s');
const smallFormat = d3.format('~g');

/** Bare compact tick: 12k, 1.5M, 250, 0.5 */
export const compactTick = (value) =>
  Math.abs(value) < 1000 ? smallFormat(value) : siFormat(value);

/** Left axis; on mobile its ticks are compact and the unit is left to the title */
export const leftAxis = (scale, isMobile) => {
  const axis = d3.axisLeft(scale);
  return isMobile ? axis.tickFormat(compactTick) : axis;
};

export const isTouchPointer = (event) => event?.pointerType === 'touch';

/**
 * Wire a chart's tooltip marks to pointer events. A mouse behaves as hover
 * always did. A tap shows the tooltip, which stays until a tap off every
 * marked element or a scroll. `follow` is for overlays that track the pointer.
 * Returns a cleanup for the drawing effect.
 */
export const bindTooltip = (selection, { show, hide, follow = false }, doc = document) => {
  selection.attr(TIP_ATTR, '');

  if (follow) {
    selection.on('pointermove', show).on('pointerdown', function (event, d) {
      if (isTouchPointer(event)) show.call(this, event, d);
    });
  } else {
    selection.on('pointerover', function (event, d) {
      // Touch has no pointerout to clear the last tap's highlight
      if (isTouchPointer(event)) hide();
      show.call(this, event, d);
    });
  }

  selection
    .on('pointerout', (event) => {
      if (!isTouchPointer(event)) hide();
    })
    .on('pointercancel', () => hide());

  const onDocumentDown = (event) => {
    if (!isTouchPointer(event)) return;
    if (event.target?.closest?.(`[${TIP_ATTR}]`)) return;
    hide();
  };
  doc.addEventListener('pointerdown', onDocumentDown);
  return () => doc.removeEventListener('pointerdown', onDocumentDown);
};
