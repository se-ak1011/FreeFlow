import { useEffect, useEffectEvent, useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import { tick } from '@/lib/haptics';
import { Honeycomb, useRoom } from '../honeycomb';
import { useKid } from '../kid';
import { Speaker, Word } from '../letters';
import { Dots, Finished, Middle, useRounds, useThen, wellDone, yes, type GameProps } from '../rounds';
import { useSay } from '../sound';
import { w, type Words } from '../words';
import { Bike } from './bike';
import { bikeTypes, type BikeType } from './bike-art';
import { bikes, partAt, partWords, type Part } from './bikes';

const pick = <V,>(from: readonly V[]) => from[Math.floor(Math.random() * from.length)];
/** One that is asked for, among others. Not the one of last time. */
export function among<V>(all: readonly V[], count: number, last?: V): { asked: V; options: V[] } {
  const asked = pick(all.filter((v) => v !== last));
  const options = [asked];
  while (options.length < Math.min(count, all.length)) { const more = pick(all); if (!options.includes(more)) options.splice(Math.floor(Math.random() * (options.length + 1)), 0, more); }
  return { asked, options };
}

/** The question, which is read out when it is new and again when it is tapped. */
export function Ask({ words, extra }: { words: Words; extra?: Words }) {
  const { say } = useSay();
  const read = useEffectEvent(() => say(words));
  useEffect(() => { read(); }, [words.es]);
  return <View style={{ alignItems: 'center', gap: 6 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Speaker words={words} /><View style={{ flexShrink: 1 }}><Word words={words} size={26} header /></View></View>{/* Its place is kept. */}<View accessibilityLiveRegion="polite" style={{ minHeight: 46, justifyContent: 'center' }}>{extra ? <Word words={extra} size={18} align="center" /> : null}</View></View>;
}
/** With their article in Spanish: they are feminine, but a scooter isn't. */
const called = (type: BikeType): Words => { const { en, es } = bikes[type].name; return w(`the ${en.toLowerCase()}`, `${type === 'scooter' ? 'el' : 'la'} ${es.toLowerCase()}`); };

/** Which of three is it? As a `shadow`, only its shape is shown and the words don't give it away. */
export function FindBike({ shadow, onDone, onAgain, onStop }: GameProps & { shadow?: boolean }) {
  const { tell } = useSay();
  const { colours } = useKid();
  const { width, height } = useRoom();
  const game = useRounds(onDone);
  const [{ asked, options }, setRound] = useState(() => among(bikeTypes, 3));
  const [missed, setMissed] = useState<BikeType[]>([]);
  const [hint, setHint] = useState<Words>();
  useThen(game.right, () => { game.next(); setMissed([]); setHint(undefined); setRound(among(bikeTypes, 3, asked)); });
  if (game.finished) return <Finished onAgain={onAgain} onStop={onStop} />;
  const name = called(asked);
  const choose = (type: BikeType) => {
    if (game.right) return;
    const own = called(type);
    if (type === asked) { game.win(); setHint(shadow ? w(`Yes! It is ${own.en}`, `¡Sí! Es ${own.es}`) : wellDone); tell(shadow ? w(`Yes! It is ${own.en}`, `¡Sí! Es ${own.es}`) : yes); return; }
    game.slip();
    setMissed([...missed, type]);
    const words = w(`That is ${own.en}`, `${type === 'scooter' ? 'Ese' : 'Esa'} es ${own.es}`);
    setHint(words); tell(words);
  };
  const above = shadow ? Math.min(300, width * 0.62, height * 0.4) : 0;
  return (
    <Middle gap={14}>
      <Dots round={game.round} />
      <Ask words={shadow ? w('Whose shadow is this?', '¿De quién es esta sombra?') : w(`Find ${name.en}`, `Busca ${name.es}`)} extra={hint} />
      {shadow ? <View accessible accessibilityLabel="A shadow" style={colours.dark && { padding: 10, borderRadius: 24, backgroundColor: '#8891AC' }}><Bike type={asked} width={above} shadow /></View> : null}
      <Honeycomb width={width} height={Math.max(220, height - 190 - above * 0.6)} least={150} most={shadow ? 220 : 300}
        items={options.map((type) => ({ id: type, label: bikes[type].name.en, colour: bikes[type].colour, draw: (s) => <Bike type={type} width={s * 0.82} colour={bikes[type].colour} />, on: game.right && type === asked, faded: missed.includes(type), disabled: missed.includes(type), onPress: () => choose(type) }))} />
    </Middle>
  );
}

const newPart = (last?: { type: BikeType; part: Part }) => {
  const type = pick(bikeTypes.filter((b) => b !== last?.type));
  return { type, part: pick((Object.keys(bikes[type].parts) as Part[]).filter((p) => p !== last?.part)) };
};
/** Tapping the part of a bike that is asked for. A tap anywhere belongs to the part that is closest. */
export function FindPart({ onDone, onAgain, onStop }: GameProps) {
  const { tell } = useSay();
  const { width, height } = useRoom();
  const game = useRounds(onDone);
  const [round, setRound] = useState(() => newPart());
  const [hint, setHint] = useState<Words>();
  const [shown, setShown] = useState<Part | null>(null);
  useThen(game.right, () => { game.next(); setHint(undefined); setShown(null); setRound(newPart(round)); });
  if (game.finished) return <Finished onAgain={onAgain} onStop={onStop} />;
  const { type, part } = round;
  const names = Object.keys(bikes[type].parts) as Part[];
  const name = partWords[part];
  const wide = Math.min(width, (height - 170) / 0.6, 860);
  const tap = (e: GestureResponderEvent) => {
    if (game.right) return;
    const hit = partAt(type, (e.nativeEvent.locationX / wide) * 400, (e.nativeEvent.locationY / wide) * 400);
    tick(); setShown(hit);
    if (hit === part) { game.win(); setHint(wellDone); tell(yes); return; }
    game.slip();
    const words = w(`That is ${partWords[hit].en}`, `Eso es ${partWords[hit].es}`);
    setHint(words); tell(words);
  };
  const plural = part === 'bars' || part === 'panniers';
  return (
    <Middle gap={14}>
      <Dots round={game.round} />
      <Ask words={w(`Where ${plural ? 'are' : 'is'} ${name.en}?`, `¿Dónde ${part === 'panniers' ? 'están' : 'está'} ${name.es}?`)} extra={hint} />
      <View accessibilityRole="button" accessibilityLabel={`${bikes[type].name.en} bike: tap ${name.en}`} onStartShouldSetResponder={() => true} onResponderRelease={tap} style={{ width: wide, height: wide * 0.6 }}>
        <View pointerEvents="none"><Bike type={type} width={wide} colour={bikes[type].colour} dots={shown ? names.map((n) => bikes[type].parts[n]!) : undefined} chosen={shown ? names.indexOf(shown) : undefined} /></View>
      </View>
    </Middle>
  );
}
