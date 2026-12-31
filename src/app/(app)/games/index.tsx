import { Screen, T } from '@/components/ui';
import { GameCells } from '@/features/games/cells';

export default function Games() {
  return (
    <Screen title="Games">
      <T>Something small for in between. Put it down whenever you like: it’s still there when you come back.</T>
      <GameCells />
    </Screen>
  );
}
