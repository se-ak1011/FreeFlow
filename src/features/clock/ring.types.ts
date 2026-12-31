import type { Plan } from './clock.ts';

/** What the phone allows. `old` is an iPhone from before Apple let other apps ring. `quiet` means it rings, but doesn't light up a locked screen. */
export type Allowed = 'yes' | 'quiet' | 'no' | 'old';
/** `timer`: it was set as one. */
export interface Known { id: string; title: string; at: number; timer: boolean }
export interface Tap { id: string; what: 'stop' | 'again'; at: number }

/** The part of the phone that rings, also when the app is closed. */
export interface Phone {
  allowed: () => Promise<Allowed>;
  /** Asks for what is missing. */
  ask: () => Promise<Allowed>;
  openSettings: () => Promise<void>;
  set: (plan: Plan) => Promise<void>;
  /** Also stops it if it is ringing. */
  cancel: (id: string) => Promise<void>;
  /** What it will ring for. */
  known: () => Promise<Known[]>;
  /** Buttons pressed on the lock screen since the last time. */
  taps: () => Promise<Tap[]>;
  onTap: (listener: () => void) => () => void;
}
