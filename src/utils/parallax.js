/**
 * Compute parallax transform and opacity values from a scroll position.
 * @param {number} scrollTop - pixels scrolled inside .scrollable-container
 * @returns {{ imageTranslateY: number, imageOpacity: number, textTranslateY: number }}
 */
export function getParallaxValues(scrollTop) {
  return {
    imageTranslateY: scrollTop * 0.4,
    textTranslateY: -(scrollTop * 0.2) || 0, // Guard against -0 to pass Object.is(x, 0) tests
  };
}
