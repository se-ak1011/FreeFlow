import { useEffect, useEffectEvent, useState } from 'react';
import { AppState } from 'react-native';
import { hear, tell } from '@/lib/live';
import { believed, every, message, read, type Scene } from './scene';

/** On the child's side: tells the parents' phones where they are, right away and now and then, until they stop. */
export function useTelling(child: string, scene: Scene) {
  const now = useEffectEvent(() => tell(message(child, scene)));
  useEffect(() => {
    // Several taps in a row are one message.
    const soon = setTimeout(() => now(), 200);
    return () => clearTimeout(soon);
  }, [scene]);
  useEffect(() => {
    const timer = setInterval(() => now(), every);
    // Someone just opened the preview.
    const stop = hear((payload) => { if ((payload as { ask?: unknown } | null)?.ask === child) now(); });
    // Another app in front, or the screen off: they aren't in here for a while.
    const away = AppState.addEventListener('change', (state) => { if (state === 'background') tell(message(child, null)); else if (state === 'active') setTimeout(() => now(), 1500); });
    return () => { clearInterval(timer); stop(); away.remove(); tell(message(child, null)); };
  }, [child]);
}

/** On the parents' side: where a child is right now, or null if they aren't in their space. */
export function useWatching(child: string | undefined): Scene | null {
  const [heard, setHeard] = useState<{ child: string; scene: Scene | null; at: number } | null>(null);
  useEffect(() => {
    if (!child) return;
    const stop = hear((payload) => { const told = read(payload); if (told?.child === child) setHeard({ ...told, at: Date.now() }); });
    tell({ ask: child });
    // The line may still be on its way up.
    const again = setTimeout(() => tell({ ask: child }), 2500);
    return () => { stop(); clearTimeout(again); };
  }, [child]);
  // Without another word they are gone: the tablet was switched off, or lost its connection.
  useEffect(() => {
    if (!heard?.scene) return;
    const timer = setTimeout(() => setHeard(null), believed);
    return () => clearTimeout(timer);
  }, [heard]);
  return heard?.child === child ? heard?.scene ?? null : null;
}
