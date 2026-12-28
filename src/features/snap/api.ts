import type { ImagePickerAsset } from 'expo-image-picker';
import { readSnap } from '@/features/ai/api';
import { businesses as allBusinesses } from '@/features/business/api';
import { canChange } from '@/features/business/whose';
import { eventsBetween, openTasks, shoppingLists } from '@/features/home/api';
import { moneyItems } from '@/features/money/api';
import type { Look } from '@/features/flow/about';
import { addDays, fromDay, today } from '@/lib/dates';
import { photoForFlow } from '@/lib/photos';
import type { SnapReading } from '@/lib/types';
import type { Shop } from './snap';

/** Lets Flow read photos. It hears what is in the app already, for as far as someone lets it look, so that nothing goes in twice. */
export async function readPhotos(photos: ImagePickerAsset[], on: Look[], { money, business, me, partner, here }: { money: boolean; business: boolean; me: { id: string; display_name: string }; partner: string | null; /** The business someone is looking at. */ here?: string }): Promise<{ reading: SnapReading; shops: Shop[] }> {
  const now = today();
  const [pictures, events, tasks, lists, bills, shops] = await Promise.all([
    // The small print counts here.
    Promise.all(photos.map((p) => photoForFlow(p, 1800))),
    on.includes('home') ? eventsBetween(now, addDays(now, 180)) : [], on.includes('home') ? openTasks() : [], on.includes('home') ? shoppingLists() : [],
    money && on.includes('money') ? moneyItems() : [], business ? allBusinesses() : [],
  ]);
  const mine = shops.filter((b) => canChange(b, me.id));
  // Flow hears of the businesses it may look at, and of the one the photo was taken for.
  const told = mine.filter((b) => on.includes('business') || b.id === here);
  const known = [
    ...events.map((e) => `Event: ${e.title}, ${e.event_date}${e.start_time ? ` ${e.start_time.slice(0, 5)}` : ''}${e.repeats === 'once' ? '' : `, ${e.repeats}`}`),
    ...tasks.map((t) => `To-do: ${t.title}${t.due_on ? `, by ${t.due_on}` : ''}`),
    ...told.flatMap((b) => b.business_entries.filter((e) => e.happened_on >= addDays(now, -90)).map((e) => `${b.name}, ${e.direction === 'in' ? 'earned' : 'spent'}: ${e.title}, £${e.amount}, ${e.happened_on}`)),
    ...told.flatMap((b) => b.business_tasks.filter((t) => !t.completed_at).map((t) => `${b.name}, to-do: ${t.title}`)),
    ...bills.filter((b) => (!b.ends_on || b.ends_on >= now) && (b.repeats !== 'once' || b.starts_on >= addDays(now, -60))).map((b) => `${b.direction === 'out' ? 'Bill' : 'Income'}: ${b.title}, £${b.amount}, ${b.repeats} from ${b.starts_on}`),
    ...lists.flatMap((l) => l.shopping_items.filter((i) => !i.purchased_at).map((i) => `To buy: ${i.name}`)),
  ].join('\n').slice(0, 20_000);
  const reading = await readSnap({ photos: pictures, today: `${fromDay(now).toLocaleDateString('en-GB', { weekday: 'long' })} ${now}`, reader: me.display_name, partner, money, businesses: told.map((b) => b.name).slice(0, 20), here: told.find((b) => b.id === here)?.name ?? null, known });
  return { reading, shops: mine.map(({ id, name, tax_rate }) => ({ id, name, tax_rate })) };
}
