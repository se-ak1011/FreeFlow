import { Redirect, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/components/ui';
import { RunningLine } from '@/features/busy/running';
import { adventure, competitive, games, islesLive, type GameName } from '@/features/games/cells';
import { CrosswordGame } from '@/features/games/crossword-game';
import { IslesGame } from '@/features/games/isles/isles-game';
import { BatGame } from '@/features/games/rivals/bat-game';
import { RivalGame } from '@/features/games/rivals/rival-game';
import { SnakeGame } from '@/features/games/snake-game';
import { SudokuGame } from '@/features/games/sudoku-game';
import { WordsGame } from '@/features/games/words-game';

const boards: Record<GameName, () => React.ReactNode> = { sudoku: SudokuGame, crossword: CrosswordGame, words: WordsGame, snake: SnakeGame };

export default function Game() {
  const { game, together } = useLocalSearchParams<{ game: string; together?: string }>();
  const found = games.find((g) => g.name === game);
  const rival = competitive.find((g) => g.name === game);
  if (rival) return <Screen title={rival.label}><RunningLine />{rival.name === 'bat' ? <BatGame /> : <RivalGame key={rival.name} game={rival.name} together={Boolean(together)} />}</Screen>;
  if (islesLive && game === adventure[0].name) return <Screen title={adventure[0].label}><RunningLine /><IslesGame /></Screen>;
  if (!found) return <Redirect href="/games" />;
  const Board = boards[found.name];
  return <Screen title={found.label}><RunningLine /><Board /></Screen>;
}
