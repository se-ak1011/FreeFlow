import type { Reminder } from './plan.ts';

export interface Phone {
  allowed: () => Promise<boolean>;
  /** Asks, or opens the phone's settings if it may not ask any more. `gently`: never opens those. */
  ask: (gently?: boolean) => Promise<boolean>;
  /** Where a message from the other phone can be sent. Null if this build or phone can't get any. */
  address: () => Promise<string | null>;
  /** Shows something right now. */
  show: (message: { id: string; title: string; body: string; url: string }) => Promise<void>;
  /** Says which page is open, so that what is on it doesn't come up as a message too. */
  on: (page: string) => void;
  /** Makes the phone keep exactly these. */
  keep: (list: Reminder[]) => Promise<void>;
  /** Shows one in a few seconds. */
  test: () => Promise<void>;
  /** Someone tapped a reminder, maybe to open the app. */
  onOpen: (go: (url: string) => void) => () => void;
}
