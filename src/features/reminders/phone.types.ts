import type { Reminder } from './plan.ts';

export interface Phone {
  allowed: () => Promise<boolean>;
  /** Asks, or opens the phone's settings if it may not ask any more. */
  ask: () => Promise<boolean>;
  /** Makes the phone keep exactly these. */
  keep: (list: Reminder[]) => Promise<void>;
  /** Shows one in a few seconds. */
  test: () => Promise<void>;
  /** Someone tapped a reminder, maybe to open the app. */
  onOpen: (go: (url: string) => void) => () => void;
}
