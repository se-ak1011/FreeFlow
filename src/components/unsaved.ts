import { router, useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useState } from 'react';
import { confirm } from '@/lib/dialogs';

/** Asks before leaving a screen with unsaved writing. Call the returned function to go back once it is saved. */
export function useUnsavedGuard(dirty: boolean) {
  const navigation = useNavigation();
  const [leave, setLeave] = useState<{ go: () => void } | null>(null);
  usePreventRemove(dirty && !leave, ({ data }) => {
    confirm('Leave without saving?', 'What you wrote here will be lost.', 'Leave', () =>
      setLeave({ go: () => navigation.dispatch(data.action) }));
  });
  // Leave only after the guard has been lifted; otherwise it would block this step as well.
  useEffect(() => leave?.go(), [leave]);
  return () => setLeave({ go: () => router.back() });
}
