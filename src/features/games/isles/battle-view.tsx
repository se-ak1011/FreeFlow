import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Press } from '@/components/motion';
import { Cell } from '@/components/organic';
import { Button, Icon, T, useAccent } from '@/components/ui';
import { success, tick } from '@/lib/haptics';
import { kindOf, suits, trust, type Choice } from './battle';
import { creatures, most, movesOf, nameOf, type Kind } from './creatures';
import type { Game } from './game';
import { Creature, dusk, KindSign, kindColor, Lantern } from './sprites';

const Bar = ({ share, color }: { share: number; color: string }) => <View style={{ height: 8, borderRadius: 4, backgroundColor: '#2A2A32', overflow: 'hidden' }}><View style={{ width: `${Math.round(100 * share)}%`, height: 8, borderRadius: 4, backgroundColor: color }} /></View>;
function Plate({ name, level, kind, hp, of, style }: { name: string; level: number; kind: Kind; hp: number; of: number; style: object }) {
  return (
    <View accessible accessibilityLabel={`${name}, level ${level}, ${Math.round(100 * hp / of)} percent strength`} style={[{ position: 'absolute', width: 168, backgroundColor: dusk.panel, borderRadius: 20, borderWidth: 1.2, borderColor: dusk.gold, paddingHorizontal: 13, paddingTop: 7, paddingBottom: 10, gap: 5 }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><T strong size={Math.min(15, 96 / (name.length * 0.56))} color={dusk.ink} numberOfLines={1} style={{ flex: 1 }}>{name}</T><T size={13} color={dusk.muted}>{level}</T><KindSign of={kind} size={17} color={kindColor[kind]} /></View>
      <Bar share={hp / of} color={kindColor[kind]} />
    </View>
  );
}

/** Trembles when it is hit. */
function Stands({ hit, children, style }: { hit: number | null; children: ReactNode; style: object }) {
  const by = useSharedValue(0);
  useEffect(() => { if (hit !== null) by.set(withSequence(withTiming(7, { duration: 60 }), withTiming(-6, { duration: 80 }), withTiming(4, { duration: 80 }), withTiming(0, { duration: 80 }))); }, [hit, by]);
  const shake = useAnimatedStyle(() => ({ transform: [{ translateX: by.get() }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute' }, style, shake]}>{children}</Animated.View>;
}

export function BattleView({ game, board, onChoose, onDone }: { game: Game; board: number; onChoose: (choice: Choice) => void; onDone: () => void }) {
  const accent = useAccent();
  const b = game.battle!;
  const [seen, setSeen] = useState({ beats: b.beats, at: b.beats.length - 1 });
  const [swapping, setSwapping] = useState(false);
  const at = seen.beats === b.beats ? seen.at : 0;
  const beat = b.beats[at];
  const last = at >= b.beats.length - 1;
  useEffect(() => {
    if (last) return;
    const later = setTimeout(() => setSeen({ beats: b.beats, at: at + 1 }), 1500);
    return () => clearTimeout(later);
  }, [last, at, b.beats]);
  const over = last ? b.over : null;
  useEffect(() => { if (over === 'won' || over === 'friend') success(); }, [over]);

  const me = game.team[beat.me], foe = b.foes[beat.them];
  const kind = kindOf(b, { ...foe, hp: beat.foe });
  const tall = Math.round(board * 0.98);
  const near = board * 0.42, far = b.with === 'keeper' ? board * 0.76 : board * 0.38;
  const known = game.team.some((f) => f.species === foe.species);
  const chance = trust(b);
  const choose = (choice: Choice) => { setSwapping(false); onChoose(choice); };
  const cells: { key: string; label: string; note: string; color: string; draw: ReactNode; off?: boolean; onPress: () => void }[] = swapping
    ? game.team.flatMap((f, i) => (i === b.me ? [] : [{ key: `to${i}`, label: nameOf(f), note: f.hp ? `level ${f.level}` : 'too tired', color: kindColor[creatures[f.species].kind], draw: <Creature of={f.species} size={46} />, off: !f.hp, onPress: () => choose({ do: 'swap', to: i }) }]))
    : [
      ...movesOf(me).map((m, i) => { const fit = m.power ? suits(m.kind, kind) : 1; return { key: m.name, label: m.name, note: fit > 1 ? 'hits hard' : fit < 1 ? 'hardly works' : m.says, color: m.kind ? kindColor[m.kind] : dusk.gold, draw: m.kind ? <KindSign of={m.kind} size={26} color={kindColor[m.kind]} /> : <Icon name={m.power ? 'star' : m.effect === 'mend' ? 'heart' : 'shield'} size={22} color={dusk.gold} />, onPress: () => choose({ do: 'move', move: i }) }; }),
      ...(game.team.length > 1 ? [{ key: 'swap', label: 'Swap', note: `${game.team.length - 1} with you`, color: dusk.gold, draw: <Icon name="refresh-cw" size={22} color={dusk.gold} />, off: !game.team.some((f, i) => i !== b.me && f.hp), onPress: () => setSwapping(true) }] : []),
      { key: 'berry', label: 'Berry', note: game.berries ? `${game.berries} left` : 'none left', color: dusk.gold, draw: <Icon name="heart" size={22} color={dusk.gold} />, off: !game.berries || me.hp >= most(me), onPress: () => choose({ do: 'berry' }) },
      ...(b.with === 'wild' && !known ? [{ key: 'light', label: 'Offer light', note: chance > 0.65 ? 'it trusts you' : chance > 0.4 ? 'it’s curious' : 'too lively', color: dusk.gold, draw: <Lantern size={42} />, onPress: () => choose({ do: 'light' }) }] : []),
    ];
  const size = Math.min(104, (board - 16) / 3);
  return (
    <>
      <Press testID="battle" accessibilityRole="button" accessibilityLabel={beat.text} onPress={() => { if (!last) setSeen({ beats: b.beats, at: at + 1 }); }} style={{ alignSelf: 'center', width: board, height: tall, borderRadius: 26, borderWidth: 1.5, borderColor: accent.rim, overflow: 'hidden', backgroundColor: dusk.deep }}>
        <Svg pointerEvents="none" width={board} height={tall} viewBox="0 0 390 382" preserveAspectRatio="none" style={{ position: 'absolute' }}>
          <Defs><LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={b.with === 'keeper' ? '#0D131C' : '#151B2B'} /><Stop offset="1" stopColor={b.with === 'keeper' ? '#24384A' : '#34334A'} /></LinearGradient></Defs>
          <Rect width={390} height={200} fill="url(#sky)" />
          <Path d="M0 150C60 118 110 146 160 126S290 96 390 138V382H0z" fill={b.with === 'keeper' ? '#132A38' : '#10231F'} />
          <Path d="M0 190C80 164 150 192 230 174S340 168 390 184V382H0z" fill={b.with === 'keeper' ? '#3B3A36' : '#15302A'} />
          <Ellipse cx={288} cy={b.with === 'keeper' ? 214 : 194} rx={b.with === 'keeper' ? 112 : 84} ry={19} fill={b.with === 'keeper' ? '#4A4740' : '#23493D'} />
          <Ellipse cx={96} cy={302} rx={90} ry={22} fill={b.with === 'keeper' ? '#4A4740' : '#23493D'} />
        </Svg>
        {beat.foe > 0 ? <Stands hit={beat.hit === 'foe' ? at : null} style={{ left: board * 0.74 - far / 2, top: tall * (b.with === 'keeper' ? 0.56 : 0.5) - far * (b.with === 'keeper' ? 0.7 : 0.85) }}><Creature of={b.with === 'keeper' && kind === 'ember' ? 'keeperLit' : foe.species} size={far} /></Stands> : null}
        {beat.mine > 0 ? <Stands hit={beat.hit === 'mine' ? at : null} style={{ left: board * 0.25 - near / 2, top: tall * 0.79 - near * 0.86 }}><Creature of={me.species} size={near} turned={me.species === 'bracken' || me.species === 'nettle'} /></Stands> : null}
        <Plate name={nameOf(foe)} level={foe.level} kind={kind} hp={beat.foe} of={most(foe)} style={{ left: 10, top: 10 }} />
        <Plate name={nameOf(me)} level={me.level} kind={creatures[me.species].kind} hp={Math.min(beat.mine, most(me))} of={most(me)} style={{ right: 10, top: tall * 0.555 }} />
        <View accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 10, right: 10, bottom: 10, minHeight: 50, borderRadius: 20, backgroundColor: 'rgba(23,23,27,0.94)', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8 }}><T testID="beat" size={16} color={dusk.ink} style={{ textAlign: 'center' }}>{beat.text}</T></View>
      </Press>
      {over ? <View style={{ alignItems: 'center', gap: 10, paddingVertical: 14 }}><Button label={over === 'lost' ? 'Carry them back' : 'Go on'} onPress={onDone} /></View> : (
        <>
          <View pointerEvents={last ? 'auto' : 'none'} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 8, rowGap: 8, opacity: last ? 1 : 0.45 }}>
            {cells.map((c) => (
              <Press key={c.key} accessibilityRole="button" accessibilityLabel={`${c.label}, ${c.note}`} accessibilityState={{ disabled: c.off || !last }} disabled={c.off || !last} onPress={() => { tick(); c.onPress(); }} style={{ opacity: c.off ? 0.4 : 1 }}>
                <Cell width={size} fill={dusk.panel} line={accent.rim} shadow={c.color}>
                  <View style={{ height: 42, justifyContent: 'center' }}>{c.draw}</View>
                  <T strong size={Math.min(15, (size - 14) / (c.label.length * 0.54))} color={dusk.ink} numberOfLines={1} allowFontScaling={false}>{c.label}</T>
                  <T size={11.5} color={dusk.muted} numberOfLines={1} allowFontScaling={false}>{c.note}</T>
                </Cell>
              </Press>
            ))}
          </View>
          <View style={{ alignItems: 'center', minHeight: 44 }}>{swapping ? <Button small kind="soft" label="Back" onPress={() => setSwapping(false)} /> : b.with === 'wild' && last ? <Button small kind="soft" label="Leave it in peace" onPress={() => choose({ do: 'leave' })} /> : null}</View>
        </>
      )}
    </>
  );
}
