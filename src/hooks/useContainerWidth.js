import { useEffect, useState } from 'react';

/** `offsetWidth` of `ref.current`'s parent, updated as it resizes; null until measured. */
export const useContainerWidth = (ref) => {
  const [width, setWidth] = useState(null);

  useEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(entry.target.offsetWidth);
    });
    observer.observe(parent);
    return () => observer.disconnect();
  }, [ref]);

  return width;
};
