import { useSyncExternalStore } from 'react';
import { WORKSPACE_LAYOUT_EVENT, readWorkspaceLayout, type WorkspaceLayout } from '../../utils/uiPrefs';

function subscribe(callback: () => void) {
  window.addEventListener(WORKSPACE_LAYOUT_EVENT, callback);
  return () => window.removeEventListener(WORKSPACE_LAYOUT_EVENT, callback);
}

/** Full pages, or tabs beside the floor plan: the person's choice, shared by the shell. */
export const useWorkspaceLayout = (): WorkspaceLayout => useSyncExternalStore(subscribe, readWorkspaceLayout);
