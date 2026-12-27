import { useState } from 'react';
import { Button, Empty, List, Row, Screen, Section, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useSuggestions } from '@/features/dashboard/data';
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
  const [mine, going, earlier] = [list.filter((i) => i.stage === 'answer'), list.filter((i) => isLive(i.stage) && i.stage !== 'answer'), list.filter((i) => !isLive(i.stage))];
  return (
    <>
      <Screen title="Suggestions" audience="both" loads={[all]}>
        <T>For the nice things that aren’t to-dos. A yes with a day goes in the calendar by itself.</T>
        <Button icon="plus" label="Suggest something" disabled={!partner} onPress={() => setAdding(true)} />
        {partner ? null : <T kind="small">This works once your partner has joined.</T>}
        {mine.length ? <Section title="For you to answer">{rows(mine)}</Section> : null}
        {going.length ? <Section title="Going on">{rows(going)}</Section> : null}
        {earlier.length ? <Section title="Earlier">{rows(earlier)}</Section> : null}
        {list.length ? null : <Empty text="Nothing suggested yet." />}
      </Screen>
      {adding ? <SuggestSheet onClose={() => setAdding(false)} /> : null}
      {open ? <SuggestionSheet suggestion={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
