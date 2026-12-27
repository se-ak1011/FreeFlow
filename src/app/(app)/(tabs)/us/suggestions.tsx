import { useState } from 'react';
import { Button, Empty, List, Row, Screen, Section, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useSuggestions } from '@/features/dashboard/data';
import { AskFlow } from '@/features/us/alone';
import { ideaStage, ideaStatus, isLive } from '@/features/us/ideas';
import { SuggestionSheet, SuggestSheet } from '@/features/us/suggestions';
import type { Suggestion } from '@/lib/types';

export default function Suggestions() {
  const { me, partner, partnerName } = useCouple();
  const all = useSuggestions(20_000);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<Suggestion | null>(null);
  const list = (all.data ?? []).map((s) => ({ s, stage: ideaStage(s, me.id) }));
  const rows = (items: typeof list) => <List>{items.map(({ s }) => <Row key={s.id} title={s.title} detail={ideaStatus(s, me.id, partnerName)} onPress={() => setOpen(s)} />)}</List>;
  const [mine, going] = [list.filter((i) => i.stage === 'answer'), list.filter((i) => isLive(i.stage) && i.stage !== 'answer')];
  return (
    <>
      <Screen title={partner ? 'Suggestions' : 'Ideas for two'} audience={useCouple().audience} loads={[all]}>
        <T>{partner ? 'For the nice things that aren’t to-dos. They hang on Home as a sticky note until they’re answered and swiped away. A yes with a day goes in the calendar by itself.' : 'For the nice things that aren’t to-dos. Ask for ideas that fit you both, and say which one goes in your calendar. Once your partner is in the app, you can send them suggestions from here.'}</T>
        {partner ? <Button icon="plus" label="Suggest something" onPress={() => setAdding(true)} /> : <AskFlow about="ideas" />}
        {mine.length ? <Section title="For you to answer">{rows(mine)}</Section> : null}
        {going.length ? <Section title="Going on">{rows(going)}</Section> : null}
        {mine.length || going.length || !partner ? null : <Empty text="Nothing going on right now." />}
      </Screen>
      {adding ? <SuggestSheet onClose={() => setAdding(false)} /> : null}
      {open ? <SuggestionSheet suggestion={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
