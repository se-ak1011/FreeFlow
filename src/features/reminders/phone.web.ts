import type { Phone } from './phone.types';

/** A browser doesn't remind once it is closed. The page there only shows what would come. */
export const phone: Phone = {
  allowed: async () => true,
  ask: async () => true,
  address: async () => null,
  show: async () => {},
  on: () => {},
  keep: async () => {},
  test: async () => {},
  onOpen: () => () => {},
};
