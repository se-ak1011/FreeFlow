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

/** On the parents' side: which children are in their space now. */
export function useOnline(children: string[]): string[] {
  const [last, setLast] = useState<Record<string, number>>({});
  const all = children.join();
  useEffect(() => {
    const ids = all ? all.split(',') : [];
    if (!ids.length) return;
    const ask = () => ids.forEach((id) => tell({ ask: id }));
    const stop = hear((payload) => { const told = read(payload); if (told && ids.includes(told.child)) setLast((now) => ({ ...now, [told.child]: told.scene ? Date.now() : 0 })); });
    ask();
    const again = setTimeout(ask, 2500);
    // Without another word they are gone.
    const tidy = setInterval(() => setLast((now) => (Object.values(now).some((at) => at && Date.now() - at > believed) ? Object.fromEntries(Object.entries(now).filter(([, at]) => Date.now() - at <= believed)) : now)), 5000);
    return () => { stop(); clearTimeout(again); clearInterval(tidy); };
  }, [all]);
  return children.filter((id) => last[id]);
}
