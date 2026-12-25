import type { Phone } from './ring.types';

/** A browser can't ring once it is closed. There, the clock only shows what it would do. */
export const phone: Phone = {
  allowed: async () => 'yes',
  ask: async () => 'yes',
  openSettings: async () => {},
  set: async () => {},
  cancel: async () => {},
  known: async () => [],
  taps: async () => [],
  onTap: () => () => {},
};
