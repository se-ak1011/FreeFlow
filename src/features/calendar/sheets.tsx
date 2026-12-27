import { useState } from 'react';
import { View } from 'react-native';
import { More } from '@/components/board';
import { Chips, DateField, Field, Sheet, TimeField } from '@/components/forms';
import { themed, useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Button, Card, Icon, IconButton, T, useAccent, useLook } from '@/components/ui';
import { NoteField } from '@/components/voice';
import { usePremium } from '@/components/premium';
import { useCouple } from '@/features/account/session';
import { deleteBusinessEvent, saveBusinessEvent } from '@/features/business/api';
import { StartButton } from '@/features/busy/provider';
import { lengthOf } from '@/features/day/plan';
import { useMinute } from '@/features/day/minute';
import { FlowChat } from '@/features/flow/chat';
import { ideaStarters, isOccasion } from '@/features/profile/about';
import { useEventTags } from '@/features/dashboard/data';
import { addTag, deleteEvent, deleteTag, saveEvent, updateTag, type Draft } from '@/features/home/api';
import { useSheet, useWhere } from '@/features/home/parts';
import { EventReminder, useOwn } from '@/features/reminders/fields';
import { useAction } from '@/lib/data';
import { today } from '@/lib/dates';
import { confirm } from '@/lib/dialogs';
import { tick } from '@/lib/haptics';
import type { Business, EventTag, HouseEvent } from '@/lib/types';
import { radius, space } from '@/theme';
import { PlaceField } from './directions';
import { usePreparing } from './preparing';
import { entriesBetween, fillOf, starterTags, tagColors } from './entries';

const repeatOptions = [{ value: 'once', label: 'Just once' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }, { value: 'yearly', label: 'Yearly' }] as const;

export type EventDraft = Draft<HouseEvent>;
export const newEvent = (day: string): EventDraft => ({
  title: '', description: '', event_date: day, start_time: null, end_time: null, assigned_to: null, tag_id: null, end_date: null, repeats: 'once', repeats_until: null, place: '', voice_path: null,
});

/** `businesses`: for an event of one of these, which then stands in `tag_id`. */
export function EventSheet({ initial, businesses, onClose }: { initial: EventDraft; businesses?: Business[]; onClose: () => void }) {
  const colors = useColors();
  const { people, me, settings } = useCouple();
  // What you plan is yours, unless you say it is for both. The other way round for a to-do.
  const where = useWhere(initial, false);
  const { relationshipId } = where;
  const [opened] = useState({
    ...initial, start_time: initial.start_time?.slice(0, 5) ?? null, end_time: initial.end_time?.slice(0, 5) ?? null,
  });
  const [event, setEvent] = useState(opened);
  const [asking, setAsking] = useState(false);
  const minute = useMinute();
  // Something of today that is yours can be started from here, as long as nothing was changed.
  const now = initial.id && event === opened && (!event.assigned_to || event.assigned_to === me.id) && entriesBetween({ events: [initial as HouseEvent], tags: [], tasks: [], notes: [], money: [] }, today(), today(), '').length > 0;
  const left = event.start_time ? lengthOf(event.start_time, event.end_time).to - minute : 0;
  const { busy, submit, askDelete } = useSheet(onClose);
  const wrongEnd = Boolean(event.start_time && event.end_time && event.end_time < event.start_time);
  const wrongDay = Boolean(event.end_date && event.end_date < event.event_date);
  const wrongStop = Boolean(event.repeats !== 'once' && event.repeats_until && event.repeats_until < event.event_date);
  const { id } = event;
  const reminder = useOwn(id);
  const preparing = usePreparing(event, Boolean(businesses));
  const premium = usePremium().flow;
  const save = async () => {
    const values = {
      ...event, title: event.title.trim(), description: event.description.trim(), place: event.place.trim(),
      end_date: event.end_date === event.event_date ? null : event.end_date, repeats_until: event.repeats === 'once' ? null : event.repeats_until,
    };
    const saved = await (businesses ? saveBusinessEvent(values) : saveEvent(relationshipId, values));
    // If what follows fails, trying again changes this event instead of making another.
    setEvent((e) => ({ ...e, id: saved }));
    await preparing.save(saved, relationshipId, values);
    await reminder.save(saved);
  };
  const more = [event.end_date, event.repeats !== 'once', event.description || event.voice_path, reminder.own].filter(Boolean).length;
  if (asking) return <FlowChat path="/calendar" first={ideaStarters(`for “${event.title.trim()}”`)} onClose={onClose} />;
  if (preparing.sheet) return preparing.sheet;
  return (
    <Sheet title={id ? 'Edit event' : 'New event'} onClose={onClose}>
      {now ? <StartButton item={{ kind: businesses ? 'work' : 'event', item_id: initial.id!, title: initial.title, minutes: left > 0 ? left : undefined }} onDone={onClose} /> : null}
      <Field label="What’s happening?" value={event.title} onChangeText={(v) => setEvent({ ...event, title: v })} maxLength={200} />
      {!businesses ? <TagPicker space={relationshipId} value={event.tag_id} onChange={(tag_id) => setEvent((e) => ({ ...e, tag_id }))} />
        : businesses.length > 1 ? <Chips label="Which business?" options={businesses.map((b) => ({ value: b.id, label: b.name }))} value={event.tag_id ?? ''} onChange={(tag_id) => setEvent({ ...event, tag_id })} /> : null}
      <DateField label="Date" value={event.event_date} onChange={(v) => v && setEvent({ ...event, event_date: v })} />
      <View style={{ flexDirection: 'row', gap: space.m }}>
        <TimeField label="Starts" value={event.start_time} onChange={(v) => setEvent({ ...event, start_time: v, end_time: v ? event.end_time : null })} />
        {event.start_time ? <TimeField label="Ends" value={event.end_time} onChange={(v) => setEvent({ ...event, end_time: v })} /> : null}
      </View>
      {wrongEnd ? <T kind="small" color={colors.danger}>The end time is before the start.</T> : null}
      <PlaceField value={event.place} onChange={(place) => setEvent({ ...event, place })} />
      {businesses ? null : where.field(() => setEvent({ ...event, assigned_to: null, tag_id: null }))}
      {businesses || !where.both || !people.length ? null : <Chips label="Who is it for?" options={people} value={event.assigned_to} onChange={(v) => setEvent({ ...event, assigned_to: v })} />}
      {id && !businesses && event === opened && !settings.style.flow?.off && isOccasion(event.title) ? <Button kind="soft" icon="gift" premium={premium} label="Ideas with Flow" onPress={() => setAsking(true)} /> : null}
      {preparing.fields}
      <More label={more ? `More options (${more} used)` : 'More: reminder, notes, several days, repeats'}>
        <EventReminder own={reminder.own} onChange={reminder.change} timed={Boolean(event.start_time)} />
        <DateField label="Last day" optional value={event.end_date} onChange={(v) => setEvent({ ...event, end_date: v })} />
        {wrongDay ? <T kind="small" color={colors.danger}>The last day is before the first.</T> : null}
        <Chips label="Does it repeat?" options={repeatOptions} value={event.repeats} onChange={(repeats) => setEvent({ ...event, repeats })} />
        {event.repeats === 'once' ? null : <DateField label="Stops after" optional value={event.repeats_until} onChange={(v) => setEvent({ ...event, repeats_until: v })} />}
        {wrongStop ? <T kind="small" color={colors.danger}>It stops before it starts.</T> : null}
        {businesses ? <Field label="Notes" value={event.description} onChangeText={(v) => setEvent({ ...event, description: v })} maxLength={4000} multiline style={{ minHeight: 76 }} />
          : <NoteField label="Notes" value={event.description} onChangeText={(v) => setEvent((e) => ({ ...e, description: v }))} maxLength={4000} voice={event.voice_path} onVoice={(path) => setEvent((e) => ({ ...e, voice_path: path }))} />}
      </More>
      <Button label="Save event" busy={busy} disabled={!event.title.trim() || wrongEnd || wrongDay || wrongStop} onPress={() => submit(save)} />
      {id ? <Button label={event.repeats === 'once' ? 'Delete event' : 'Delete every time'} kind="danger" onPress={() => askDelete('event', () => (businesses ? deleteBusinessEvent(id) : deleteEvent(id)))} /> : null}
    </Sheet>
  );
}

function TagPicker({ space: relationshipId, value, onChange }: { /** Where the event is: a tag has to be there too. */ space: string; value: string | null; onChange: (id: string | null) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const { couple } = useCouple();
  const { mode } = useLook();
  const { act } = useAction();
  const tags = (useEventTags().data ?? []).filter((t) => t.relationship_id === relationshipId);
  const [adding, setAdding] = useState(false);
  const add = (name: string, color: string) => act(async () => onChange((await addTag(relationshipId, name, color)).id));
  return (
    <View style={{ gap: space.s }}>
      <T kind="label">Tag</T>
      <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel="Tag">
        {tags.map((t) => <TagChip key={t.id} name={t.name} fill={fillOf(t.color, mode)} on={t.id === value} onPress={() => onChange(t.id === value ? null : t.id)} />)}
        {/* To start with: they become tags of your own once you use them. */}
        {tags.length < 3 ? starterTags.filter((s) => (couple || s.name !== 'Us') && !tags.some((t) => t.name === s.name)).map((s) => <TagChip key={s.name} name={s.name} fill={fillOf(s.color, mode)} on={false} onPress={() => void add(s.name, s.color)} />) : null}
        <Press accessibilityRole="button" accessibilityLabel="New tag" onPress={() => { tick(); setAdding(!adding); }} style={[styles.chip, styles.plain]}><Icon name={adding ? 'x' : 'plus'} size={16} color={colors.muted} /></Press>
      </View>
      {adding ? <TagForm onSave={async (name, color) => { if (await add(name, color)) setAdding(false); }} /> : null}
    </View>
  );
}

/** A tag as a chip in its colour. */
export function TagChip({ name, fill, on, role = 'radio', onPress }: { name: string; fill: string; on: boolean; role?: 'radio' | 'checkbox'; onPress: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Press accessibilityRole={role} accessibilityLabel={name} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); onPress(); }}
      style={[styles.chip, { backgroundColor: on ? `${fill}2E` : colors.surface, borderColor: on ? fill : colors.line }]}>
      <View style={[styles.dot, { borderColor: fill }, on && { backgroundColor: fill }]} />
      <T kind="small" color={colors.ink}>{name}</T>
    </Press>
  );
}

function TagForm({ tag, onSave, onDelete }: { tag?: EventTag; onSave: (name: string, color: string) => Promise<unknown>; onDelete?: () => void }) {
  const styles = useStyles();
  const [name, setName] = useState(tag?.name ?? '');
  const [color, setColor] = useState(tag?.color ?? tagColors[0].value);
  return (
    <Card style={{ padding: space.m }}>
      <Field label="Name of the tag" value={name} onChangeText={setName} maxLength={40} />
      <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel="Colour">
        {tagColors.map((c) => (
          <Press key={c.value} accessibilityRole="radio" accessibilityLabel={c.label} accessibilityState={{ checked: color === c.value }} aria-checked={color === c.value} onPress={() => { tick(); setColor(c.value); }}
            style={[styles.swatch, { backgroundColor: c.fill }]}>{color === c.value ? <Icon name="check" size={18} color="#FFFFFF" /> : null}</Press>
        ))}
      </View>
      <Button small label="Save tag" disabled={!name.trim()} onPress={() => void onSave(name.trim(), color)} />
      {onDelete ? <Button small kind="danger" label="Delete tag" onPress={onDelete} /> : null}
    </Card>
  );
}

/** Rename, recolour or delete the tags. */
export function TagsSheet({ onClose }: { onClose: () => void }) {
  const styles = useStyles();
  const accent = useAccent();
  const { relationshipId, partner, couple } = useCouple();
  const { mode } = useLook();
  const { act } = useAction();
  const tags = useEventTags().data ?? [];
  const [open, setOpen] = useState<string | null>(tags.length ? null : 'new');
  return (
    <Sheet title="Your tags" onClose={onClose}>
      {tags.map((t) => (open === t.id ? (
        <TagForm key={t.id} tag={t} onSave={async (name, color) => { if (await act(() => updateTag({ id: t.id, name, color }))) setOpen(null); }}
          onDelete={() => confirm(`Delete ${t.name}?`, 'Its events stay in the calendar, without a tag.', 'Delete', () => void act(() => deleteTag(t.id)))} />
      ) : (
        <View key={t.id} style={styles.line}>
          <View style={[styles.dot, { backgroundColor: fillOf(t.color, mode), borderColor: fillOf(t.color, mode) }]} />
          <T style={{ flex: 1 }}>{t.name}</T>
          <IconButton name="edit-2" label={`Edit ${t.name}`} onPress={() => setOpen(t.id)} color={accent.strong} />
        </View>
      )))}
      {open === 'new' ? <TagForm onSave={async (name, color) => { if (await act(() => addTag(relationshipId, name, color))) setOpen(null); }} />
        : <Button kind="soft" icon="plus" label="New tag" onPress={() => setOpen('new')} />}
      {partner ? <T kind="small">{couple ? 'You both see the same tags.' : 'New tags here are for what you share. A tag you make while adding an event of your own stays yours.'}</T> : null}
    </Sheet>
  );
}

const useStyles = themed((colors) => ({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: space.m, borderRadius: radius.pill, borderWidth: 1.5 },
  plain: { borderColor: colors.line, backgroundColor: colors.surface },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  swatch: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.m },
}));
