import { View } from 'react-native';
import { useState } from 'react';
import { success } from '@/lib/haptics';
import { Cell } from '@/components/organic';
import { Pic } from '../glyph';
import { Honeycomb, Pill, useRoom } from '../honeycomb';
import { useKid } from '../kid';
import { Speaker, Word } from '../letters';
import { Middle, Tick, wellDone, type Log } from '../rounds';
import { useSay } from '../sound';
import { w } from '../words';
import { realThings } from './real';

/** Something to do with real things. The screen only says what, and hears that it was done. */
export function Real({ open, onOpen, log }: { open: string | null; onOpen: (open: string | null) => void; log: Log }) {
  const { colours } = useKid();
  const { say } = useSay();
  const { width, height } = useRoom();
  const [done, setDone] = useState<string | null>(null);
  const thing = realThings.find((r) => r.id === open);
  if (!thing) return <Honeycomb width={width} height={height} least={150} items={realThings.map((r) => ({ id: r.id, words: r.words, glyph: r.glyph, colour: r.colour, onPress: () => { setDone(null); say(r.words); onOpen(r.id); } }))} />;
  if (done === thing.id) return <Middle><Tick /><Word words={wellDone} size={32} align="center" header /><Pill words={w('Something else', 'Otra cosa')} colour={2} onPress={() => onOpen(null)} /></Middle>;
  const color = colours.c[thing.colour];
  const both = w(`${thing.words.en}. ${thing.more.en}`, `${thing.words.es}. ${thing.more.es}`);
  return (
    <Middle>
      <Cell width={Math.min(280, width * 0.66, height * 0.42)} fill={colours.cell} line={color} shadow={color}><Pic name={thing.glyph} size={Math.min(140, width * 0.32)} color={color} /></Cell>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Speaker words={both} label={`Say: ${thing.words.en}`} /><View style={{ flexShrink: 1 }}><Word words={thing.words} size={28} header /></View></View>
      <Word words={thing.more} size={20} align="center" />
      <Pill words={w('I did it', 'Ya lo he hecho')} glyph="check" on onPress={() => { success(); say(wellDone); setDone(thing.id); log('learn', `For real: ${thing.words.en}`); }} />
    </Middle>
  );
}
