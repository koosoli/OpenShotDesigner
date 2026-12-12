import { useEffect, useState } from 'react';
import { readPinnedModules, savePinnedModules } from '../../domain/workspace/localPrefs';

const changed = 'studio:workspace-pins';

/** One local list shared by the desktop rail, page bar and compact tab strip. */
export function useWorkspacePins() {
  const [pins, setPins] = useState(readPinnedModules);
  useEffect(() => {
    const update = (event: Event) => setPins((event as CustomEvent<string[]>).detail);
    window.addEventListener(changed, update);
    return () => window.removeEventListener(changed, update);
  }, []);

  function togglePin(id: string) {
    const next = pins.includes(id) ? pins.filter(pin => pin !== id) : [...pins, id];
    savePinnedModules(next);
    window.dispatchEvent(new CustomEvent(changed, { detail: next }));
  }
  return { pins, togglePin };
}
