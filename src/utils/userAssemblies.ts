import { buildAssemblyFromElements, type AssemblyDefinition } from '../domain/plan/assemblies';
import type { FloorPlanElement } from '../types';

let revision = 0;
const listeners = new Set<() => void>();
const publishAssemblies = () => {
  revision += 1;
  listeners.forEach((listener) => listener());
};
export const getAssembliesRevision = () => revision;
export function subscribeAssemblies(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

const ASSEMBLIES_STORAGE_KEY = 'assemblies_v1';

export const loadCustomAssemblies = (): AssemblyDefinition[] => {
  try {
    const raw = localStorage.getItem(ASSEMBLIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (a): a is AssemblyDefinition =>
        a && typeof a.id === 'string' && typeof a.name === 'string' && Array.isArray(a.elements)
    );
  } catch {
    return [];
  }
};

export const persistCustomAssemblies = (assemblies: AssemblyDefinition[]) => {
  try {
    localStorage.setItem(ASSEMBLIES_STORAGE_KEY, JSON.stringify(assemblies));
    publishAssemblies();
  } catch {
    // Storage full or unavailable — assembly saving degrades silently.
  }
};

/**
 * Prompt-and-save flow shared by the context menu and the Inspector button.
 *
 * The prompt arrives as a parameter rather than being reached for directly:
 * this is a plain function, not a hook, so it cannot call `useDialogs()`, and
 * hard-coding `window.prompt` was the last native dialog in the app. Callers
 * pass `dialogs.prompt`, which also makes the flow testable without a browser.
 */
export const promptSaveAssemblyFromIds = async (
  ids: string[],
  allElements: FloorPlanElement[],
  askForName: (options: { title: string; label: string; defaultValue: string; requireValue: boolean }) => Promise<string | null>,
): Promise<boolean> => {
  if (ids.length === 0) return false;
  const elements = ids
    .map((id) => allElements.find((el) => el.id === id))
    .filter((el): el is FloorPlanElement => !!el);
  if (elements.length === 0) return false;
  const name = await askForName({
    title: 'Name this assembly',
    label: 'Assembly name',
    defaultValue: elements.length === 1 ? elements[0].name : `${elements.length} elements`,
    requireValue: true,
  });
  if (!name) return false;
  const definition = buildAssemblyFromElements(name, elements);
  if (!definition) return false;
  persistCustomAssemblies([...loadCustomAssemblies(), definition]);
  return true;
};
