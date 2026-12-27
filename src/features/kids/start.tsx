import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Press } from '@/components/motion';
import { Bare, Icon, T, useAccent } from '@/components/ui';
import { checkProof, ChoosePin } from '@/features/account/proof';
import { useSession } from '@/features/account/session';
import { tick } from '@/lib/haptics';
import { today } from '@/lib/dates';
import type { Child } from '@/lib/types';
import { faceOf } from './animals';
import { useChildren, useKidProgress } from './api';
import { Waiting } from './rewards';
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

/** The kids among the other spaces: what waits for an answer, and handing the phone over. */
export function KidsLines() {
  const accent = useAccent();
  const children = useChildren().data ?? [];
  const progress = useKidProgress().data ?? [];
  const { start, sheet } = useStartKids();
  return (
    <View style={{ gap: 4 }}>
      <Bare value><Waiting items={children} /></Bare>
      {children.map((c) => (
        <Press key={c.id} accessibilityRole="button" accessibilityLabel={`Start the kids’ space for ${c.name}`} onPress={() => start(c.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}>
          <T size={26} aria-hidden style={{ lineHeight: 34 }}>{faceOf(c.animal)}</T>
          <View style={{ flex: 1 }}><T kind="label">{c.name}</T><T kind="small" size={13}>{week(c, progress)}</T></View>
          <Icon name="play-circle" size={24} color={accent.strong} />
        </Press>
      ))}
      {sheet}
    </View>
  );
}
