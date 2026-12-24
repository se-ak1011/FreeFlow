import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { BoardCard, Hint } from '@/components/board';
import { Press } from '@/components/motion';
import { Icon, T, useAccent } from '@/components/ui';
import { tick } from '@/lib/haptics';
import { today } from '@/lib/dates';
import type { Child } from '@/lib/types';
import { faceOf } from './animals';
import { useChildren, useKidProgress } from './api';
import { useKidMode } from './mode';
import { NewPinSheet } from './pin';
import { summarize } from './summary';

/** Hands the phone over: asks for a PIN first if there is none yet. */
export function useStartKids(): { start: (child: string) => void; sheet: ReactNode } {
  const { hasPin, setPin, enter } = useKidMode();
  const [child, setChild] = useState<string | null>(null);
  return {
    start: (id) => { tick(); if (hasPin) void enter(id); else setChild(id); },
    sheet: child ? <NewPinSheet onClose={() => setChild(null)} onDone={async (pin) => { await setPin(pin); setChild(null); await enter(child); }} /> : null,
  };
}

export const week = (child: Child, progress: Parameters<typeof summarize>[0]) => {
  const s = summarize(progress, child.id, today());
  const did = [s.games && `${s.games} coin game${s.games > 1 ? 's' : ''}`, s.coloured && `${s.coloured} picture${s.coloured > 1 ? 's' : ''}`, s.watched && `${s.watched} video${s.watched > 1 ? 's' : ''}`].filter(Boolean);
  return did.length ? `This week: ${did.join(', ')}` : 'Nothing yet this week';
};

export function KidsCard() {
  const accent = useAccent();
  const children = useChildren().data ?? [];
  const progress = useKidProgress().data ?? [];
  const { start, sheet } = useStartKids();
  return (
    <BoardCard title="Kids" icon="smile" tone="lilac" href="/kids">
      {children.map((c) => (
        <Press key={c.id} accessibilityRole="button" accessibilityLabel={`Start the kids’ space for ${c.name}`} onPress={() => start(c.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}>
          <T size={26} aria-hidden style={{ lineHeight: 34 }}>{faceOf(c.animal)}</T>
          <View style={{ flex: 1 }}><T kind="label">{c.name}</T><T kind="small" size={13}>{week(c, progress)}</T></View>
          <Icon name="play-circle" size={24} color={accent.strong} />
        </Press>
      ))}
      {children.length ? null : <Hint>Videos, photos, colouring and coins for the kids, behind a PIN.</Hint>}
      {sheet}
    </BoardCard>
  );
}
