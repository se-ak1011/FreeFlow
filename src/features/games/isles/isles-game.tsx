import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Button, T, useAccent } from '@/components/ui';
import { space } from '@/theme';
import { useBoard } from '../parts';
import { useSaved } from '../saved';
import { islands } from './art';
import { BattleView } from './battle-view';
import { CaveView } from './cave-view';
import { Friends } from './friends';
import { choose, leaveBattle, newGame, next, type Game } from './game';
import { dusk, glow, Lantern, Octopus } from './sprites';
import { Walk } from './walk';

/** All the isles, with the light that is on so far. */
function Chart({ game, board, onGo, onNew }: { game: Game; board: number; onGo: () => void; onNew: () => void }) {
  const accent = useAccent();
  const [sure, setSure] = useState(false);
  const lit = game.won.keeper, begun = game.team.length > 0;
  const k = board / 358, tall = 400 * k;
  const waves = Array.from({ length: 22 }, (_, i) => `M${(i * 97) % 350 - 10} ${14 + i * 18}q9-6 18 0t18 0`).join('');
  const xml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 358 400">${glow}<path d="${waves}" stroke="#1C3140" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M96 300C180 330 230 310 262 262S160 210 104 166 210 170 268 126 200 80 176 60" stroke="${dusk.gold}" stroke-width="2.5" stroke-dasharray="2 10" fill="none" stroke-linecap="round" opacity=".7"/>${islands.map((i, n) => `<g transform="translate(${i.x} ${i.y}) scale(${i.size})">${n === 0 && lit ? '<circle r="120" fill="url(#glow)"/>' : ''}<path d="${i.shape}" fill="none" stroke="#2C4A5C" stroke-width="1.5" transform="scale(1.18)"/><path d="${i.shape}" fill="${n ? '#1B1E27' : '#1F4A3E'}" stroke="${n ? '#4A4F5E' : dusk.gold}" stroke-width="2.2"/></g>`).join('')}</svg>`;
  return (
    <>
      <View testID="chart" accessibilityLabel={`Five isles. ${lit ? 'Fern Island is lit.' : 'All five are dark.'}`} style={{ alignSelf: 'center', width: board, height: tall, borderRadius: 26, borderWidth: 1.5, borderColor: accent.rim, backgroundColor: '#0A1118', overflow: 'hidden' }}>
        <SvgXml xml={xml} width={board} height={tall} />
        {islands.map((i, n) => <View key={n} pointerEvents="none" style={{ position: 'absolute', left: (i.x - 70) * k, width: 140 * k, top: (i.y - 17) * k, alignItems: 'center' }}><Lantern lit={n === 0 && lit} size={34 * k * (n === 0 && lit ? 1.5 : 1)} />{i.name ? <View style={{ marginTop: 30 * i.size * k, backgroundColor: 'rgba(10,17,24,0.85)', borderRadius: 9, paddingHorizontal: 7 }}><T size={14} color={n ? dusk.muted : dusk.ink}>{i.name}</T></View> : null}</View>)}
        <Octopus size={50 * k} style={{ position: 'absolute', left: 122 * k, top: 282 * k }} />
      </View>
      <T style={{ textAlign: 'center' }}>{lit ? 'One light is on again. The other four are still being drawn.' : begun ? next(game) : 'The lights have gone out on five isles. You have a lantern, and a boat.'}</T>
      <Button label={begun ? 'Carry on' : 'Go ashore on Fern Island'} onPress={onGo} />
      {!begun ? null : sure ? (
        <View style={{ gap: space.s, alignItems: 'center' }}><T kind="small">All your friends and everything you found would be gone. Start again?</T><View style={{ flexDirection: 'row', gap: 8 }}><Button small label="Keep it" onPress={() => setSure(false)} /><Button small kind="soft" label="Start again" onPress={() => { setSure(false); onNew(); }} /></View></View>
      ) : <View style={{ alignItems: 'center' }}><Button small kind="soft" label="Start from the beginning" onPress={() => setSure(true)} /></View>}
    </>
  );
}

export function IslesGame() {
  const accent = useAccent();
  const [game, change] = useSaved<Game>('isles', newGame);
  const [friends, setFriends] = useState(false);
  const board = useBoard(1, 400);
  if (!game) return <ActivityIndicator color={accent.strong} accessibilityLabel="Loading" />;
  const go = (place: Game['place']) => change((g) => ({ ...g, place }));
  if (game.place === 'map') return <Chart game={game} board={board} onGo={() => go('walk')} onNew={() => change(newGame)} />;
  if (game.battle && !game.say.length) return <BattleView game={game} board={board} onChoose={(choice) => change((g) => choose(g, choice, Math.random))} onDone={() => change(leaveBattle)} />;
  if (game.place === 'cave') return <CaveView game={game} board={board} change={change} />;
  return <><Walk game={game} change={change} board={board} onFriends={() => setFriends(true)} onChart={() => go('map')} />{friends ? <Friends game={game} change={change} onClose={() => setFriends(false)} /> : null}</>;
}
