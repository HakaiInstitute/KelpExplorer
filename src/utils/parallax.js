/**
 * Compute parallax transform values from a scroll position.
 * @param {number} scrollTop - pixels scrolled inside .scrollable-container
 * @returns {{ imageTranslateY: number, textTranslateY: number }}
 */
export function getParallaxValues(scrollTop) {
  const rawTextTranslateY = -(scrollTop * 0.2);
  const textTranslateY = Object.is(rawTextTranslateY, -0) ? 0 : rawTextTranslateY;

  return {
    imageTranslateY: scrollTop * 0.4,
    textTranslateY,
  };
}
