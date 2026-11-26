import { useSyncExternalStore } from 'react';
import { SCHEDULE_VIEW_EVENT, readScheduleView, type ScheduleView } from '../../utils/uiPrefs';

function subscribe(callback: () => void) {
  window.addEventListener(SCHEDULE_VIEW_EVENT, callback);
  return () => window.removeEventListener(SCHEDULE_VIEW_EVENT, callback);
}

/** The Schedule view that is showing, or will show when the Schedule opens. */
export const useScheduleView = (): ScheduleView => useSyncExternalStore(subscribe, readScheduleView);
