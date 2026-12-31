import { Image } from 'expo-image';
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { Chips, Field, Group, Segments, Sheet, SwitchRow } from '@/components/forms';
import { Press } from '@/components/motion';
import { Thumb, Thumbs } from '@/components/thumbs';
import { Button, Card, Empty, Icon, IconButton, List, Row, Screen, T, useAccent } from '@/components/ui';
import { checkProof, ChoosePin } from '@/features/account/proof';
import { useMine, useSession } from '@/features/account/session';
import { ages, backdrops, coloursOf } from '@/features/kids/ages';
import { animals, faceOf } from '@/features/kids/animals';
import { addFile, chooseFiles, deleteChild, removeItem, renameItem, saveChild, useChildren, useKidItems, useKidProgress } from '@/features/kids/api';
import { bikeTypes } from '@/features/kids/learn/bike-art';
import { bikes } from '@/features/kids/learn/bikes';
import { realPictures } from '@/features/kids/learn/real-pictures';
import { useKidMode } from '@/features/kids/mode';
import { ChildPoints, Jobs } from '@/features/kids/rewards';
import { TabletSheet } from '@/features/kids/tablet';
import { kidsPin, useStartKids, week } from '@/features/kids/start';
import { summarize } from '@/features/kids/summary';
import { useAction } from '@/lib/data';
import { stampLabel, today } from '@/lib/dates';
import { confirm, notify } from '@/lib/dialogs';
import { tick } from '@/lib/haptics';
import { pickPhoto, usePhoto } from '@/lib/photos';
import { languages } from '@/features/kids/words';
import type { Child, KidItem, KidProgress } from '@/lib/types';
import { radius, space } from '@/theme';

type ChildDraft = Omit<Child, 'id'> & { id?: string };

/** For parents: who the kids are, what they can see, and what they did. */
export default function Kids() {
  const { relationshipId, partner } = useMine();
  const loads = [useChildren(), useKidItems(), useKidProgress()] as const;
  const [children, items, progress] = [loads[0].data ?? [], loads[1].data ?? [], loads[2].data ?? []];
  const { session } = useSession();
  const { hasPin, setPin } = useKidMode();
  const { start, sheet } = useStartKids();
  const [child, setChild] = useState<ChildDraft | null>(null);
  const [reading, setReading] = useState<Child | null>(null);
  const [tablet, setTablet] = useState<Child | null>(null);
  const [newPin, setNewPin] = useState(false);
  if (!relationshipId) return <Redirect href="/account" />;
  return (
    <Screen title="Kids" audience={partner ? `You and ${partner.display_name} set this up together` : 'You set this up'} loads={[...loads]}>
      {children.map((c) => (
        <Card key={c.id} style={{ gap: space.m }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
            <T size={44} aria-hidden style={{ lineHeight: 56 }}>{faceOf(c.animal)}</T>
            <View style={{ flex: 1 }}><T kind="heading">{c.name}</T><T kind="small">{week(c, progress)}</T></View>
            <IconButton name="edit-2" label={`Edit ${c.name}`} onPress={() => setChild(c)} />
          </View>
          <Button icon="play" label="Hand over the phone" onPress={() => start(c.id)} />
          <ChildPoints child={c} relationshipId={relationshipId} />
          <Button kind="soft" icon="tablet" label="Their own tablet" onPress={() => setTablet(c)} />
          <Button kind="soft" icon="bar-chart-2" label="How it’s going" onPress={() => setReading(c)} />
        </Card>
      ))}
      {children.length ? null : (
        <Card>
          <T kind="heading">A safe corner of the app</T>
          <T>Things to learn in English and Spanish, games, colouring, and your own videos and photos. No login, no adverts, no links, and nothing of yours: the only way out is your PIN.</T>
        </Card>
      )}
      <Button kind={children.length ? 'soft' : 'solid'} icon="plus" label="Add a child" onPress={() => setChild({ name: '', animal: 'fox', letters: 'plain', age: 'little', backdrop: 'field', sounds: false, language: 'both' })} />
      {children.length ? <List><Row icon="repeat" title="What comes back every day" detail="Meals, teeth and bedtime. Their space tells them when it’s nearly time." href="/routine" /></List> : null}
      {children.length ? <Jobs items={children} relationshipId={relationshipId} /> : null}
      {children.length ? <Media items={items.filter((i) => !i.about)} /> : null}
      {children.length ? <RealPhotos items={items} /> : null}
      {children.length ? (
        <Group title="The lock" note="The PIN locks Free-Flow. To keep the phone itself on Free-Flow too, use App pinning on Android or Guided Access on iPhone.">
          <List><Row icon="lock" title={hasPin ? 'Change the PIN' : 'Choose a PIN'} detail="For this phone only" onPress={() => setNewPin(true)} /></List>
        </Group>
      ) : null}
      {children.length ? <T kind="small">Some pictures in their space: game-icons.net by Lorc, Delapouite and others (CC BY 3.0), and Phosphor Icons.</T> : null}
      {sheet}
      {tablet ? <TabletSheet child={tablet} onClose={() => setTablet(null)} /> : null}
      {newPin ? (
        <ChoosePin about={kidsPin} onClose={() => setNewPin(false)}
          onDone={async (pin, proof) => { await checkProof(session!.user.email!, proof); await setPin(pin); setNewPin(false); }} />
      ) : null}
      {child ? <ChildSheet start={child} relationshipId={relationshipId} onClose={() => setChild(null)} /> : null}
      {reading ? <ProgressSheet child={reading} progress={progress} onClose={() => setReading(null)} /> : null}
    </Screen>
  );
}

function ChildSheet({ start, relationshipId, onClose }: { start: ChildDraft; relationshipId: string; onClose: () => void }) {
  const [child, setChild] = useState(start);
  const { act, busy } = useAction();
  const save = async () => { if (await act(() => saveChild(relationshipId, { ...child, name: child.name.trim() }))) onClose(); };
  return (
    <Sheet title={start.id ? 'Edit profile' : 'Add a child'} onClose={onClose}>
      <Field label="Name or nickname" value={child.name} onChangeText={(name) => setChild({ ...child, name })} maxLength={40} autoFocus={!start.id} />
      <Chips label="Their animal" options={animals.map((a) => ({ value: a.value, label: `${a.face} ${a.label}` }))} value={child.animal} onChange={(animal) => setChild({ ...child, animal })} />
      <View style={{ gap: space.s }}>
        <Segments label="How old?" options={ages} value={child.age} onChange={(age) => setChild({ ...child, age })} />
        <T kind="small">{ages.find((a) => a.value === child.age)?.about}</T>
      </View>
      <BackdropPicker value={child.backdrop} onChange={(backdrop) => setChild({ ...child, backdrop })} />
      <View style={{ gap: space.s }}>
        <Segments label="Languages" options={languages} value={child.language} onChange={(language) => setChild({ ...child, language })} />
        <T kind="small">The Español section is always only in Spanish.</T>
      </View>
      <SwitchRow title="Talk by itself" detail="Off: it only talks when a word or a loudspeaker is tapped. Videos keep their own sound." icon="volume-2" on={child.sounds} onChange={(sounds) => setChild({ ...child, sounds })} />
      <Button label="Save" busy={busy} disabled={!child.name.trim()} onPress={() => void save()} />
      {start.id ? <Button kind="danger" label="Remove profile" onPress={() => confirm(`Remove ${start.name}’s profile?`, 'What they did in the games is removed too. The videos and photos stay.', 'Remove', async () => { if (await act(() => deleteChild(start.id!))) onClose(); })} /> : null}
    </Sheet>
  );
}

function BackdropPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const accent = useAccent();
  const kept = backdrops.find((b) => b.value === value)?.value ?? backdrops[0].value;
  return (
    <View style={{ gap: space.s }}>
      <T kind="label">What it looks like</T>
      <View accessibilityRole="radiogroup" accessibilityLabel="What it looks like" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
        {backdrops.map((b) => {
          const on = b.value === kept;
          // The one that changes at night shows both.
          const halves = b.value === 'evening' ? [coloursOf('field', 0), coloursOf('dusk', 0)] : [b.colours];
          return (
            <Press key={b.value} accessibilityRole="radio" accessibilityLabel={b.label} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); onChange(b.value); }}
              style={{ width: '48%', borderRadius: radius.s, overflow: 'hidden', borderWidth: 3, borderColor: on ? accent.strong : 'transparent' }}>
              <View style={{ flexDirection: 'row' }}>{halves.map((c) => <View key={c.page} style={{ flex: 1, height: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: c.page }}>{c.c.slice(0, 6 / halves.length).map((x) => <View key={x} style={{ width: 13, height: 13, borderRadius: 7, backgroundColor: x }} />)}</View>)}</View>
              <View style={{ paddingVertical: 6, alignItems: 'center', backgroundColor: accent.soft }}><T kind="small" size={13.5} strong={on}>{b.label}</T></View>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

const icons = { coins: 'disc', colouring: 'edit-3', video: 'film', learn: 'book-open' } as const;

function ProgressSheet({ child, progress, onClose }: { child: Child; progress: KidProgress[]; onClose: () => void }) {
  const accent = useAccent();
  const s = summarize(progress, child.id, today());
  const rows = progress.filter((p) => p.child_id === child.id);
  const coins = s.right === null ? null : `${Math.round(s.right * 100)}% of the coins right the first time${s.before === null ? '' : s.right > s.before ? ', better than the week before' : s.right < s.before ? ', a little less than the week before' : ', the same as the week before'}.`;
  return (
    <Sheet title={child.name} onClose={onClose}>
      <T kind="label">The last seven days</T>
      <View style={{ flexDirection: 'row', gap: space.s }}>
        {([['days', s.days], ['learnt', s.learnt], ['coins', s.games], ['pictures', s.coloured], ['videos', s.watched]] as const).map(([label, count]) => (
          <View key={label} accessible accessibilityLabel={`${count} ${label}`} style={{ flex: 1, alignItems: 'center', paddingVertical: space.m, borderRadius: radius.s, backgroundColor: accent.soft }}>
            <T kind="heading" size={24} accessibilityRole="text" color={accent.strong}>{count}</T><T kind="small" size={12.5}>{count === 1 && label !== 'coins' && label.endsWith('s') ? label.slice(0, -1) : label}</T>
          </View>
        ))}
      </View>
      {s.loved.length ? <><T kind="label">What {child.name} comes back to</T><List>{s.loved.map((l) => <Row key={l.what} icon="heart" title={l.what} right={<T kind="small" strong>{l.times} times</T>} />)}</List></> : null}
      {coins ? <T>{coins}</T> : null}
      {rows.length ? (
        <List>{rows.slice(0, 15).map((p) => <Row key={p.id} icon={icons[p.activity]} title={p.detail} detail={stampLabel(p.created_at)} right={p.total ? <T kind="small" strong>{p.score} of {p.total}</T> : undefined} />)}</List>
      ) : <T>Nothing yet. It shows up here once they have played.</T>}
    </Sheet>
  );
}

/** The videos and photos the kids can open. */
function Media({ items }: { items: KidItem[] }) {
  const { me, relationshipId } = useMine();
  const { act } = useAction();
  const [kind, setKind] = useState<KidItem['kind']>('video');
  const [progress, setProgress] = useState<string | null>(null);
  const [editing, setEditing] = useState<KidItem | null>(null);
  const shown = items.filter((i) => i.kind === kind);
  const add = async () => {
    const files = await chooseFiles(kind).catch(() => { notify('Your photos didn’t open. Please try again.'); return null; });
    if (!files?.length) return;
    for (const [i, file] of files.entries()) {
      setProgress(files.length > 1 ? `Adding ${i + 1} of ${files.length}…` : 'Adding…');
      if (!await act(() => addFile(relationshipId, me.id, kind, file, ''))) break;
    }
    setProgress(null);
  };
  return (
    <Group title="What they can see" note="Your own, from this phone. Videos can be up to 50 MB: a minute or two.">
      <Segments name="Videos or photos" options={[{ value: 'video' as KidItem['kind'], label: 'Videos' }, { value: 'photo', label: 'Photos' }]} value={kind} onChange={setKind} />
      {shown.length ? (
        <Thumbs>{(size) => shown.map((i, at) => <Picture key={i.id} size={size} item={i} name={i.title || `${kind === 'video' ? 'Video' : 'Photo'} ${at + 1}`} onPress={() => setEditing(i)} />)}</Thumbs>
      ) : <Empty text={kind === 'video' ? 'No videos yet.' : 'No photos yet.'} />}
      <Button kind="soft" icon="plus" busy={Boolean(progress)} label={progress ?? (kind === 'video' ? 'Add a video' : 'Add photos')} onPress={() => void add()} />
      {editing ? <ItemSheet item={editing} onClose={() => setEditing(null)} /> : null}
    </Group>
  );
}

/** Photos of the real thing, for the circle next to a drawing. */
const realOnes = [...bikeTypes.map((t) => ({ about: `motorbikes/${t}`, name: bikes[t].name.en })), { about: 'moon', name: 'The moon' }];
function RealPhotos({ items }: { items: KidItem[] }) {
  const { me, relationshipId } = useMine();
  const { act, busy } = useAction();
  const [credits, setCredits] = useState(false);
  const add = async (about: string) => {
    const photo = await pickPhoto('library', true).catch(() => { notify('Your photos didn’t open. Please try again.'); return null; });
    if (!photo) return;
    const old = items.filter((i) => i.about === about);
    await act(async () => { await addFile(relationshipId, me.id, 'photo', photo, '', about); for (const i of old) await removeItem(i); });
  };
  return (
    <Group title="The real thing" note="A real photo in a circle next to the drawing. Tap one to use your own instead.">
      <Thumbs>{(size) => realOnes.map(({ about, name }) => {
        const item = items.find((i) => i.about === about);
        return <RealOne key={about} item={item} about={about} name={name} size={size} busy={busy} onPress={() => (item ? confirm(`${name}: another photo?`, 'The one there now is taken away.', 'Choose a photo', () => void add(about)) : void add(about))} />;
      })}</Thumbs>
      <Button small kind="plain" label="Who took these photos" onPress={() => setCredits(true)} />
      {credits ? (
        <Sheet title="Who took these photos" onClose={() => setCredits(false)}>
          <T kind="small">From Wikimedia Commons, cut to fit the circle.</T>
          <List>{realOnes.flatMap(({ about, name }) => { const p = realPictures[about]; return p ? [<Row key={about} title={name} detail={`${p.by}, ${p.licence}`} onPress={() => void Linking.openURL(p.link).catch(() => notify('The link didn’t open. Please try again.'))} />] : []; })}</List>
        </Sheet>
      ) : null}
    </Group>
  );
}
function RealOne({ item, about, name, size, busy, onPress }: { item: KidItem | undefined; about: string; name: string; size: number; busy: boolean; onPress: () => void }) {
  const accent = useAccent();
  const own = usePhoto('kids', item?.path ?? null);
  const source = item ? own : realPictures[about]?.source;
  return (
    <Press accessibilityRole="button" accessibilityLabel={item ? `${name}: change the photo` : `${name}: add a photo`} disabled={busy} onPress={onPress} style={{ width: size, alignItems: 'center', gap: 4 }}>
      <View style={{ width: size * 0.8, height: size * 0.8, borderRadius: size, overflow: 'hidden', backgroundColor: accent.soft, alignItems: 'center', justifyContent: 'center' }}>{source ? <Image source={source} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <Icon name="camera" size={22} color={accent.strong} />}</View>
      <T kind="small" size={12.5} numberOfLines={1}>{name}</T>
    </Press>
  );
}

function Picture({ item, name, size, onPress }: { item: KidItem; name: string; size: number; onPress: () => void }) {
  const accent = useAccent();
  const source = usePhoto('kids', item.kind === 'photo' ? item.path : null);
  if (item.kind === 'photo') return <Thumb size={size} source={source} label={`${name}: change`} onPress={onPress} />;
  return (
    <Press accessibilityRole="button" accessibilityLabel={`${name}: change`} onPress={onPress} style={{ width: size, height: size, borderRadius: radius.s, backgroundColor: accent.soft, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
      <Icon name="film" size={26} color={accent.strong} /><T kind="small" size={12.5} numberOfLines={2} style={{ textAlign: 'center', paddingHorizontal: 4 }}>{name}</T>
    </Press>
  );
}

function ItemSheet({ item, onClose }: { item: KidItem; onClose: () => void }) {
  const [title, setTitle] = useState(item.title);
  const { act, busy } = useAction();
  const run = async (change: () => Promise<unknown>) => { if (await act(change)) onClose(); };
  return (
    <Sheet title={item.kind === 'video' ? 'Video' : 'Photo'} onClose={onClose}>
      <Field label="Name (optional)" placeholder="Bath time song" value={title} onChangeText={setTitle} maxLength={80} />
      <Button label="Save" busy={busy} onPress={() => void run(() => renameItem(item.id, title.trim()))} />
      <Button kind="danger" label="Remove" onPress={() => confirm('Remove this?', 'The kids can’t open it any more. It stays in your phone’s own photos.', 'Remove', () => void run(() => removeItem(item)))} />
    </Sheet>
  );
}
