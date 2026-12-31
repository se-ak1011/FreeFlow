/** What a child has in front of them. Their device tells it to the parents' phones while it is in use. */
export const kidPages = ['home', 'learn', 'games', 'real', 'spanish', 'wants', 'points', 'colouring', 'video', 'photo'] as const;
export type KidPage = (typeof kidPages)[number];
/** The number of each part of a drawing, with its colour. */
export type Fills = Record<number, string>;
export interface Scene {
  page: KidPage;
  side: 'today' | 'wishes';
  /** The drawing, video or photo that is open, or where in a section someone is, such as `motorbikes/tourer/look`. */
  open: string | null;
  colours: Record<string, Fills>;
}
export const start: Scene = { page: 'home', side: 'today', open: null, colours: {} };

/** How often a device in use says so, and how long a parent's phone believes it. */
export const every = 15_000;
export const believed = 40_000;

/** Of the drawings only the one that is open, so that a message stays small. */
export const message = (child: string, scene: Scene | null) => ({ child, scene: scene && { ...scene, colours: ['colouring', 'learn'].includes(scene.page) && scene.open && scene.colours[scene.open] ? { [scene.open]: scene.colours[scene.open] } : {} } });

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
/** Reads a message. Whatever isn't as it should be is left out; null if it isn't about anyone. `scene` is null once they stopped. */
export function read(payload: unknown): { child: string; scene: Scene | null } | null {
  if (!isObject(payload) || typeof payload.child !== 'string') return null;
  const { child, scene } = payload;
  if (!isObject(scene) || !kidPages.includes(scene.page as KidPage)) return { child, scene: null };
  const colours = Object.entries(isObject(scene.colours) ? scene.colours : {}).slice(0, 1).map(([id, fills]) =>
    [id, Object.fromEntries(Object.entries(isObject(fills) ? fills : {}).filter(([area, fill]) => /^\d{1,3}$/.test(area) && typeof fill === 'string' && /^#[\dA-F]{6}$/i.test(fill)))]);
  return { child, scene: { page: scene.page as KidPage, side: scene.side === 'wishes' ? 'wishes' : 'today', open: typeof scene.open === 'string' ? scene.open : null, colours: Object.fromEntries(colours) } };
}

/** One step back: from a motorbike to all of them, from there to what else there is to learn, and in the end to the start. */
export function back(scene: Scene): Scene {
  const { page, open } = scene;
  if (page === 'learn' && open) return { ...scene, open: /^(motorbikes|letters)\//.test(open) ? open.split('/')[0] : null };
  if (['games', 'real', 'spanish', 'colouring', 'video', 'photo'].includes(page) && open) return { ...scene, open: null };
  return { ...scene, page: 'home', open: null };
}

/** What they are doing, after their name: "Mia is colouring". */
export function doing({ page, side, open }: Scene): string {
  const topic = open?.startsWith('motorbikes') ? 'learning about motorbikes' : open?.startsWith('letters') ? 'tracing letters' : open === 'moon' ? 'looking at tonight’s moon' : 'choosing what to learn';
  return {
    learn: `is ${topic}`, games: open ? 'is playing a game' : 'is choosing a game', real: 'is looking for something to do for real', spanish: 'is learning Spanish',
    home: 'is on the start page', wants: side === 'today' ? 'is choosing what to do today' : 'is looking at wishes', points: 'is looking at the points', colouring: 'is colouring', video: 'is at the videos', photo: 'is looking at photos' }[page];
}
