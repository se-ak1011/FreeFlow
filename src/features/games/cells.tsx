import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { Cells } from '@/components/cells';
import { Press } from '@/components/motion';
import { Segments } from '@/components/forms';
import { Cell } from '@/components/organic';
import { Button, Card, T, useAccent } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';
import { useMatches } from './rivals/api';
import { rivalSigns } from './rivals/boards';
import type { RivalName } from './rivals/plays';

export type GameName = 'sudoku' | 'crossword' | 'words' | 'snake';
export const games: { name: GameName; label: string }[] = [
  { name: 'sudoku', label: 'Sudoku' }, { name: 'crossword', label: 'Crossword' }, { name: 'words', label: 'Words' }, { name: 'snake', label: 'Snake' },
];

/** For two, or against the phone. */
export type Competitive = RivalName | 'bat';
export const competitive: { name: Competitive; label: string }[] = [
  { name: 'four', label: '4 in a row' }, { name: 'sea', label: 'Sea battle' }, { name: 'draughts', label: 'Draughts' }, { name: 'chess', label: 'Chess' },
  { name: 'fish', label: 'Go fish' }, { name: 'reversi', label: 'Reversi' }, { name: 'dots', label: 'Dots & boxes' }, { name: 'bat', label: 'Bat & ball' },
];

/** The isles are parked: nobody sees them in the app until this is on. For trying them out it can be turned on for one build. */
export const islesLive = process.env.EXPO_PUBLIC_ISLES === '1';
/** A story of one's own, that goes on where it was left. */
export const adventure = [{ name: 'isles' as const, label: 'The Lantern Isles' }];
type Any = GameName | Competitive | 'isles';

const play = (game: Any, together = false) => router.push({ pathname: '/games/[game]', params: together ? { game, together: '1' } : { game } });

function Sign({ of, color, size = 28 }: { of: Any; color: string; size?: number }) {
  const drawings: Record<Any, ReactNode> = {
    ...rivalSigns(color),
    isles: <><Path d="M10 7a4 4 0 0 1 8 0M8 8.5h12M9 8.5v11h10v-11M8 20h12" /><Path d="M14 11.5c1 2 2 2.6 2 4a2 2 0 0 1-4 0c0-1.4 1-2 2-4z" fill={color} /><Path d="M3 25q3.5-3 7 0t7 0 7 0" /></>,
    sudoku: <><Rect x={3} y={3} width={22} height={22} rx={3} /><Path d="M10.3 3v22M17.7 3v22M3 10.3h22M3 17.7h22" /><Circle cx={14} cy={14} r={1.6} fill={color} /><Circle cx={6.7} cy={6.7} r={1.6} fill={color} /><Circle cx={21.3} cy={21.3} r={1.6} fill={color} /></>,
    crossword: <Path d="M2.5 10.5h23v7h-23zM10.5 2.5h7v23h-7z" />,
    words: <><Circle cx={12} cy={12} r={8.5} /><Path d="M18.3 18.3L25 25M8.6 15.4L12 8l3.4 7.4M9.8 13h4.4" /></>,
    snake: <><Path d="M4 23h13a4.2 4.2 0 0 0 0-8.4h-6a4.2 4.2 0 0 1 0-8.4h9" strokeWidth={3.4} /><Circle cx={24} cy={6.2} r={1.5} fill={color} strokeWidth={0} /></>,
  };
  return <Svg width={size} height={size} viewBox="0 0 28 28"><G fill="none" stroke={color} strokeWidth={size > 40 ? 1.4 : 1.8} strokeLinecap="round" strokeLinejoin="round">{drawings[of]}</G></Svg>;
}

/** The quiet games first, and the others a tap away. */
type Which = 'quiet' | 'rivals' | 'story';
const lists: Record<Which, { name: Any; label: string }[]> = { quiet: games, rivals: competitive, story: adventure };
function useKind() {
  const [which, setWhich] = useState<Which>('quiet');
  return { which, list: lists[which], bar: <Segments<Which> name="Which games" options={[{ value: 'quiet', label: 'Quiet' }, { value: 'rivals', label: 'Competitive' }, ...(islesLive ? [{ value: 'story' as const, label: 'Adventure' }] : [])]} value={which} onChange={setWhich} /> };
}
const labelOf = (name: Competitive) => competitive.find((g) => g.name === name)!.label;
/** Where the other one has made a move. */
function Waiting() {
  const { partnerName } = useCouple();
  const { waiting } = useMatches();
  return waiting.length ? <View style={{ alignItems: 'center', gap: 6 }}>{waiting.map((game) => <Button key={game} small kind="soft" icon="play" label={`Your turn: ${labelOf(game)}`} name={`Your turn against ${partnerName}: ${labelOf(game)}`} onPress={() => play(game, true)} />)}</View> : null;
}

const Story = () => <T kind="small" style={{ textAlign: 'center' }}>A journey for one, with no hurry. It waits just where you leave it.</T>;

/** Every game, one press away. */
export function GameCells() {
  const { cell } = useAccent();
  const { which, list, bar } = useKind();
  return (
    <View style={{ paddingVertical: space.s, gap: space.m }}>
      <Waiting />
      {bar}
      <Cells of={list.map(({ name, label }) => ({ label, name: `Play ${label}`, draw: <Sign of={name} color={cell.mark} />, onPress: () => play(name) }))} />
      {which === 'story' ? <Story /> : null}
    </View>
  );
}

/** From Home: large, as a piece of honeycomb of its own. */
export function GamesPopup() {
  const { cell } = useAccent();
  const { which, list, bar } = useKind();
  const rivals = which === 'rivals';
  const [width, columns, drop] = rivals ? [100, 3, 0] : which === 'story' ? [190, 1, 0] : [138, 2, 46];
  const rows = Math.ceil(list.length / columns);
  return (
    <View style={{ paddingTop: space.m, gap: space.l }}>
      <Waiting />
      {bar}
      <View style={{ alignSelf: 'center', width: columns * width + (columns - 1) * 10, height: rows * (width * 1.15 + 10) + drop + 8 }}>
        {list.map(({ name, label }, i) => {
          // The last ones lie in the middle, where the honeycomb goes on.
          const at = i % columns + (rivals ? Math.max(0, columns - (list.length - (i - (i % columns)))) / 2 : 0);
          return (
            <Press key={name} accessibilityRole="button" accessibilityLabel={`Play ${label}`} onPress={() => { tick(); play(name); }} style={{ position: 'absolute', left: at * (width + 10), top: Math.floor(i / columns) * (width * 1.15 + 10) + (rivals ? 0 : (at % 2) * drop) }}>
              <Cell width={width} fill={cell.fill} line={cell.line} shadow={cell.shadow}><Sign of={name} color={cell.mark} size={rivals ? 34 : which === 'story' ? 66 : 46} /><T kind="label" size={rivals ? Math.min(14, 86 / (label.length * 0.54)) : 17} color={cell.word} numberOfLines={1} style={{ marginTop: 6 }}>{label}</T></Cell>
            </Press>
          );
        })}
      </View>
      {which === 'story' ? <Story /> : <T kind="small" style={{ textAlign: 'center' }}>They stay just as you leave them.</T>}
    </View>
  );
}

/** A controller, for the button at the top of Home. */
export const Controller = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24"><G fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M7.5 6.5h9a5 5 0 0 1 4.9 4.1l.9 5a2.6 2.6 0 0 1-4.5 2.2L15.5 15h-7l-2.3 2.8a2.6 2.6 0 0 1-4.5-2.2l.9-5a5 5 0 0 1 4.9-4.1z" /><Path d="M8 9.3v3M6.5 10.8h3M15 11.9h.01M17.2 9.7h.01" />
  </G></Svg>
);

export const GamesCard = () => <Card><T kind="heading">Games</T><GameCells /></Card>;
