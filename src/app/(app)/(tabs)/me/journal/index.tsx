import { router } from 'expo-router';
import { useState } from 'react';
import { Chips } from '@/components/forms';
import { Button, Empty, List, Row, Screen, Section } from '@/components/ui';
import { journalEntries } from '@/features/me/api';
import { useLive } from '@/lib/data';
import { dayLabel, monthLabel } from '@/lib/dates';

export default function Journal() {
  const entries = useLive(['journal'], journalEntries);
  const [category, setCategory] = useState<string | null>(null);
  const categories = [...new Set((entries.data ?? []).flatMap((e) => e.category ?? []))].sort();
  const shown = (entries.data ?? []).filter((e) => !category || e.category === category);
  const months = [...new Set(shown.map((e) => e.entry_date.slice(0, 7)))];
  return (
    <Screen title="Journal" audience="me" loads={[entries]}>
      <Button label="New entry" icon="edit-3" onPress={() => router.push({ pathname: '/me/journal/[id]', params: { id: 'new' } })} />
      {categories.length ? (
        <Chips options={[{ value: null as string | null, label: 'All' }, ...categories.map((c) => ({ value: c, label: c }))]} value={category} onChange={setCategory} />
      ) : null}
      {months.length ? months.map((month) => (
        <Section key={month} title={monthLabel(month)}>
          <List>
            {shown.filter((e) => e.entry_date.startsWith(month)).map((e) => (
              <Row key={e.id} title={e.title || e.body.slice(0, 60)} detail={[dayLabel(e.entry_date), e.category].filter(Boolean).join(', ')}
                href={{ pathname: '/me/journal/[id]', params: { id: e.id } }} />
            ))}
          </List>
        </Section>
      )) : <Empty text="Nothing here yet. Write for yourself; nobody else can read it." />}
    </Screen>
  );
}
