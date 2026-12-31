import { useState, type ReactNode } from 'react';
import { checkProof, ChoosePin } from '@/features/account/proof';
import { useSession } from '@/features/account/session';
import { tick } from '@/lib/haptics';
import { today } from '@/lib/dates';
import type { Child } from '@/lib/types';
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
  const did = [s.learnt && `${s.learnt} thing${s.learnt > 1 ? 's' : ''} learnt`, s.games && `${s.games} coin game${s.games > 1 ? 's' : ''}`, s.coloured && `${s.coloured} picture${s.coloured > 1 ? 's' : ''}`, s.watched && `${s.watched} video${s.watched > 1 ? 's' : ''}`].filter(Boolean);
  return did.length ? `This week: ${did.join(', ')}` : 'Nothing yet this week';
};
