import { useQueries, useQuery } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { useCallback, useEffect } from 'react';
import { AppState, Linking } from 'react-native';
import { useCouple } from '@/features/account/session';
import { queryClient } from '@/lib/data';
import { storage } from '@/lib/storage';
import { apart, placeKey, wayMinutes } from './way';

// Where someone is stays on their phone: it is only used here, for the minutes. The phone's own maps turn the address into a place.
const permission = ['way-allowed'], ownKey = (me: string) => ['way-own', me], storeKey = (me: string) => `ways.${me}`;
/** Places somebody set the time for themselves, the latest last. */
type Own = Record<string, number>;
const most = 60;

const readOwn = async (me: string): Promise<Own> => { try { return JSON.parse((await storage.getItem(storeKey(me))) ?? '{}') as Own; } catch { return {}; } };
const isAllowed = async () => { try { return (await Location.getForegroundPermissionsAsync()).granted; } catch { return false; } };
const inTime = <T>(work: Promise<T>, ms: number) => Promise.race([work, new Promise<null>((done) => { setTimeout(() => done(null), ms); })]);

const here = async () => (await Location.getLastKnownPositionAsync({ maxAge: 10 * 60000, requiredAccuracy: 3000 })) ?? inTime(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }), 10000);
const quietly = async <T>(work: () => Promise<T>) => { try { return await work(); } catch { return null; } };

const placeQuery = (key: string) => ({
  queryKey: ['way-place', key], staleTime: Infinity, gcTime: 86400000, retry: false,
  queryFn: async () => { const [found] = await Location.geocodeAsync(key); return found ? { latitude: found.latitude, longitude: found.longitude } : null; },
});
const wayQuery = (place: string) => {
  const key = placeKey(place);
  return {
    queryKey: ['way', key], staleTime: 15 * 60000, retry: false,
    queryFn: () => quietly(async () => {
      const [from, to] = await Promise.all([here(), queryClient.fetchQuery(placeQuery(key))]);
      return from && to && wayMinutes(apart(from.coords, to));
    }),
  };
};

/** Minutes to a place, if they are known, and whether they come from someone themselves. */
export interface Way { minutes: number | null; own: boolean; /** Still looking. */ busy: boolean }

/** How long it takes to get to these places from here. Without permission only what someone set themselves. */
export function useWays(places: string[], enabled = true) {
  const { me } = useCouple();
  const own = useQuery({ queryKey: ownKey(me.id), queryFn: () => readOwn(me.id), staleTime: Infinity });
  const allowed = useQuery({ queryKey: permission, queryFn: isAllowed, staleTime: Infinity });
  const found = useQueries({ queries: places.map((p) => ({ ...wayQuery(p), enabled: enabled && allowed.data === true && own.data !== undefined && placeKey(p).length > 4 && own.data[placeKey(p)] === undefined })) });
  // They may have allowed it in the phone's settings.
  useEffect(() => { const l = AppState.addEventListener('change', (s) => { if (s === 'active') void queryClient.invalidateQueries({ queryKey: permission }); }); return () => l.remove(); }, []);
  const ways: Way[] = places.map((p, i) => {
    const mine = own.data?.[placeKey(p)];
    return mine === undefined ? { minutes: found[i].data ?? null, own: false, busy: found[i].isLoading } : { minutes: mine, own: true, busy: false };
  });
  /** What it takes, or null if it isn't known in time. */
  const find = useCallback(async (place: string, ms: number): Promise<number | null> => {
    const mine = (await queryClient.fetchQuery({ queryKey: ownKey(me.id), queryFn: () => readOwn(me.id), staleTime: Infinity }))[placeKey(place)];
    if (mine !== undefined) return mine;
    return await isAllowed() ? (await inTime(queryClient.fetchQuery(wayQuery(place)), ms)) ?? null : null;
  }, [me.id]);
  const ask = useCallback(async () => {
    const before = await quietly(() => Location.getForegroundPermissionsAsync());
    if (before && !before.granted && !before.canAskAgain) await Linking.openSettings();
    else if (!before?.granted) await quietly(() => Location.requestForegroundPermissionsAsync());
    const now = await isAllowed();
    queryClient.setQueryData(permission, now);
    return now;
  }, []);
  const set = useCallback(async (place: string, minutes: number | null) => {
    const { [placeKey(place)]: _, ...rest } = await readOwn(me.id);
    const next: Own = Object.fromEntries([...Object.entries(rest), ...(minutes === null ? [] : [[placeKey(place), minutes] as const])].slice(-most));
    queryClient.setQueryData(ownKey(me.id), next);
    await storage.setItem(storeKey(me.id), JSON.stringify(next));
  }, [me.id]);
  return { ways, allowed: allowed.data, ask, set, find };
}
