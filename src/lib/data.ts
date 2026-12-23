import { QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { notify } from './dialogs';
import { errorMessage } from './errors';

export const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });

/**
 * Loads data and refreshes it whenever the screen regains focus.
 * Pass `pollMs` where both partners are likely to be active at once.
 */
export function useLive<T>(key: unknown[], load: () => Promise<T>, pollMs?: number, enabled = true) {
  const focused = useIsFocused();
  const query = useQuery({ queryKey: key, queryFn: load, enabled, refetchInterval: focused && pollMs ? pollMs : false });
  const { refetch } = query;
  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      // Several cards may show the same data: one request is enough.
      if (!first.current && enabled) void refetch({ cancelRefetch: false });
      first.current = false;
    }, [refetch, enabled]),
  );
  return query;
}

/** Runs a change, refreshes what is on screen, and explains failures. Resolves to false on failure. */
export function useAction() {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const act = useCallback(
    async (change: () => Promise<unknown>): Promise<boolean> => {
      if (running.current) return false;
      running.current = true;
      setBusy(true);
      try {
        await change();
        // Links to photos stay valid whatever changes.
        await client.invalidateQueries({ predicate: (query) => query.queryKey[0] !== 'photo' });
        return true;
      } catch (error) {
        notify(errorMessage(error));
        return false;
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
    [client],
  );
  return { act, busy };
}
