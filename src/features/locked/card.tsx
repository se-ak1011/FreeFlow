import { BoardCard, Hint } from '@/components/board';

/** Only the way there: what is behind the PIN never shows on a dashboard. */
export const LockedCard = () => (
  <BoardCard title="Locked notes" icon="lock" tone="indigo" href="/locked"><Hint>Passwords, codes and numbers, behind your PIN.</Hint></BoardCard>
);
