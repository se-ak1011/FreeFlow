import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { NewDot, useUrgency } from '@/components/badge';
import { Few } from '@/components/board';
import { useColors } from '@/components/look';
import { Moving, Press } from '@/components/motion';
import { Button, Card, Icon, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { EventSheet } from '@/features/calendar/sheets';
import { NoteSheet, PastTaskSheet, TaskSheet } from '@/features/home/parts';
import { Surprise } from '@/features/home/surprise';
import { SuggestionSheet } from '@/features/us/suggestions';
import { Sheet } from '@/components/forms';
import { QuickNoteSheet } from '@/features/notes/quick-note';
import type { NoteValues } from '@/features/notes/api';
import { stampLabel } from '@/lib/dates';
import { space } from '@/theme';
import { useMarkSeen, useNews } from './api';
import type { News } from './news';

/** At the top of Home, and only while there is something: what your partner did or added since you last looked. */
export function NewsCard() {
  const news = useNews();
  const seen = useMarkSeen();
  const { partnerName } = useCouple();
  const [open, setOpen] = useState<News | null>(null);
  if (!news.length && !open) return null;
  return (
    <>
      {news.length ? (
        <Card style={{ padding: space.m, gap: space.s }}>
          <View style={styles.line}>
            <T kind="heading" size={19} style={{ flex: 1 }}>New from {partnerName}</T>
            <Button small kind="plain" label="Seen it all" onPress={() => void seen(news.map((n) => n.id))} />
          </View>
          <Few items={news} max={3}>{(n) => <NewsLine key={n.id} news={n} onPress={() => { if (n.open.kind !== 'surprise') void seen([n.id]); setOpen(n); }} />}</Few>
        </Card>
      ) : null}
      {open ? <Opened news={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function NewsLine({ news, onPress }: { news: News; onPress: () => void }) {
  const colors = useColors();
  const look = useUrgency();
  const tag = news.urgency ? look(news.urgency) : null;
  return (
    <Moving>
      <Press accessibilityRole="button" accessibilityLabel={`${tag ? `${tag.label}: ` : 'New: '}${news.title}. ${news.detail}`} onPress={onPress} style={[styles.item, tag && { backgroundColor: tag.soft }]}>
        <View style={styles.mark}>{tag ? <Icon name={tag.icon} size={20} color={tag.strong} /> : <NewDot />}</View>
        <View style={{ flex: 1 }}>
          <T kind="label" size={14.5} numberOfLines={2}>{news.title}</T>
          <T kind="small" size={13} numberOfLines={2} color={tag ? colors.ink : undefined}>{news.detail}</T>
          <T kind="small" size={12}>{stampLabel(news.at)}</T>
        </View>
        <Icon name="chevron-right" size={16} color={colors.muted} />
      </Press>
    </Moving>
  );
}

function Opened({ news: { open }, onClose }: { news: News; onClose: () => void }) {
  if (open.kind === 'past') return <PastTaskSheet task={open.task} onClose={onClose} />;
  if (open.kind === 'task') return <TaskSheet initial={open.task} onClose={onClose} />;
  if (open.kind === 'reminder') return <NoteSheet initial={open.note} onClose={onClose} />;
  if (open.kind === 'event') return <EventSheet initial={open.event} onClose={onClose} />;
  if (open.kind === 'suggestion') return <SuggestionSheet suggestion={open.suggestion} onClose={onClose} />;
  if (open.kind === 'surprise') return <Sheet title="A surprise for you" onClose={onClose}><Surprise reward={open.reward} onClose={onClose} /></Sheet>;
  return <OpenedNote start={{ id: open.note.id, body: open.note.body, voice: open.note.voice_path, shared: true }} onClose={onClose} />;
}

function OpenedNote({ start, onClose }: { start: NoteValues; onClose: () => void }) {
  const [note, setNote] = useState(start);
  return <QuickNoteSheet note={note} canHide={false} onChange={setNote} onClose={onClose} onSaved={onClose} />;
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.s, padding: space.s, borderRadius: 14 },
  mark: { width: 24, alignItems: 'center' },
});
