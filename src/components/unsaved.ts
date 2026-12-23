import { useNavigation, usePreventRemove } from 'expo-router';
import { useRef } from 'react';
import { confirm } from '@/lib/dialogs';

/** Asks before leaving a screen with unsaved writing. Call the returned function just before leaving on purpose. */
export function useUnsavedGuard(dirty: boolean) {
  const navigation = useNavigation();
  const leaving = useRef(false);
  usePreventRemove(dirty, ({ data }) => {
    if (leaving.current) return navigation.dispatch(data.action);
    confirm('Leave without saving?', 'What you wrote here will be lost.', 'Leave', () => navigation.dispatch(data.action));
  });
  return () => { leaving.current = true; };
}
