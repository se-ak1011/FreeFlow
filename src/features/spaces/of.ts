import type { Entry } from '../calendar/entries.ts';
import type { Slot } from '../day/plan.ts';
import type { Area } from '../../theme.ts';

/** Which space something in a calendar belongs to, and with that its colour on Home. */
export const spaceOf = ({ source, business }: Pick<Entry, 'source' | 'business'>): Area => (business || source.kind === 'todo' ? 'business' : source.kind === 'task' || source.kind === 'reminder' ? 'household' : source.kind === 'money' ? 'money' : 'calendar');
/** The same for something in the day. */
export const spaceOfSlot = ({ kind, forKids }: Pick<Slot, 'kind' | 'forKids'>): Area => (kind === 'want' || forKids ? 'kids' : kind === 'work' || kind === 'todo' ? 'business' : kind === 'event' ? 'calendar' : 'household');
