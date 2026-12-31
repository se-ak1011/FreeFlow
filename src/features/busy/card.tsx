import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Avatar } from '@/components/account-button';
import { Chips, Field, Sheet } from '@/components/forms';
import { themed, useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Button, Card, Icon, T, useAccent, type IconName } from '@/components/ui';
import { useMine, useSettings } from '@/features/account/session';
import { useAsk } from '@/features/clock/allowed';
import { startTimer, useClock, useNow } from '@/features/clock/store';
import { useOpenTasks } from '@/features/dashboard/data';
import { useRoutine } from '@/features/day/api';
import { useToday } from '@/features/energy/api';
import { isLow } from '@/features/energy/plan';
import { useAbout } from '@/features/profile/api';
import { success, tick } from '@/lib/haptics';
import type { Activity } from '@/lib/types';
import { radius, space } from '@/theme';
import { dullKey, forgotten, howLong, sinceUntil } from './busy';
import { ideaAt, ideasFor, withGames } from './ideas';
import { useBusy } from './provider';

const minute = 60_000;

/** What the other one is doing right now, if they said so. What you do yourself is in the middle of Home already. */
export function BusyCard() {
  const { theirs } = useBusy();
  return theirs ? <Theirs activity={theirs} /> : null;
}

/** What you are doing yourself, for who wants more than to stop. */
export function BusySheet({ activity, onClose }: { activity: Activity; onClose: () => void }) {
  return <Sheet title="Right now" onClose={onClose}><Mine activity={activity} onClose={onClose} /></Sheet>;
}

function Theirs({ activity }: { activity: Activity }) {
  const { partner } = useMine();
  const now = useNow(false);
  const accent = useAccent();
  return (
    <Card tint style={{ padding: space.m }}>
      <View accessible style={{ flexDirection: 'row', gap: space.m, alignItems: 'center' }}>
        <Avatar id={activity.person_id} size={42} ring={accent.strong} />
        <View style={{ flex: 1 }}>
          <T kind="label" numberOfLines={2}>{`${partner!.display_name} is busy: ${activity.title}`}</T>
          <T kind="small">{sinceUntil(activity, now)}</T>
        </View>
      </View>
    </Card>
  );
}

function Mine({ activity, onClose }: { activity: Activity; onClose: () => void }) {
  const styles = useStyles();
  const accent = useAccent();
  const { partner } = useMine();
  const { settings, change } = useSettings();
  const { stop, working } = useBusy();
  // What someone keeps to themselves isn't told, not even while they do it.
  const [tasks, routine] = [useOpenTasks().data ?? [], useRoutine().data ?? []];
  const kept = [...tasks, ...routine].some((t) => t.id === activity.item_id && t.private_to);
  const now = useNow(false);
  const ask = useAsk();
  const ringing = useClock().timers.some((t) => t.label === activity.title);
  const [choosing, setChoosing] = useState(false);
  const key = dullKey(activity);
  const dull = settings.style.dull ?? [];
  const bored = dull.includes(key);
  const enjoy = () => { tick(); void change({ style: { ...settings.style, dull: bored ? dull.filter((d) => d !== key) : [...dull, key].slice(-200) } }); };
  const chip = (icon: IconName, label: string, on: boolean, onPress: () => void, role: 'button' | 'checkbox') => (
    <Press accessibilityRole={role} accessibilityLabel={label} accessibilityState={role === 'checkbox' ? { checked: on } : { expanded: on }} aria-checked={role === 'checkbox' ? on : undefined} onPress={onPress}
      style={[styles.chip, { borderColor: accent.soft }, on && { backgroundColor: accent.soft, borderColor: accent.strong }]}><Icon name={icon} size={15} color={accent.strong} /><T kind="small" size={13} strong color={accent.strong}>{label}</T></Press>
  );
  return (
    <Card style={{ gap: space.m }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <View style={{ flex: 1 }}>
          <T kind="heading" size={19} numberOfLines={2}>{activity.title}</T>
          <T kind="small">{`${sinceUntil(activity, now).split(',')[0]}, ${howLong(activity, now)}${partner && !kept ? `. ${partner.display_name} can see it` : ''}`}</T>
        </View>
        <Button small icon="square" label="End" name={`End ${activity.title}`} busy={working} onPress={stop} />
      </View>
      {forgotten(activity, now) ? <T kind="small" strong color={accent.strong}>Still at it? If not, press End.</T> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
        {chip('meh', 'I don’t enjoy this', bored, enjoy, 'checkbox')}
        {ringing ? null : chip('bell', 'Ring me', choosing, () => { tick(); setChoosing(!choosing); }, 'button')}
      </View>
      {choosing && !ringing ? <Chips label="In how many minutes?" options={[5, 10, 15, 30, 45, 60].map((value) => ({ value, label: String(value) }))} value={0} onChange={(m) => { success(); setChoosing(false); void startTimer(m * minute, activity.title).then(() => ask('timer')); }} /> : null}
      {bored ? <Meanwhile onClose={onClose} /> : null}
    </Card>
  );
}

/** Something nice to do at the same time, or while they wait. */
function Meanwhile({ onClose }: { onClose: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const accent = useAccent();
  const { me } = useMine();
  const about = useAbout(me.id);
  const ideas = withGames(ideasFor(about, isLow(useToday())));
  const [seed] = useState(() => Math.floor(Math.random() * 1000));
  const [turn, setTurn] = useState(0);
  const [told, setTold] = useState(false);
  const idea = ideaAt(ideas, seed, turn);
  return (
    <View style={[styles.idea, { backgroundColor: accent.soft }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name={idea.answer ? 'help-circle' : idea.game ? 'grid' : 'coffee'} size={15} color={accent.strong} /><T kind="small" size={13} strong color={accent.strong}>{idea.answer ? 'A puzzle meanwhile' : idea.game ? 'A game while you wait, or afterwards' : 'Something nicer meanwhile'}</T></View>
      <T color={colors.ink} accessibilityLiveRegion="polite">{idea.text}</T>
      {idea.answer && told ? <T kind="label">{idea.answer}</T> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
        {idea.answer && !told ? <Button small label="Show the answer" onPress={() => { tick(); setTold(true); }} /> : null}
        {idea.game ? <Button small icon="play" label="Play" name={`Play: ${idea.text}`} onPress={() => { tick(); onClose(); router.push({ pathname: '/games/[game]', params: { game: idea.game! } }); }} /> : null}
        <Button small kind="plain" icon="shuffle" label="Another one" onPress={() => { tick(); setTold(false); setTurn(turn + 1); }} />
        {about?.breaks.length ? null : <Button small kind="plain" label="Choose what you like" onPress={() => { onClose(); router.push('/about'); }} />}
      </View>
    </View>
  );
}

/** For what isn't planned anywhere. */
export function FreeSheet({ onClose }: { onClose: () => void }) {
  const { partner } = useMine();
  const { start } = useBusy();
  const [title, setTitle] = useState('');
  const [minutes, setMinutes] = useState(0);
  return (
    <Sheet title="What are you doing?" onClose={onClose}>
      <Field label="I’m busy with" value={title} onChangeText={setTitle} maxLength={200} autoFocus placeholder="A call with the bank" />
      <Chips label="For about how long?" options={[{ value: 0, label: 'No idea' }, { value: 15, label: '15 min' }, { value: 30, label: '30 min' }, { value: 60, label: '1 hour' }, { value: 120, label: '2 hours' }]} value={minutes} onChange={setMinutes} />
      <Button icon="play" label="Start the timer" disabled={!title.trim()} onPress={() => { onClose(); start({ kind: 'free', item_id: null, title: title.trim(), minutes: minutes || undefined }); }} />
      {partner ? <T kind="small">{`${partner.display_name} sees this until you press End.`}</T> : null}
    </Sheet>
  );
}

const useStyles = themed(() => ({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 38, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1.5 },
  idea: { gap: space.s, padding: space.m, borderRadius: 14 },
}));
