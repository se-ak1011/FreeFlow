import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { storage } from '@/lib/storage';

const keyOf = (game: string) => `game.1.${game}`;

/** A game stays on this phone, just as it was left. It is null until it has been found. */
export function useSaved<G extends object>(name: string, fresh: () => G): [G | null, (change: (game: G) => G) => void] {
  const [game, setGame] = useState<G | null>(null);
  const latest = useRef<{ game: G | null; saved: G | null }>({ game: null, saved: null });
  const start = useRef(fresh);
  useEffect(() => {
    let here = true;
    const begin = (found: G | null) => { if (!here) return; latest.current = { game: found, saved: found }; setGame(found ?? start.current()); };
    void Promise.resolve(storage.getItem(keyOf(name))).then((text) => begin(text ? JSON.parse(text) as G : null)).catch(() => begin(null));
    return () => { here = false; };
  }, [name]);
  const keep = useCallback(() => {
    const { game: now, saved } = latest.current;
    if (!now || now === saved) return;
    latest.current.saved = now;
    void Promise.resolve(storage.setItem(keyOf(name), JSON.stringify(now))).catch(() => {});
  }, [name]);
  useEffect(() => {
    if (!game) return;
    latest.current.game = game;
    // Not at every move, only once it is quiet for a moment.
    const later = setTimeout(keep, 700);
    return () => clearTimeout(later);
  }, [game, keep]);
  useEffect(() => {
    const listener = AppState.addEventListener('change', keep);
    return () => { listener.remove(); keep(); };
  }, [keep]);
  return [game, useCallback((change) => setGame((g) => g && change(g)), [])];
}
