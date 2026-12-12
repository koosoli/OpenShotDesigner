import { useLayoutEffect, useState, type RefObject } from 'react';

/** Leave space for the fixed controls even when a phone sheet covers part of the desk. */
export function usePaletteCapacity(ref: RefObject<HTMLElement | null>) {
  const [capacity, setCapacity] = useState(Infinity);
  useLayoutEffect(() => {
    const palette = ref.current;
    const search = palette?.querySelector('button');
    if (!palette || !search) return;
    const measure = () => {
      const style = getComputedStyle(palette);
      const gap = parseFloat(style.rowGap);
      const slot = search.offsetHeight + gap;
      if (!slot) return;
      const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      // Search, templates, overflow, upload, shortcuts. Four group dividers
      // have a 1px line and 2px margins; search and upload add 4px each.
      const reserved = 5 * slot + padding + 4 * (5 + gap) + 8;
      setCapacity(Math.max(2, Math.floor((palette.clientHeight - reserved) / slot)));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(palette);
    observer.observe(search);
    measure();
    return () => observer.disconnect();
  }, [ref]);
  return capacity;
}
