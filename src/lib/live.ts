import type { RealtimeChannel } from '@supabase/supabase-js';
import { focusManager } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { supabase } from './supabase';

// Back in the app after using another one: what is on screen may be old. Browsers already tell this themselves.
if (Platform.OS !== 'web') AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));

/** One for each space someone is in. */
const lines = new Map<RealtimeChannel, { kids: boolean }>();
/** One after the other: joining the same channel while still leaving it doesn't work. */
let turn: Promise<unknown> = Promise.resolve();

/** Tells the other phones that something changed, not what. If it gets lost, they find out when they look again. */
export function announce() {
  for (const line of lines.keys()) if (line.state === 'joined') void line.send({ type: 'broadcast', event: 'changed', payload: {} }).catch(() => {});
}

const ears = new Set<(payload: unknown) => void>();
/** Something for the other phones that isn't kept anywhere, such as what a child is looking at. */
export function tell(payload: object) {
  for (const [line, { kids }] of lines) if (kids && line.state === 'joined') void line.send({ type: 'broadcast', event: 'kid', payload }).catch(() => {});
}
/** Listens to what other phones `tell`. Gives a way to stop. */
export function hear(ear: (payload: unknown) => void) {
  ears.add(ear);
  return () => { ears.delete(ear); };
}

/** Calls `onChange` when something changed on another phone in this space, while the app is open. `kids`: whether the kids are in it, so that nobody else hears about them. */
export function useOtherPhones(relationshipId: string | undefined, onChange: () => void, kids = true) {
  const [open, setOpen] = useState(AppState.currentState !== 'background');
  const changed = useEffectEvent(onChange);
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => setOpen(state !== 'background'));
    return () => listener.remove();
  }, []);
  useEffect(() => {
    if (!relationshipId || !open) return;
    let wait: ReturnType<typeof setTimeout> | undefined;
    let joinedBefore = false;
    let stopped = false;
    // Several changes in a row are one refresh.
    const soon = () => { clearTimeout(wait); wait = setTimeout(() => changed(), 250); };
    const channel = turn.then(() => {
      if (stopped) return null;
      const joined = supabase.channel(`couple:${relationshipId}`, { config: { private: true } });
      joined.on('broadcast', { event: 'changed' }, soon).on('broadcast', { event: 'kid' }, ({ payload }) => ears.forEach((ear) => ear(payload))).subscribe((status) => {
        if (status !== 'SUBSCRIBED') return;
        // The connection was gone for a while, so something may have been missed.
        if (joinedBefore) soon();
        joinedBefore = true;
      });
      lines.set(joined, { kids });
      return joined;
    });
    turn = channel;
    return () => {
      stopped = true;
      clearTimeout(wait);
      turn = channel.then(async (joined) => {
        if (!joined) return;
        lines.delete(joined);
        await supabase.removeChannel(joined);
      }).catch(() => {});
    };
  }, [relationshipId, open, kids]);
}
