/** Browser-wide workspace preferences: local, never part of a project file. */

const PIN_KEY = 'openshotdesigner_ui_pinned_modules';

export function readPinnedModules(): string[] {
  try { return (localStorage.getItem(PIN_KEY) ?? '').split(',').filter(Boolean); }
  catch { return []; }
}

export function savePinnedModules(modules: string[]): void {
  try { localStorage.setItem(PIN_KEY, modules.join(',')); }
  catch { /* Pinning remains available in this session. */ }
}
