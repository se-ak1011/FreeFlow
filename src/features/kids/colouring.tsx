import { useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Burst, Press } from '@/components/motion';
import { success, tick } from '@/lib/haptics';
import { Pill, Pills, useRoom } from './honeycomb';
import { useKid } from './kid';
import { BikePage } from './learn/bike';
import { bikeTypes, type BikeType } from './learn/bike-art';
import { bikes } from './learn/bikes';
import { Drawing, paper, Tile } from './parts';
import { crayons, pictures } from './pictures';
import type { Log } from './rounds';
import type { Fills } from './scene';
import { useSay } from './sound';
import { w } from './words';

interface Colours { fills: Fills; onFills: (fills: Fills) => void }
/** A sheet of paper with the crayons under it, whatever is drawn on it. */
export function Sheet({ name, fills, onFills, sheet, log, children }: Colours & { name: string; /** How wide and tall the paper is. */ sheet: { width: number; height: number }; log: Log; /** What is drawn, given what a tap on an area does. */ children: (fill: (area: number) => void) => ReactNode }) {
  const { colours } = useKid();
  const { say } = useSay();
  const [crayon, setCrayon] = useState<string>(crayons[0].fill);
  const [done, setDone] = useState(false);
  const any = Object.keys(fills).length > 0;
  const fill = (area: number) => { tick(); setDone(false); onFills({ ...fills, [area]: crayon }); };
  return (
    <View style={{ alignItems: 'center', gap: 16 }}>
      <View style={{ ...sheet, backgroundColor: paper, borderRadius: 28, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        {children(fill)}
        {done ? <View pointerEvents="none" style={{ position: 'absolute', left: sheet.width / 2, top: sheet.height / 2 }}><Burst count={1} colors={[...colours.c]} /></View> : null}
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Crayons" style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
        {crayons.map((c) => {
          const on = c.fill === crayon;
          return (
            <Press key={c.name} accessibilityRole="radio" accessibilityLabel={c.name} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); setCrayon(c.fill); }}
              style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: c.fill, borderWidth: on ? 5 : 1.5, borderColor: on ? colours.ink : colours.cell, alignItems: 'center', justifyContent: 'center' }} />
          );
        })}
      </View>
      <Pills>
        <Pill words={w('Finished', 'Terminado')} glyph="check" disabled={!any || done} onPress={() => { success(); say(w('Beautiful!', '¡Qué bonito!')); setDone(true); log('colouring', name); }} />
        <Pill words={w('Start over', 'Empezar de nuevo')} glyph="again" colour={2} disabled={!any} onPress={() => { setDone(false); onFills({}); }} />
      </Pills>
    </View>
  );
}

export function ColourBike({ type, log, ...colours }: Colours & { type: BikeType; log: Log }) {
  const { width, height } = useRoom();
  const wide = Math.min(width, 900, Math.max(220, height - 290) / 0.6);
  return <Sheet {...colours} name={bikes[type].name.en} log={log} sheet={{ width: wide, height: wide * 0.62 }}>{(fill) => <BikePage type={type} width={wide * 0.95} fills={colours.fills} onFill={fill} />}</Sheet>;
}

/** Everything there is to colour in: the drawings, and the motorbikes. */
export function Colouring({ open, onOpen, onBike, colours, onFills, log }: { open: string | null; onOpen: (id: string) => void; onBike: (type: BikeType) => void; colours: Record<string, Fills>; onFills: (id: string, fills: Fills) => void; log: Log }) {
  const { height } = useWindowDimensions();
  const room = useRoom();
  const picture = pictures.find((p) => p.id === open);
  if (picture) {
    const size = Math.min(room.width, Math.max(260, height - 400), 560);
    return <Sheet name={picture.name} fills={colours[picture.id] ?? {}} onFills={(fills) => onFills(picture.id, fills)} log={log} sheet={{ width: size, height: size }}>{(fill) => <Drawing picture={picture} fills={colours[picture.id] ?? {}} size={size} onFill={fill} />}</Sheet>;
  }
  const across = room.width > 700 ? 4 : 2;
  const each = (room.width - (across - 1) * 14) / across;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center', alignSelf: 'center', width: room.width }}>
      {bikeTypes.map((type) => <Tile key={type} label={bikes[type].name.en} color={paper} width={each} height={each * 0.72} onPress={() => onBike(type)}><BikePage type={type} width={each * 0.86} fills={colours[`motorbikes/${type}/colour`] ?? {}} /></Tile>)}
      {pictures.map((p) => <Tile key={p.id} label={p.name} color={paper} width={each} height={each * 0.95} onPress={() => onOpen(p.id)}><Drawing picture={p} fills={colours[p.id] ?? {}} size={Math.min(190, each * 0.8)} /></Tile>)}
    </View>
  );
}
