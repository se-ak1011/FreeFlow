/** The rooms of the house, and which one something happens in. */
export const rooms = ['kitchen', 'living', 'office', 'street', 'kid', 'me'] as const;
export type RoomId = (typeof rooms)[number];

/** Something to go out for. */
export const isErrand = (title: string) => /\b(post|collect|pick(ing)? up|drop(ping)? off|return|take back|chemist|pharmacy|petrol|bank|parcel|library|vet|dry clean\w*|recycling|tip|shops?|supermarket)\b/i.test(title) && !/\b(post(er|pone)|blog|bank holiday|tip (of|for))\b/i.test(title);

const places: [RoomId, RegExp][] = [
  ['street', /\b(shop(s|ping)?|errands?|walk\w*|park|playground|school run|nursery run|driv\w*|petrol|gym|run|post office|chemist|collect\w*|pick(ing)? up|drop(ping)? off|appointment|physio|dentist|doctor)\b/i],
  ['kid', /\b(nap|bath|bedtime|teeth|story|nappy|play(ing)? with)\b/i],
  ['office', /\b(work\w*|invoice\w*|emails?|bills?|tax|accounts|clients?|meeting|paperwork)\b/i],
  ['living', /\b(film|tv|series|game|games|chess|read\w*|sofa|rest\w*|break)\b/i],
  ['me', /\b(sleep\w*|shower|lie down|lying down|migraine)\b/i],
];
/** Where someone is, from what they said they are doing. At home that is mostly the kitchen. */
export const roomFor = (title: string): RoomId => places.find(([, words]) => words.test(title))?.[0] ?? 'kitchen';
