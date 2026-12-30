/** When something that follows from something else is best done. */
export type When = 'now' | 'hour' | 'time' | 'today' | 'tomorrow' | 'whenever';
export interface Next { title: string; when: When }

/** What can't wait and what can, by what it says. The first that fits counts. */
const timing: { is: RegExp; when: When; why: string }[] = [
  { is: /\b(hang|hanging|peg|tumble ?dry\w*|dryer)\b/i, when: 'now', why: 'Soon is best, or the washing starts to smell damp.' },
  { is: /\b(put|pack)\b.*\b(fridge|freezer|food|shopping|leftovers|groceries)\b|\bleftovers\b/i, when: 'now', why: 'Soon is best, so the food stays cold.' },
  { is: /\b(rinse|soak|wipe|mop up)\b/i, when: 'now', why: 'It’s easiest before it dries.' },
  { is: /\b(wash(ing)? up|dishes|pans?|load (the )?dishwasher)\b/i, when: 'hour', why: 'It’s easier before it dries on, but you can sit down first.' },
  { is: /\b(empty|unload)\b.*\bdishwasher\b/i, when: 'today', why: 'It has to finish and cool down first.' },
  { is: /\biron(ing)?\b/i, when: 'tomorrow', why: 'It has to dry first, so this can wait.' },
  { is: /\bfold(ing)?\b|\bput\b.*\b(clothes|laundry|washing)\b.*\baway\b|\btake\b.*\b(clothes|laundry|washing)\b.*\b(in|down)\b/i, when: 'tomorrow', why: 'It has to dry first, so this can wait.' },
];
export const timeFor = (title: string) => timing.find((t) => t.is.test(title));

/** What usually comes after it. Only what is nearly always so: anything else they say themselves. */
const usual: { after: RegExp; next: string[] }[] = [
  { after: /\b(hang|hanging)\b.*\b(clothes|laundry|washing)\b|\b(clothes|laundry|washing)\b.*\bhung\b/i, next: ['Fold the clothes', 'Ironing'] },
  { after: /\bfold(ing)?\b|\biron(ing)?\b/i, next: ['Put the clothes away'] },
  { after: /\bdishwasher\b(?!.*\bempt)/i, next: ['Empty the dishwasher'] },
  { after: /\bwashing up\b|\bwash up\b/i, next: [] },
  { after: /\b(laundry|washing machine|wash the clothes|(?:the|a|do|put on) wash(?:ing)?|washing)\b/i, next: ['Hang up the clothes', 'Ironing'] },
  { after: /\b(food shop\w*|groceries|supermarket|shopping)\b/i, next: ['Put the shopping away in the fridge'] },
  { after: /\b(cook\w*|dinner|lunch|bake|baking)\b/i, next: ['Washing up', 'Put the leftovers in the fridge'] },
];
export const usualAfter = (title: string): Next[] => {
  const found = /\b(empty|unload)\b/i.test(title) ? undefined : usual.find((u) => u.after.test(title));
  return (found?.next ?? []).map((next) => ({ title: next, when: timeFor(next)?.when ?? 'today' }));
};
