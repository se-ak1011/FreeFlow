import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { Cells } from '@/components/cells';
import { Card, T, useAccent } from '@/components/ui';
import { space } from '@/theme';

export type GameName = 'sudoku' | 'crossword' | 'words' | 'snake';
export const games: { name: GameName; label: string }[] = [
  { name: 'sudoku', label: 'Sudoku' }, { name: 'crossword', label: 'Crossword' }, { name: 'words', label: 'Words' }, { name: 'snake', label: 'Snake' },
];

function Sign({ of, color }: { of: GameName; color: string }) {
  const drawings: Record<GameName, ReactNode> = {
    sudoku: <><Rect x={3} y={3} width={22} height={22} rx={3} /><Path d="M10.3 3v22M17.7 3v22M3 10.3h22M3 17.7h22" /><Circle cx={14} cy={14} r={1.6} fill={color} /><Circle cx={6.7} cy={6.7} r={1.6} fill={color} /><Circle cx={21.3} cy={21.3} r={1.6} fill={color} /></>,
    crossword: <Path d="M2.5 10.5h23v7h-23zM10.5 2.5h7v23h-7z" />,
    words: <><Circle cx={12} cy={12} r={8.5} /><Path d="M18.3 18.3L25 25M8.6 15.4L12 8l3.4 7.4M9.8 13h4.4" /></>,
    snake: <><Path d="M4 23h13a4.2 4.2 0 0 0 0-8.4h-6a4.2 4.2 0 0 1 0-8.4h9" strokeWidth={3.4} /><Circle cx={24} cy={6.2} r={1.5} fill={color} strokeWidth={0} /></>,
  };
  return <Svg width={28} height={28} viewBox="0 0 28 28"><G fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">{drawings[of]}</G></Svg>;
}

/** Every game, one press away. */
export function GameCells() {
  const { cell } = useAccent();
  return (
    <View style={{ paddingVertical: space.s }}>
      <Cells of={games.map(({ name, label }) => ({ label, name: `Play ${label}`, draw: <Sign of={name} color={cell.mark} />, onPress: () => router.push({ pathname: '/games/[game]', params: { game: name } }) }))} />
    </View>
  );
}

export const GamesCard = () => <Card><T kind="heading">Games</T><GameCells /></Card>;
