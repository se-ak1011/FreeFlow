import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { BoardCard, Hint } from '@/components/board';
import { Press } from '@/components/motion';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { checkProof, ChoosePin } from '@/features/account/proof';
import { useSession } from '@/features/account/session';
import { tick } from '@/lib/haptics';
import { today } from '@/lib/dates';
import type { Child } from '@/lib/types';
import { faceOf } from './animals';
import { useChildren, useKidProgress, useKidsWaiting } from './api';
import { useKidMode } from './mode';
import { summarize } from './summary';

export const kidsPin = 'Four digits to get back out of the kids’ space. It counts for this phone only.';

/** Hands the phone over: asks for a PIN first if there is none yet. */
export function useStartKids(): { start: (child: string) => void; sheet: ReactNode } {
  const { session } = useSession();
  const { hasPin, setPin, enter } = useKidMode();
  const [child, setChild] = useState<string | null>(null);
  return {
    start: (id) => { tick(); if (hasPin) void enter(id); else setChild(id); },
    sheet: child ? (
      <ChoosePin about={kidsPin} onClose={() => setChild(null)}
        onDone={async (pin, proof) => { await checkProof(session!.user.email!, proof); await setPin(pin); setChild(null); await enter(child); }} />
    ) : null,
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
  const waiting = useKidsWaiting();
  const count = waiting.jobs.length + waiting.prices.length + waiting.wanted.length;
  const { start, sheet } = useStartKids();
  return (
    <BoardCard title="Kids" icon="smile" tone="lilac" href="/kids">
      {count ? <Button small kind="soft" icon="bell" label={count === 1 ? 'Someone is waiting for your answer' : `${count} things wait for your answer`} onPress={() => router.push('/kids')} /> : null}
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
