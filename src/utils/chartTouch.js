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
 * Tooltip `left` (px) beside the pointer: right of it, or left when that would
 * overflow (or `preferLeft`), then kept on screen so a narrow phone can't clip it.
 */
export const tooltipLeft = (
  pageX,
  width,
  { gap = 10, preferLeft = false, viewportWidth = window.innerWidth } = {}
) => {
  const margin = 8;
  const right = pageX + gap;
  const x = preferLeft || right + width + margin > viewportWidth ? pageX - width - gap : right;
  return Math.max(margin, Math.min(x, viewportWidth - width - margin));
};

// The hide of the chart whose tooltip is up, so another chart's show can clear it first
let activeHide = null;

/**
 * Wire a chart's tooltip marks to pointer events. A mouse behaves as hover
 * always did. A tap shows the tooltip, which stays until a tap off every
 * marked element, a tap on another chart, or a scroll. `follow` is for
 * overlays that track the pointer. Returns a cleanup for the drawing effect,
 * which also hides the tooltip.
 */
export const bindTooltip = (selection, { show, hide, follow = false }, doc = document) => {
  selection.attr(TIP_ATTR, '');

  const showTip = function (event, d) {
    if (activeHide && activeHide !== hide) activeHide();
    activeHide = hide;
    show.call(this, event, d);
  };
  const hideTip = () => {
    if (activeHide === hide) activeHide = null;
    hide();
  };

  if (follow) {
    selection.on('pointermove', showTip).on('pointerdown', function (event, d) {
      if (isTouchPointer(event)) showTip.call(this, event, d);
    });
  } else {
    selection.on('pointerover', function (event, d) {
      // Touch has no pointerout to clear the last tap's highlight
      if (isTouchPointer(event)) hide();
      showTip.call(this, event, d);
    });
  }

  selection
    .on('pointerout', (event) => {
      if (!isTouchPointer(event)) hideTip();
    })
    .on('pointercancel', hideTip);

  const onDocumentDown = (event) => {
    if (!isTouchPointer(event)) return;
    if (event.target?.closest?.(`[${TIP_ATTR}]`)) return;
    hideTip();
  };
  doc.addEventListener('pointerdown', onDocumentDown);
  return () => {
    doc.removeEventListener('pointerdown', onDocumentDown);
    // A redraw drops the marks without a pointerout
    hideTip();
  };
};

/**
 * d3.zoom filter for charts inside a scrolling panel: one finger is left to scroll
 * the panel and two pinch-zoom the chart. Mouse and wheel keep d3's default.
 */
export const zoomFilter = (event) =>
  event.type === 'touchstart'
    ? event.touches.length > 1
    : (!event.ctrlKey || event.type === 'wheel') && !event.button;

/** Attach a zoom built with zoomFilter; undoes d3's touch-action: none so one finger scrolls */
export const callZoom = (selection, zoom) => selection.call(zoom).style('touch-action', 'pan-y');

/** Unzoomed value of a shared zoom */
export const IDENTITY_ZOOM = { k: 1, x: 0, y: 0 };

/**
 * A zoom transform with its x translation as a fraction of the plot width, so
 * charts of different widths (a phone panel, the 600px PDF) show the same years.
 */
export const sharedZoom = (transform, width) => ({
  k: transform.k,
  x: transform.x / width,
  y: transform.y,
});

/** The d3 transform for a shared zoom on a plot `width` wide */
export const plotZoom = ({ k, x, y }, width) => d3.zoomIdentity.translate(x * width, y).scale(k);

export const sameZoom = (a, b) => a.k === b.k && a.x === b.x && a.y === b.y;
