/** Highlights, lining lines, both or neither: one device choice for screen and print. */
import { useSyncExternalStore } from 'react';
import { COVERAGE_VIEWS, type CoverageView } from '../domain/script/coverage';
import { readUiPref, writeUiPref } from './uiPrefs';

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const read = (): CoverageView => readUiPref<CoverageView>('script_coverage', COVERAGE_VIEWS, 'both');

export const setCoverageView = (view: CoverageView): void => {
  writeUiPref('script_coverage', view);
  listeners.forEach((listener) => listener());
};

export const useCoverageView = (): CoverageView => useSyncExternalStore(subscribe, read, read);
