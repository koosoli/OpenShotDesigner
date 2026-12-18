/**
 * Lets a workspace take over Shift+Space from the global quick search while it
 * is mounted (the connection diagram searches devices instead of floor-plan
 * assets). Claims are counted so overlapping mounts release cleanly.
 */
let claims = 0;
export const claimQuickSearchHotkey = (): (() => void) => {
  claims += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    claims = Math.max(0, claims - 1);
  };
};
export const isQuickSearchHotkeyClaimed = (): boolean => claims > 0;
