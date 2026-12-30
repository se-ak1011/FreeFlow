import type { Tab } from '../../components/tabs.ts';
import type { SpaceKind } from '../../lib/types.ts';
import type { Area } from '../../theme.ts';

/** What a stop points at. Each of these is somewhere on Home. */
export type Spot = 'today' | 'spaces' | 'bar' | 'note' | 'sticky' | 'business' | 'flow' | 'account';
export interface Stop { path: '/home' | `/${Area}`; spot?: Spot; title: string; text: string; /** Whether to go on into the spaces is asked here. */ fork?: boolean }

/** Also said when someone starts using Business. */
export const taxInside = 'Tap Business for its to-dos, what’s coming up, and money in and out. Your Tax pot is in there too: how much to put aside from what you earn, and a safe place for receipts.';

const inside: Record<Exclude<Area, 'home'>, string> = {
  household: 'Your to-do list, shopping and meals. A to-do can have smaller tasks inside, and its circle fills up as you tick them off.',
  us: 'Suggest something nice, get help with a hard talk, check in with each other and keep your goals.',
  kids: 'See what your child sees right now, and answer what they ask for.',
  calendar: 'Everything with a date, by week, month or year. Tags give it colours.',
  money: 'What’s current, incoming and outgoing, what you save for, and what you leave to your family.',
  me: 'How you feel, your journal and your energy. Only you can see this.',
  business: 'Your ideas and businesses, with their own to-dos and calendar.',
  tax: 'What to put aside for tax, and a safe place for receipts.',
};

/** The walk through the app, for how this person has it set up. First Home, then a look into each space for who wants to. */
export function stops({ tabs, place, start, partner, flow, kind = 'couple' }: { kind?: SpaceKind; tabs: Pick<Tab, 'area' | 'title'>[]; place: string; start: string; partner?: string; flow: boolean }): Stop[] {
  const home = '/home' as const;
  return [
    { path: home, title: 'Hello, and welcome', text: 'Shall we take a quick look around, so you know where everything is?' },
    { path: home, spot: 'today', title: 'Your day', text: `What’s on, and what comes next.${partner && kind === 'couple' ? ` See everybody’s day, only yours, or ${partner}’s.` : ''} Press Timer when you begin something${kind === 'couple' && partner ? `, so ${partner} knows you’re busy` : ', and it counts the time and moves the rest along'}. ${start === 'picture' ? 'Touch anything in the picture to see what it is. ' : ''}“Today” at the top has your schedule and your to-dos, to add to and tick off.` },
    { path: home, spot: 'spaces', title: start === 'cards' ? 'Your own mix' : 'Your spaces', text: `${start === 'cards' ? 'Cards from every space, in the order you like.' : 'Tap one to open it right here: tick things off, or add to it.'} ${start === 'picture' ? 'What can’t wait has a gold line around it. So if you’re half asleep: go for the gold.' : 'When something can’t wait, its card has a gold line, and so does what it’s about inside. So if you’re half asleep: go for the gold.'}` },
    ...(tabs.some((t) => t.area === 'business') ? [{ path: home, spot: 'business' as const, title: 'Business & Tax pot', text: taxInside }] : []),
    { path: home, spot: 'bar', title: 'Getting around', text: place === 'menu' ? 'This button opens the menu with every space.' : place === 'home' || place === 'grouped' ? 'Home is always here. The other buttons hold the spaces that belong together.' : 'Every space has its own button here.' },
    { path: home, spot: 'note', title: 'Something on your mind?', text: 'Press + for a quick note: type it, or say it. It can become a to-do, an event or shopping too. A letter or a bill? Take a photo.' },
    ...(partner && kind === 'couple' ? [{ path: home, spot: 'sticky' as const, title: 'Sticky notes', text: `Stick a note on ${partner}’s Home: a date night, a walk, or just something nice. Once it’s answered, swipe it away and it’s gone.` }] : []),
    ...(flow ? [{ path: home, spot: 'flow' as const, title: 'This is Flow', text: 'Ask anything, or just say what has to happen. Flow can add to-dos, move dates and plan meals for you.' }] : []),
    { path: home, spot: 'account', title: 'Make it yours', text: `Your colours, how Home looks, and ${kind === 'couple' ? 'your partner' : 'who you share with'} are behind this one. You can take this walk again from there.` },
    { path: home, title: 'That’s the main part', text: 'Would you like a look inside each space too?', fork: true },
    ...tabs.flatMap(({ area, title }) => (area === 'home' ? [] : [{ path: `/${area}` as const, title, text: area === 'money' && kind === 'housemates' ? 'What’s current, incoming and outgoing, what you save for, and the house bills you split. Your own money stays yours.' : area === 'me' && kind !== 'couple' ? 'How you feel, your journal, your energy and your goals. Only you can see this.' : area === 'us' && !partner ? 'Ideas for the two of you, help with a hard talk, goals, and what you know about your partner. It works for you alone too.' : inside[area] }])),
  ];
}

export interface Box { x: number; y: number; width: number; height: number }
/** The part of something that is on the screen, with a little room around it. Nothing if there is hardly any. */
export function inSight(box: Box, screen: { width: number; height: number }, around = 6): Box | null {
  const [left, top] = [Math.max(4, box.x - around), Math.max(4, box.y - around)];
  const [right, bottom] = [Math.min(screen.width - 4, box.x + box.width + around), Math.min(screen.height - 4, box.y + box.height + around)];
  return right - left < 24 || bottom - top < 24 ? null : { x: left, y: top, width: right - left, height: bottom - top };
}
