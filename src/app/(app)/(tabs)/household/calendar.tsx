import { useState } from 'react';
import { MonthGrid } from '@/components/forms';
import { Button, Card, Empty, List, Screen, Section } from '@/components/ui';
import { eventsBetween, upcomingEvents } from '@/features/home/api';
import { EventRow, EventSheet, newEvent, type EventDraft } from '@/features/home/parts';
import { useLive } from '@/lib/data';
import { addDays, addMonths, dayLabel, today } from '@/lib/dates';

export default function Calendar() {
  const [day, setDay] = useState(today());
  const [month, setMonth] = useState(today().slice(0, 7));
  const events = useLive(['events', month], () => eventsBetween(`${month}-01`, addDays(`${addMonths(month, 1)}-01`, -1)));
  const upcoming = useLive(['events', 'upcoming'], upcomingEvents);
  const [editing, setEditing] = useState<EventDraft | null>(null);
  const onDay = (events.data ?? []).filter((e) => e.event_date === day);

  return (
    <>
      <Screen title="Calendar" audience="both" loads={[upcoming]}>
        <Card>
          <MonthGrid month={month} selected={day} onSelect={setDay} marked={new Set(events.data?.map((e) => e.event_date))}
            onMonth={(m) => { setMonth(m); setDay(m === today().slice(0, 7) ? today() : `${m}-01`); }} />
        </Card>
        <Section title={dayLabel(day)}>
          {onDay.length ? (
            <List>{onDay.map((e) => <EventRow key={e.id} event={e} onEdit={() => setEditing(e)} />)}</List>
          ) : <Empty text="Nothing planned." />}
          <Button label="Add an event" icon="plus" onPress={() => setEditing(newEvent(day))} />
        </Section>
        {upcoming.data?.length ? (
          <Section title="Next two weeks">
            <List>{upcoming.data.map((e) => <EventRow key={e.id} event={e} showDay onEdit={() => setEditing(e)} />)}</List>
          </Section>
        ) : null}
      </Screen>
      {editing ? <EventSheet initial={editing} onClose={() => setEditing(null)} /> : null}
    </>
  );
}
