import { useEffect, useEffectEvent, useState } from 'react';
import { View } from 'react-native';
import { FindCoin, Shop } from '../coin-games';
import { rounds } from '../coins';
import { ColourBike } from '../colouring';
import { Honeycomb, useRoom } from '../honeycomb';
import { useKid } from '../kid';
import { CoinPicture } from '../parts';
import type { Log } from '../rounds';
import type { Fills } from '../scene';
import { useSay } from '../sound';
import { w } from '../words';
import { Bike } from './bike';
import { bikeTypes, type BikeType } from './bike-art';
import { FindBike, FindPart } from './bike-games';
import { bikes, isBike } from './bikes';
import { MoonPage, MoonPicture } from './moon-page';
import { moonOn } from './moon';
import { BikeTabs, bikeViews, Compare, LookAt, type BikeView } from './motorbike';
import { roads, letters } from './trace';
import { isLetter, TracePad, trackOf, Tracks } from './trace-pad';

interface Props { open: string | null; onOpen: (open: string | null) => void; colours: Record<string, Fills>; onFills: (id: string, fills: Fills) => void; log: Log }
const order = [...roads, ...letters].map((t) => t.id);

/** Everything to learn about. `open` says where in it someone is, such as `motorbikes/tourer/compare`. */
export function Learn({ open, onOpen, colours, onFills, log }: Props) {
  const { width, height } = useRoom();
  const [topic, item, view] = (open ?? '').split('/');
  const track = trackOf(item);
  if (topic === 'moon') return <MoonPage />;
  if (topic === 'letters') {
    return track ? <TracePad key={track.id} track={track} onDone={() => log('learn', isLetter(track) ? `Traced the letter ${track.id}` : 'Followed a road')} onNext={() => onOpen(`letters/${order[(order.indexOf(track.id) + 1) % order.length]}`)} />
      : <Tracks onOpen={(id) => onOpen(`letters/${id}`)} />;
  }
  if (topic === 'motorbikes') {
    if (!isBike(item)) return <Honeycomb width={width} height={height} least={158} most={270} items={bikeTypes.map((type) => ({ id: type, words: bikes[type].name, colour: bikes[type].colour, draw: (s) => <Bike type={type} width={s * 0.74} colour={bikes[type].colour} />, onPress: () => onOpen(`motorbikes/${type}/look`) }))} />;
    return <OneBike key={item} type={item} view={bikeViews.find((v) => v === view) ?? 'look'} onView={(v) => onOpen(`motorbikes/${item}/${v}`)} fills={colours[open!] ?? {}} onFills={(fills) => onFills(open!, fills)} log={log} />;
  }
  return (
    <Honeycomb width={width} height={height} least={170} most={320} items={[
      { id: 'motorbikes', words: w('Motorbikes', 'Motos'), colour: 1, draw: (s) => <Bike type="naked" width={s * 0.7} colour={1} />, onPress: () => onOpen('motorbikes') },
      { id: 'letters', words: w('Letters', 'Letras'), colour: 2, glyph: 'letters', onPress: () => onOpen('letters') },
      { id: 'moon', words: w('Tonight’s moon', 'La luna de hoy'), colour: 3, draw: (s) => <MoonPicture moon={moonOn(new Date())} size={s * 0.38} />, onPress: () => onOpen('moon') },
    ]} />
  );
}

function OneBike({ type, view, onView, fills, onFills, log }: { type: BikeType; view: BikeView; onView: (view: BikeView) => void; fills: Fills; onFills: (fills: Fills) => void; log: Log }) {
  const { say } = useSay();
  // Each visit counts once, whatever is done with it.
  const met = useEffectEvent(() => { say(bikes[type].name); log('learn', `Motorbikes: ${bikes[type].name.en}`); });
  useEffect(() => { met(); }, []);
  return (
    <View style={{ gap: 20 }}>
      <BikeTabs type={type} view={view} onView={onView} />
      {view === 'compare' ? <Compare type={type} /> : view === 'colour' ? <ColourBike type={type} fills={fills} onFills={onFills} log={log} /> : <LookAt type={type} />}
    </View>
  );
}

/** Games about what there is to learn. No clock runs, and nobody loses. */
export function Games({ open, onOpen, log }: Pick<Props, 'open' | 'onOpen' | 'log'>) {
  const { age } = useKid();
  const { width, height } = useRoom();
  const [played, setPlayed] = useState(0);
  const names: Record<string, string> = { find: 'Find the motorbike', shadows: 'Shadows', parts: 'Parts of a motorbike' };
  const props = {
    onAgain: () => setPlayed(played + 1), onStop: () => onOpen(null),
    onDone: (score: number) => (open === 'coin' ? log('coins', 'Find the coin', score, rounds) : open === 'shop' ? log('coins', 'In the shop', score, rounds) : log('learn', names[open!], score, rounds)),
  };
  if (open === 'find') return <FindBike key={played} {...props} />;
  if (open === 'shadows') return <FindBike key={`s${played}`} shadow {...props} />;
  if (open === 'parts') return <FindPart key={played} {...props} />;
  if (open === 'coin') return <FindCoin key={played} {...props} />;
  if (open === 'shop') return <Shop key={played} age={age} {...props} />;
  return (
    <Honeycomb width={width} height={height} least={158} most={290} items={[
      { id: 'find', words: w('Find it', 'Búscala'), colour: 4, glyph: 'find', onPress: () => onOpen('find') },
      { id: 'shadows', words: w('Shadows', 'Sombras'), colour: 2, draw: (s) => <Bike type="cruiser" width={s * 0.66} shadow />, onPress: () => onOpen('shadows') },
      { id: 'parts', words: w('Parts', 'Las partes'), colour: 0, glyph: 'parts', onPress: () => onOpen('parts') },
      { id: 'coin', label: 'Find the coin', words: w('Find the coin', 'Busca la moneda'), colour: 3, draw: (s) => <View style={{ flexDirection: 'row', alignItems: 'center' }}><CoinPicture coin={5} scale={s / 95} /><CoinPicture coin={200} scale={s / 95} /></View>, onPress: () => onOpen('coin') },
      { id: 'shop', label: 'Go to the shop', words: w('Go to the shop', 'Ir a la tienda'), colour: 1, glyph: 'cart', onPress: () => onOpen('shop') },
    ]} />
  );
}
