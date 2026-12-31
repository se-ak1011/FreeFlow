import { useState } from 'react';
import { View } from 'react-native';
import { Press } from '@/components/motion';
import { tick } from '@/lib/haptics';
import { Pic } from '../glyph';
import { faint, Pill, Pills, useRoom } from '../honeycomb';
import { useKid } from '../kid';
import { Speaker, Word } from '../letters';
import { useSay } from '../sound';
import { w, type Words } from '../words';
import { Bike } from './bike';
import { bikeTypes, type BikeType } from './bike-art';
import { bikes, compare, farthest, partWords, traitGlyphs, type Part, type Trait } from './bikes';
import { RealPhoto } from './real-photo';

export const bikeViews = ['look', 'compare', 'colour'] as const;
export type BikeView = (typeof bikeViews)[number];
const tabs = { look: { words: w('Look', 'Mirar'), glyph: 'eye' }, compare: { words: w('Compare', 'Comparar'), glyph: 'compare' }, colour: { words: w('Colour', 'Colorear'), glyph: 'brush' } } as const;

export const BikeTabs = ({ type, view, onView }: { type: BikeType; view: BikeView; onView: (view: BikeView) => void }) => (
  <Pills label="What to do">{bikeViews.map((v) => <Pill key={v} tab words={tabs[v].words} glyph={tabs[v].glyph} colour={bikes[type].colour} on={v === view} onPress={() => onView(v)} />)}</Pills>
);

/** One type: what it is for, and what its parts are called. */
export function LookAt({ type }: { type: BikeType }) {
  const { colours } = useKid();
  const { tell } = useSay();
  const { width, height, wide } = useRoom();
  const { colour, facts, parts } = bikes[type];
  const color = colours.c[colour];
  const names = Object.keys(parts) as Part[];
  const [part, setPart] = useState<Part | null>(null);
  const drawn = wide ? Math.min(width * 0.6, (height - 200) / 0.6) : width;
  const choose = (p: Part) => { setPart(p); tell(partWords[p]); };
  return (
    <View style={{ gap: 18 }}>
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'center', justifyContent: 'center', gap: wide ? 32 : 12 }}>
        <View style={{ width: drawn }}>
          <Bike type={type} width={drawn} colour={colour} dots={names.map((n) => parts[n]!)} chosen={part ? names.indexOf(part) : undefined} />
          {names.map((n) => {
            const [x, y] = parts[n]!;
            return <Press key={n} accessibilityRole="button" accessibilityLabel={partWords[n].en} accessibilityState={{ selected: n === part }} onPress={() => { tick(); choose(n); }} style={{ position: 'absolute', left: (x / 400) * drawn - 24, top: (y / 400) * drawn - 24, width: 48, height: 48 }} />;
          })}
          {/* Its place is kept, so that nothing jumps when a part is chosen. */}
          <View accessibilityLiveRegion="polite" style={{ minHeight: 62, alignItems: 'center', justifyContent: 'center' }}>
            {part ? <Word words={partWords[part]} size={26} align="center" /> : <Word words={w('Tap a dot', 'Toca un punto')} size={19} color={colours.soft} align="center" />}
          </View>
          {/* Last, so that the words above don't catch its taps. */}
          <View style={{ position: 'absolute', right: 0, bottom: -10 }}><RealPhoto about={`motorbikes/${type}`} size={Math.max(92, drawn * 0.2)} /></View>
        </View>
        <View style={{ gap: 14, flexShrink: 1, alignSelf: wide ? 'center' : 'stretch' }}>
          {facts.map((f) => (
            <Press key={f.words.en} accessibilityRole="button" accessibilityLabel={`Say: ${f.words.en}`} onPress={() => { tick(); tell(f.words); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 }}>
              <View style={{ width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: color }}><Pic name={f.glyph} size={27} color={colours.cell} /></View>
              <View style={{ flex: wide ? undefined : 1, flexShrink: 1 }}><Word words={f.words} size={20} /></View>
            </Press>
          ))}
        </View>
      </View>
    </View>
  );
}

function Side({ type, trait, mark }: { type: BikeType; trait: Trait; mark?: boolean }) {
  const { colours } = useKid();
  const { tell } = useSay();
  const words: Words = bikes[type].traits[trait];
  const color = colours.c[bikes[type].colour];
  return (
    <Press accessibilityRole="button" accessibilityLabel={`Say: ${words.en}`} onPress={() => { tick(); tell(words); }}
      style={{ flex: 1, minHeight: 66, justifyContent: 'center', paddingVertical: 9, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colours.cell, borderWidth: 1.5, borderColor: mark ? faint(color, 0.8) : 'transparent' }}><Word words={words} size={18} /></Press>
  );
}

/** Two next to each other, and what is not the same. */
export function Compare({ type }: { type: BikeType }) {
  const { colours } = useKid();
  const { width, wide } = useRoom();
  const [other, setOther] = useState(() => farthest(type));
  const all = bikeTypes.filter((b) => b !== type);
  const { different, same } = compare(type, other);
  const each = Math.min((Math.min(width, 940) - 16) / 2, wide ? 340 : 400);
  return (
    <View style={{ gap: 16, width: '100%', maxWidth: 940, alignSelf: 'center' }}>
      <View style={{ flexDirection: 'row', gap: 16 }}>
        {[type, other].map((b) => <View key={b} style={{ flex: 1, alignItems: 'center', gap: 4 }}><Bike type={b} width={each} colour={bikes[b].colour} /><Word words={bikes[b].name} size={21} align="center" /></View>)}
      </View>
      <View style={{ alignItems: 'center' }}><Pill words={w('Another one', 'Otra')} glyph="again" colour={2} onPress={() => setOther(all[(all.indexOf(other) + 1) % all.length])} /></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 }}><Word words={w('What is different?', '¿Qué es diferente?')} size={23} align="center" header /><Speaker words={w('What is different?', '¿Qué es diferente?')} size={46} label="Say the question" /></View>
      {different.map((t) => (
        <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Side type={type} trait={t} mark /><Pic name={traitGlyphs[t]} size={30} color={colours.soft} /><Side type={other} trait={t} mark /></View>
      ))}
      {same.length ? <Word words={w('What is the same?', '¿Qué es igual?')} size={20} align="center" header /> : null}
      {same.map((t) => <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Pic name={traitGlyphs[t]} size={30} color={colours.soft} /><Side type={type} trait={t} /></View>)}
    </View>
  );
}
