import { QueryClient, useQuery } from '@tanstack/react-query';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { notify } from './dialogs';
import { errorMessage } from './errors';
import { announce } from './live';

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

/** Loads everything on screen again. Links to photos stay valid whatever changes. */
export const refresh = () => queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== 'photo' });

/** Changes loaded data in place, so that every page shows it before it is loaded again. */
export const show = <T,>(key: unknown[], change: (old: T) => T) => { queryClient.setQueryData<T>(key, (old) => old && change(old)); };

/**
 * Runs a change, refreshes what is on screen here and on the partner's phone, and explains failures. Resolves to false on failure.
 * `now` shows the result with `show` right away, and then nobody waits for the refresh.
 */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const act = useCallback(
    async (change: () => Promise<unknown>, now?: () => void): Promise<boolean> => {
      if (running.current) return false;
      running.current = true;
      setBusy(true);
      try {
        await change();
        now?.();
        announce();
        const loaded = refresh();
        if (!now) await loaded;
        return true;
      } catch (error) {
        notify(errorMessage(error));
        return false;
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
    [],
  );
  return { act, busy };
}

/** For ticking things off one after the other: each is saved by itself, so a quick tap isn't lost while the one before is still on its way. Doing the same twice has to be harmless. */
export async function mark(change: () => Promise<unknown>, now: () => void): Promise<void> {
  try {
    await change();
    now();
    announce();
    void refresh();
  } catch (error) {
    notify(errorMessage(error));
  }
}
