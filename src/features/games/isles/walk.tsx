import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Press } from '@/components/motion';
import { Icon, T, useAccent, useLook } from '@/components/ui';
import { success, tick } from '@/lib/haptics';
import { space } from '@/theme';
import { across, down } from './fern';
import { bracken, gate, gateOpen, heard, keeper, look, next, now, route, shells, shellsOf, step, worthALook, type Game, type Way } from './game';
import { Land, piece } from './land';
import { Creature, dusk, Lantern, Octopus, Thing, type ThingName } from './sprites';

/** How long a step takes. */
const pace = 190;
/** How many tiles fit next to each other. */
const wide = 7;

const thing = (g: Game, at: number): ThingName | null => {
  const tile = now(g, at);
  if (tile === 'C') return g.done.includes(at) ? 'empty' : 'chest';
  if (tile === 'l') return g.done.includes(at) ? 'lampOn' : 'lampOff';
  return ({ s: 'sign', L: 'post', D: 'cave', b: 'boat', N: 'pip', W: 'watcher', '%': 'thorns', '*': 'shell', g: 'gate' } as Record<string, ThingName>)[tile] ?? null;
};
/** What the button does with what is in front. */
const does: Record<string, string> = { N: 'Talk', W: 'Talk', K: 'Talk', B: 'Say hello', s: 'Read', L: 'Rest', C: 'Open', '%': 'Cut', D: 'Go in', l: 'Light it' };
const shift: Record<Way, [number, number]> = { up: [0.3, -0.12], down: [0.3, 0.16], left: [-0.36, 0.08], right: [0.36, 0.08] };

/** What someone says, over the bottom of the picture. A tap anywhere goes on. */
export function Says({ line, onNext }: { line: { who?: string; text: string }; onNext: () => void }) {
  return (
    <Press accessibilityRole="button" accessibilityLabel={`${line.who ? `${line.who}: ` : ''}${line.text} Go on.`} testID="says" onPress={() => { tick(); onNext(); }} style={{ position: 'absolute', inset: 0, justifyContent: 'flex-end', padding: 10 }}>
      <View accessibilityLiveRegion="polite" style={{ backgroundColor: dusk.panel, borderRadius: 24, borderWidth: 1.2, borderColor: dusk.gold, paddingVertical: 12, paddingHorizontal: 16, gap: 2, minHeight: 84 }}>
        {line.who ? <T strong size={14} color={dusk.gold}>{line.who}</T> : null}
        <T size={17} color={dusk.ink}>{line.text}</T>
        <View style={{ alignSelf: 'flex-end' }}><Icon name="chevron-down" size={18} color={dusk.gold} /></View>
      </View>
    </Press>
  );
}

export function Walk({ game, change, board, onFriends, onChart }: { game: Game; change: (to: (g: Game) => Game) => void; board: number; onFriends: () => void; onChart: () => void }) {
  const accent = useAccent();
  const { colors } = useLook();
  const here = useIsFocused();
  const tile = board / wide, tall = Math.round(tile * 7.4);
  const [x, y] = [game.at % across, Math.floor(game.at / across)];
  const [cx, cy] = [useSharedValue(x), useSharedValue(y)];
  const [going, setGoing] = useState(false);
  const latest = useRef(game);
  const plan = useRef<Way[]>([]);
  const held = useRef<Way | null>(null);
  const after = useRef(false);
  const felt = useRef(false);
  const talking = game.say.length > 0;

  useEffect(() => {
    latest.current = game;
    // Carried back to a lantern: no long flight over the island.
    const far = Math.abs(cx.get() - x) + Math.abs(cy.get() - y) > 2.5;
    const by = { duration: far ? 0 : pace, easing: Easing.linear };
    cx.set(withTiming(x, by)); cy.set(withTiming(y, by));
  }, [game, x, y, cx, cy]);
  const halt = useCallback(() => { plan.current = []; held.current = null; after.current = false; setGoing(false); }, []);
  useEffect(() => { const listener = AppState.addEventListener('change', halt); return () => listener.remove(); }, [halt]);
  useEffect(() => {
    if (!going || !here) return;
    const beat = () => {
      const g = latest.current;
      if (g.say.length || g.battle || g.place !== 'walk') return halt();
      const way = plan.current.shift() ?? held.current;
      if (way) return change((was) => step(was, way, Math.random));
      if (after.current) { change(look); tick(); }
      halt();
    };
    beat();
    const beats = setInterval(beat, pace);
    return () => clearInterval(beats);
  }, [going, here, change, halt]);
  const lit = game.won.keeper;
  useEffect(() => { if (lit) success(); }, [lit]);

  const world = useAnimatedStyle(() => ({ transform: [{ translateX: board / 2 - (cx.get() + 0.5) * tile }, { translateY: tall / 2 - (cy.get() + 0.5) * tile }] }));
  const goTo = (dx: number, dy: number) => {
    const [tx, ty] = [x + Math.round(dx), y + Math.round(dy)];
    if (tx < 0 || ty < 0 || tx >= across || ty >= down) return;
    const to = ty * across + tx;
    if (to === game.at) { change(look); return; }
    const way = route(game, to);
    if (!way) return;
    plan.current = way; held.current = null;
    after.current = thing(game, to) !== null && thing(game, to) !== 'shell' || 'BK'.includes(now(game, to));
    setGoing(true);
  };
  const press = (way: Way) => { plan.current = [way]; held.current = way; after.current = false; setGoing(true); };

  const near = (at: number, by = 5) => Math.abs(at % across - x) <= by && Math.abs(Math.floor(at / across) - y) <= by;
  const put = (at: number, size: number, up = 0) => ({ position: 'absolute' as const, left: (at % across + 0.5) * tile - size / 2, top: (Math.floor(at / across) + 0.5) * tile - size / 2 - up * tile });
  const standing: { at: number; of: ThingName }[] = [];
  for (let ty = Math.max(0, y - 5); ty <= Math.min(down - 1, y + 5); ty++) for (let tx = Math.max(0, x - 5); tx <= Math.min(across - 1, x + 5); tx++) { const at = ty * across + tx, of = thing(game, at); if (of) standing.push({ at, of }); }
  const pieces: [number, number][] = [];
  for (let py = 0; py * piece < down; py++) for (let px = 0; px * piece < across; px++) if (px * piece <= x + 5 && (px + 1) * piece >= x - 4 && py * piece <= y + 5 && (py + 1) * piece >= y - 4) pieces.push([px, py]);
  const ahead = game.at + { up: -across, down: across, left: -1, right: 1 }[game.way];
  const facing = worthALook(game) ? now(game, ahead) : null;
  const arrow = (way: Way) => (
    <Press accessibilityRole="button" accessibilityLabel={`Walk ${way}`} onPressIn={() => { felt.current = true; press(way); }} onPressOut={() => { held.current = null; }}
      // A very short tap, or a screen reader, only says that it was pressed.
      onPress={() => { if (!felt.current) { press(way); held.current = null; } felt.current = false; }} style={{ width: 58, height: 50, borderRadius: 18, borderWidth: 1, borderColor: accent.rim, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={`chevron-${way}`} size={25} color={accent.strong} />
    </Press>
  );
  const fit = game.team.filter((f) => f.hp > 0).length;
  return (
    <>
      <View testID="island" accessibilityLabel="Fern Island. Tap where you want to go." style={{ alignSelf: 'center', width: board, height: tall, borderRadius: 26, borderWidth: 1.5, borderColor: accent.rim, backgroundColor: '#12242F', overflow: 'hidden', userSelect: 'none' } as object}
        onStartShouldSetResponder={() => !talking} onResponderRelease={({ nativeEvent: { locationX, locationY } }) => goTo((locationX - board / 2) / tile, (locationY - tall / 2) / tile)}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: across * tile, height: down * tile }, world]}>
          {pieces.map(([px, py]) => <Land key={`${px},${py}`} x={px} y={py} tile={tile} />)}
          {standing.map(({ at, of }) => <Thing key={at} of={of} size={tile * 1.3} style={put(at, tile * 1.3, 0.05)} />)}
          {gateOpen(game) ? <Thing of="gateOpen" size={tile * 1.3} style={put(gate, tile * 1.3, 0.05)} /> : null}
          {game.team.length ? null : <Creature of="bracken" size={tile * 1.25} style={put(bracken, tile * 1.25, 0.15)} />}
          {near(keeper, 7) ? <Creature of={lit ? 'keeperLit' : 'keeper'} size={tile * 3.9} style={put(keeper, tile * 3.9, 0.35)} /> : null}
          {game.roam.map((r, i) => ('at' in r && near(r.at) ? <View key={i} style={put(r.at, tile * 1.1, 0.1)}><Creature of={r.species} size={tile * 1.1} /><Thing of="puff" size={tile * 1.25} style={{ position: 'absolute', left: -tile * 0.08, top: tile * 0.05 }} /></View> : null))}
        </Animated.View>
        <View pointerEvents="none" style={{ position: 'absolute', left: board / 2, top: tall / 2 }}>
          <Lantern size={tile * 0.95} style={{ position: 'absolute', left: (shift[game.way][0] - 0.475) * tile, top: (shift[game.way][1] - 0.475) * tile }} />
          <Octopus size={tile * 0.98} style={{ position: 'absolute', left: -tile * 0.49, top: -tile * 0.56 }} />
        </View>
        <View pointerEvents="none" style={{ position: 'absolute', left: 10, right: 10, top: 10, flexDirection: 'row', justifyContent: 'space-between' }}>
          <Tag>{game.team.length ? `${fit} of ${game.team.length} awake` : 'Fern Island'}</Tag>
          <Tag>{[game.oil ? `${game.oil} oil` : null, `${game.berries} ${game.berries === 1 ? 'berry' : 'berries'}`, shellsOf(game) ? `${shellsOf(game)}/${shells.length} shells` : null].filter(Boolean).join(' · ')}</Tag>
        </View>
        {talking ? <Says line={game.say[0]} onNext={() => change(heard)} /> : null}
      </View>
      <T testID="next" kind="small" style={{ textAlign: 'center' }}>{next(game)}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.m }}>
        <View style={{ alignItems: 'center', gap: 4 }}>
          {arrow('up')}
          <View style={{ flexDirection: 'row', gap: 4 }}>{arrow('left')}{arrow('down')}{arrow('right')}</View>
        </View>
        <View style={{ flex: 1, gap: 8, maxWidth: 170 }}>
          <Press testID="look" accessibilityRole="button" accessibilityLabel={facing ? does[facing] ?? 'Look' : 'Look'} accessibilityState={{ disabled: !facing }} disabled={!facing} onPress={() => { tick(); halt(); change(look); }}
            style={{ height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: facing ? accent.fill : colors.surface, borderWidth: 1, borderColor: facing ? accent.fill : colors.line }}>
            <T strong size={18} color={facing ? accent.on : colors.muted}>{facing ? does[facing] ?? 'Look' : 'Look'}</T>
          </Press>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Small icon="users" label="Friends" onPress={onFriends} />
            <Small icon="map" label="Isles" onPress={onChart} />
          </View>
        </View>
      </View>
    </>
  );
}
const Tag = ({ children }: { children: string }) => <View style={{ backgroundColor: 'rgba(12,12,15,0.72)', borderRadius: 13, paddingHorizontal: 10, paddingVertical: 4 }}><T size={13} color={dusk.ink}>{children}</T></View>;
function Small({ icon, label, onPress }: { icon: 'users' | 'map'; label: string; onPress: () => void }) {
  const accent = useAccent();
  const { colors } = useLook();
  return <Press accessibilityRole="button" accessibilityLabel={label} onPress={() => { tick(); onPress(); }} style={{ flex: 1, height: 50, borderRadius: 18, borderWidth: 1, borderColor: accent.rim, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={18} color={accent.strong} /><T size={12} color={colors.muted}>{label}</T></Press>;
}
