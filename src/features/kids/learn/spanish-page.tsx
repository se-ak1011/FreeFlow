import { useEffect, useEffectEvent, useState } from 'react';
import { View } from 'react-native';
import { tick } from '@/lib/haptics';
import { Press } from '@/components/motion';
import { Cell } from '@/components/organic';
import { Pic } from '../glyph';
import { Honeycomb, Pill, Pills, useRoom } from '../honeycomb';
import { KidContext, useKid } from '../kid';
import { Word } from '../letters';
import { Dots, Finished, Middle, Tick, useRounds, useThen, wellDone, yes, type Log } from '../rounds';
import { useSay } from '../sound';
import type { Words } from '../words';
import { among, Ask } from './bike-games';
import { Bike } from './bike';
import { lessons, steps, type Card, type Lesson } from './spanish';

const only = (es: string): Words => ({ en: es, es });
/** What a card shows: a bike in a colour, that many dots, or a picture. */
function Face({ card, lesson, size }: { card: Card; lesson: Lesson; size: number }) {
  const { colours } = useKid();
  const color = colours.c[lesson.colour];
  if (card.fill) return <Bike type="naked" width={size * 1.55} paint={card.fill} />;
  if (card.count) return <View style={{ width: size * 1.62, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: size * 0.08 }}>{Array.from({ length: card.count }, (_, i) => <View key={i} style={{ width: size * 0.25, height: size * 0.25, borderRadius: size * 0.125, backgroundColor: color }} />)}</View>;
  return <Pic name={card.glyph!} size={size} color={color} />;
}

/** A section where everything is in Spanish, whatever the rest of the space speaks. */
export function Spanish({ open, onOpen, log }: { open: string | null; onOpen: (open: string) => void; log: Log }) {
  const kid = useKid();
  const { width, height } = useRoom();
  const [id, at] = (open ?? '').split('/');
  const lesson = lessons.find((l) => l.id === id);
  const step = steps.find((s) => s.id === at)?.id ?? 'escucha';
  return (
    <KidContext value={{ ...kid, language: 'es' }}>
      {lesson ? (
        <View style={{ flexGrow: 1, gap: 18 }}>
          <Pills label="Pasos">{steps.map((s) => <Pill key={s.id} tab words={only(s.name)} glyph={s.glyph} colour={lesson.colour} on={s.id === step} onPress={() => onOpen(`${lesson.id}/${s.id}`)} />)}</Pills>
          {step === 'escucha' ? <Listen lesson={lesson} /> : step === 'busca' ? <Seek key={lesson.id} lesson={lesson} log={log} onStop={() => onOpen(`${lesson.id}/dilo`)} /> : <SayIt key={lesson.id} lesson={lesson} log={log} />}
        </View>
      ) : <Honeycomb width={width} height={height} least={150} items={lessons.map((l) => ({ id: l.id, words: only(l.name), glyph: l.glyph, colour: l.colour, onPress: () => onOpen(`${l.id}/escucha`) }))} />}
    </KidContext>
  );
}

function Listen({ lesson }: { lesson: Lesson }) {
  const { tell } = useSay();
  const { width, height } = useRoom();
  const [heard, setHeard] = useState<string | null>(null);
  return <Honeycomb width={width} height={height - 90} least={118} most={230} items={lesson.cards.map((c) => ({ id: c.es, words: only(c.es), colour: lesson.colour, on: heard === c.es, draw: (s) => <Face card={c} lesson={lesson} size={s * 0.42} />, onPress: () => { setHeard(c.es); tell(only(c.es)); } }))} />;
}

function Seek({ lesson, log, onStop }: { lesson: Lesson; log: Log; onStop: () => void }) {
  const { tell } = useSay();
  const { width, height } = useRoom();
  const [played, setPlayed] = useState(0);
  const game = useRounds((score) => log('learn', `Español: ${lesson.name}`, score, 5));
  const [{ asked, options }, setRound] = useState(() => among(lesson.cards, 3));
  const [missed, setMissed] = useState<string[]>([]);
  const [hint, setHint] = useState<Words>();
  useThen(game.right, () => { game.next(); setMissed([]); setHint(undefined); setRound(among(lesson.cards, 3, asked)); });
  if (game.finished) return <Finished onAgain={() => { setPlayed(played + 1); game.again(); }} onStop={onStop} />;
  const choose = (c: Card) => {
    if (game.right) return;
    if (c === asked) { game.win(); setHint(wellDone); tell(yes); return; }
    game.slip();
    setMissed([...missed, c.es]); setHint(only(c.es)); tell(only(c.es));
  };
  return (
    <Middle gap={14}>
      <Dots round={game.round} />
      <Ask key={`${played} ${game.round}`} words={only(lesson.ask(asked.es))} extra={hint} />
      <Honeycomb width={width} height={Math.max(260, height - 260)} least={150} most={260} items={options.map((c) => ({ id: c.es, label: c.es, colour: lesson.colour, draw: (s) => <Face card={c} lesson={lesson} size={s * 0.5} />, on: game.right && c === asked, faded: missed.includes(c.es), disabled: missed.includes(c.es), onPress: () => choose(c) }))} />
    </Middle>
  );
}

/** Hearing it, then saying it out loud. Nobody listens in and nobody marks it. */
function SayIt({ lesson, log }: { lesson: Lesson; log: Log }) {
  const { colours } = useKid();
  const { say, tell } = useSay();
  const { width, height } = useRoom();
  const [at, setAt] = useState(0);
  const card = lesson.cards[at];
  const read = useEffectEvent(() => { if (card) say(only(card.es)); });
  useEffect(() => { read(); }, [at]);
  if (!card) return <Middle><Tick /><Word words={wellDone} size={32} align="center" header /><Pill words={only('Otra vez')} glyph="again" onPress={() => setAt(0)} /></Middle>;
  const size = Math.min(320, width * 0.72, height * 0.48);
  return (
    <Middle gap={16}>
      <Press accessibilityRole="button" accessibilityLabel={`Escucha: ${card.es}`} onPress={() => { tick(); tell(only(card.es)); }}>
        <Cell width={size} fill={colours.cell} line={colours.c[lesson.colour]} shadow={colours.c[lesson.colour]}><View style={{ alignItems: 'center', gap: size * 0.06, paddingHorizontal: size * 0.08 }}><Face card={card} lesson={lesson} size={size * 0.4} /><Word words={only(card.es)} size={size * 0.11} align="center" /></View></Cell>
      </Press>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Pic name="mic" size={36} color={colours.c[1]} /><Word words={only('Ahora tú')} size={24} /></View>
      <Pills>
        <Pill words={only('Escucha')} glyph="speaker" colour={2} onPress={() => tell(only(card.es))} />
        <Pill words={only('Siguiente')} glyph="next" colour={1} on onPress={() => { if (at === lesson.cards.length - 1) log('learn', `Español: ${lesson.name}, said out loud`); setAt(at + 1); }} />
      </Pills>
    </Middle>
  );
}
