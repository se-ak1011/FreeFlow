import type { Age } from '../features/kids/ages.ts';
import type { Language } from '../features/kids/words.ts';
import type { PageKey } from '../components/templates.ts';
import type { Area, Style, Tone, Urgency } from '../theme.ts';

// Row shapes for the tables in supabase/migrations.

export interface Profile { id: string; display_name: string }
/** Who someone is, in their own words. Both read it, and only they write it. */
export interface AboutMe {
  user_id: string; photo_path: string | null;
  /** 1990-05-14, or --05-14 without the year. Empty if they don't say. */
  birthday: string;
  bio: string; job: string; hobbies: string; loves: string; food: string; avoid: string; sizes: string; wishes: string;
  /** Small things they enjoy while they wait for something. */
  breaks: string[];
}
/** How the code on a card is written, named as the camera does. */
export type CodeType = 'aztec' | 'ean13' | 'ean8' | 'qr' | 'pdf417' | 'upc_e' | 'datamatrix' | 'code39' | 'code93' | 'itf14' | 'codabar' | 'code128' | 'upc_a';
/** What the wallet shows of a card. Only a loyalty card has a `code`: the rest is behind the PIN. */
export interface WalletCard {
  id: string; user_id: string; /** Set when the other one sees it too. */ relationship_id: string | null;
  kind: 'loyalty' | 'health' | 'id' | 'other'; title: string; expires_on: string | null; code: string; code_type: CodeType | '';
}
/** What someone wrote about their partner. The partner never sees it. */
export type PartnerNotes = Omit<AboutMe, 'user_id' | 'photo_path' | 'breaks'> & { name: string };
/** Something someone started. It goes on until `ended_at`. */
export interface Activity {
  id: string; person_id: string; kind: 'event' | 'work' | 'routine' | 'task' | 'todo' | 'free'; item_id: string | null; title: string;
  day: string; started_at: string; /** When it was meant to be over. */ ends_about: string | null; ended_at: string | null;
}
/** A couple, someone alone, or two friends or housemates. Those each have a space of their own next to the shared one. */
export type SpaceKind = 'couple' | 'solo' | 'housemates';
export interface Relationship { id: string; kind: SpaceKind; check_in_every_days: number; closed: boolean; /** What was in the account, and on which day someone looked. */ balance: number | null; balance_on: string | null }
export interface Invitation { id: string; code: string; expires_at: string; accepted_at: string | null }

/** A to-do. The word in the database is from before it had tasks inside. */
export interface Task {
  id: string; /** The space it is in. */ relationship_id?: string; title: string; description: string; assigned_to: string | null; /** Only this person sees it. */ private_to?: string | null;
  due_on: string | null; completed_at: string | null; created_by: string | null; created_at: string;
  /** The day the time limit was set. */
  limit_from: string | null;
  /** Gone after its day if it wasn't done, instead of staying on the list. */
  let_go: boolean;
  /** Whether it costs something when it is late, such as a fine. Null if nobody said. */
  serious?: boolean | null;
  /** How urgent it was made to begin with. `urgency` is about how it ended. */
  start_urgency: Urgency;
  /** The event it has to be done for. */
  event_id: string | null; event: { title: string } | null;
  /** Something said about it, next to the description. */
  voice_path: string | null;
  /** Nobody means both of you. */
  completed_by: string | null;
  outcome: string; outcome_at: string | null; urgency: Urgency | null; outcome_voice_path: string | null;
  /** The tasks inside it. */
  steps: TaskStep[];
}
export interface TaskStep { id: string; title: string; place: number; done_at: string | null }
/** Something hidden in a to-do for the other person. You only ever get your own, and those you earned. */
export interface Reward { id: string; task_id: string; made_by: string; words: string; photo_path: string | null; won_by: string | null; won_at: string | null; task: { title: string } | null }
/** How a task ended. */
export type Outcome = Pick<Task, 'completed_by' | 'outcome' | 'urgency' | 'outcome_voice_path'>;
export interface ShoppingItem {
  id: string; list_id: string; name: string; quantity: string; purchased_at: string | null;
  /** It came on the list by itself: empty when it ran low, or else the meal it is for. */
  why?: string | null;
}
export interface ShoppingList { id: string; name: string; shopping_items: ShoppingItem[] }
/** A house bill of two housemates. `payer_share` is the part of the one who pays it, in percent. */
export interface SplitBill {
  id: string; title: string; category: string; amount: number; repeats: Repeats; starts_on: string; ends_on: string | null;
  paid_by: string; payer_share: number; created_at: string;
  dues: SplitDue[];
}
/** One time it came: what it was, if that was different, and when the other paid their part back. */
export interface SplitDue { due_on: string; amount: number | null; settled_at: string | null }
export type EventRepeat = 'once' | 'weekly' | 'monthly' | 'yearly';
export interface HouseEvent {
  id: string; /** The space it is in. */ relationship_id?: string; title: string; description: string; event_date: string;
  start_time: string | null; end_time: string | null; assigned_to: string | null;
  tag_id: string | null;
  /** Last day, if it takes more than one. */
  end_date: string | null;
  repeats: EventRepeat;
  /** Last day it can still start again. */
  repeats_until: string | null;
  /** Where it is, for the way there. */
  place: string; voice_path: string | null; created_by: string | null; created_at: string;
}
/** `color` is one of the calendar's tag colours. */
export interface EventTag { id: string; /** The space it is in. */ relationship_id?: string; name: string; color: string }
export type NoteKind = 'note' | 'info' | 'reminder';
export interface HouseholdNote {
  id: string; kind: NoteKind; title: string; body: string; remind_on: string | null; done_at: string | null;
  voice_path: string | null; created_by: string | null; created_at: string;
}

/** Private when `owner_id` is set, shared when `relationship_id` is. */
export interface QuickNote {
  id: string; owner_id: string | null; relationship_id: string | null; body: string; created_by: string | null; created_at: string;
  voice_path: string | null;
}

/** A child's profile: no login, and only the parents fill it. */
export interface Child { id: string; name: string; animal: string; /** What titles are written with in their space. */ letters: string; age: Age; backdrop: string; /** Whether menus and games talk by themselves. */ sounds: boolean; /** What is written and said in there. */ language: Language }
export interface KidItem { id: string; kind: 'video' | 'photo'; title: string; path: string; /** Which drawing it shows the real one of, such as `motorbikes/tourer`. */ about: string | null }
export interface KidJob { id: string; /** Null: for all the kids. */ child_id: string | null; title: string; points: number; daily: boolean; picture: string | null }
export interface KidWish { id: string; child_id: string; title: string; /** Null until a parent says how many points it takes. */ cost: number | null; asked_at: string | null; got_at: string | null; created_at: string; picture: string | null }
/** Something a child would like to do on a day. */
export interface KidWant { id: string; child_id: string; title: string; picture: string | null; day: string; answer: 'yes' | 'no' | null; at: string | null; created_at: string }
/** What comes back on most days. Monday is 1. */
export interface RoutineItem { id: string; title: string; picture: string | null; starts: string; minutes: number; /** Between which times it may move, if someone said so. */ earliest?: string | null; latest?: string | null; /** Nobody chose when. `starts` means nothing then. */ any_time?: boolean; /** Nobody said how long it takes. `minutes` is a guess then. */ open_end?: boolean; /** Only this person sees it. */ private_to?: string | null; days: number[]; /** Once a month, on this day. `days` means nothing then. */ month_day?: number | null; for_kids: boolean; /** Null: all the kids. */ child_id: string | null }
/** What is different on one day, for something of the routine or a task. */
export interface DayMark { day: string; item_id: string; at: string | null; /** How long it takes that day. */ minutes?: number | null; /** `today`: put on this day, without a time. */ state: 'done' | 'skipped' | 'today' | null }
export interface KidPoint { id: string; child_id: string; job_id: string | null; title: string; points: number; approved_at: string | null; created_at: string }
export interface KidTablet { user_id: string; child_id: string; created_at: string }
export interface KidProgress { id: string; child_id: string; activity: 'coins' | 'colouring' | 'video' | 'learn'; detail: string; score: number | null; total: number | null; created_at: string }

export type ProfileField =
  | 'communication_style' | 'personality' | 'emotional_needs' | 'conflict_responses'
  | 'communication_difficulties' | 'common_misunderstandings' | 'sensitivities'
  | 'receiving_difficult_info' | 'stress_reactions' | 'expressing_frustration' | 'conflict_resolution';
export type CommunicationProfile = { user_id: string } & Record<ProfileField, string>;

/** What comes out of a bridge, for both. The keys in `underneath` and `views` are the two people. */
export interface BridgeResult {
  underneath: Record<string, string>;
  shared: string[];
  differences: { about: string; views: Record<string, string> }[];
  way_in: string;
}
/** Kinds of danger that come before any bridge. */
export type Danger = 'violence' | 'control' | 'sexual' | 'self_harm' | 'child';
export interface BridgeWords { happened: string; feelings: string; needs: string }
/** Your own side, with what is meant for you alone. Nobody can load someone else's. */
export interface BridgeSide extends BridgeWords { sent_at: string | null; say: { words: string; why: string } | null; help: Danger[] | null }
export interface Bridge {
  id: string; topic: string; created_by: string; created_at: string; opened_at: string | null; finished_at: string | null;
  result: BridgeResult | null; bridge_sides: BridgeSide[];
}

/** What someone said about a suggestion. `day` and `starts` only come with another time. */
export interface SuggestionNote { id: string; author_id: string; said: 'yes' | 'no' | 'time' | 'note'; body: string; day: string | null; starts: string | null; created_at: string }
/** Something nice that isn't a to-do. `asked_by` came up with the time it is about now, so the other one answers. */
export interface Suggestion {
  id: string; title: string; note: string; day: string | null; starts: string | null; state: 'open' | 'yes' | 'no'; created_by: string; asked_by: string;
  /** Without a question it is just a note to read. */ asks: boolean; /** A time for a hard conversation. */ talk: boolean; /** Whose Home it is off. */ gone_for: string[];
  changed_by: string; changed_at: string; created_at: string; event_id: string | null; suggestion_notes: SuggestionNote[];
}

export interface CheckIn { id: string; created_by: string | null; created_at: string }
export interface CheckInResponse {
  user_id: string; feeling: number | null; heard: number | null; supported: number | null;
  difficulties: string; appreciation: string; improve: string; commitments: string; submitted_at: string | null;
}
export interface Submission { activity_id: string; user_id: string; submitted_at: string }

export type GoalCategory = 'communication' | 'household' | 'time_together' | 'conflict' | 'other';
export interface Commitment { id: string; body: string; assigned_to: string | null; done_at: string | null }
export type Rating = 'struggling' | 'mixed' | 'on_track';
export interface GoalReview { id: string; author_id: string | null; rating: Rating; note: string; created_at: string }
export interface Goal {
  id: string; kind: 'goal' | 'agreement'; category: GoalCategory; title: string; description: string;
  target_on: string | null; status: 'active' | 'completed'; goal_commitments: Commitment[]; goal_reviews: GoalReview[];
}

export interface JournalEntry { id: string; entry_date: string; title: string; body: string; category: string | null; voice_path: string | null }
export type ReflectionKind = 'emotion' | 'experience' | 'thought' | 'relationship' | 'difficulty' | 'goal';
export interface Reflection { id: string; kind: ReflectionKind; body: string; mood: number | null; created_at: string }
export interface Insight {
  id: string; prompt: string; created_at: string;
  result: {
    reflection: string;
    patterns: { pattern: string; evidence: string }[];
    emotions: string[];
    questions: string[];
    next_step: string | null;
    safety: string | null;
    entries_used: number;
    entries_found: number;
  };
}

export type Repeats = 'once' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
/** `skips`: days it doesn't count, because that time was different. `split`: the house bill this is someone's part of. */
export interface MoneyItem {
  skips?: string[]; split?: string;
  id: string; direction: 'in' | 'out'; title: string; amount: number; category: string; repeats: Repeats;
  starts_on: string; ends_on: string | null; paid_by: string | null;
  /** Someone has to pay it themselves. The rest goes by itself. */
  by_hand?: boolean;
  /** Everything due up to this day is paid, and when the last one was. Only for `by_hand`. */
  paid_until?: string | null; paid_on?: string | null;
}

/** Money put away or owed, what goes into it each month and what it should become. `growth` in percent a year. */
export interface Pot {
  id: string; kind: string; title: string; balance: number; monthly: number; growth: number;
  target: number | null; target_on: string | null; owner_id: string | null;
  /** The page of Money its target is on. */
  horizon: Horizon;
}

export type Horizon = 'present' | 'future' | 'generations';

export type Stage = 'idea' | 'building' | 'running' | 'paused';
export interface BusinessTask extends Pick<Task, 'id' | 'title' | 'description' | 'due_on' | 'limit_from' | 'start_urgency' | 'serious' | 'completed_at' | 'event_id' | 'event'> { business_id: string }
export type BusinessEvent = Omit<HouseEvent, 'assigned_to' | 'tag_id' | 'voice_path' | 'created_by' | 'created_at'> & { business_id: string };
export interface BusinessEntry {
  id: string; business_id: string; direction: 'in' | 'out'; title: string; amount: number; happened_on: string; category: string;
  paid: boolean; tax_rate: number; business_share: number; receipt_path: string | null; needs_review: boolean;
}
/** Private when `owner_id` is set, shared when `relationship_id` is. */
export interface Business {
  id: string; owner_id: string | null; relationship_id: string | null; name: string; about: string; stage: Stage;
  tax_rate: number; created_by: string | null; logo_path: string | null; /** Whether the logo needs something dark behind it. */ logo_dark: boolean;
  business_tasks: BusinessTask[]; business_events: BusinessEvent[]; business_entries: BusinessEntry[]; business_photos: BusinessPhoto[]; business_pages: BusinessPage[];
}
export type PlanPart = 'idea' | 'customers' | 'offer' | 'others' | 'reach' | 'money' | 'steps';
export interface Source { title: string; url: string }
/** A part of the business plan, or, without a part, something that was found out. */
export interface BusinessPage { id: string; business_id: string; part: PlanPart | null; title: string; body: string; sources: Source[]; created_at: string }
/** What Flow says as a business consultant. `keep` and `todos` are only offered. */
export interface Consult {
  reply: string; question: string | null; answers: string[]; keep: { part: PlanPart | 'research'; title: string; body: string }[];
  todos: { title: string; details: string | null; day: string | null; urgency: Urgency | null }[]; sources: Source[]; safety: string | null;
}
export interface BusinessPhoto { id: string; business_id: string; path: string; caption: string; created_at: string }
export interface ReceiptReading {
  shop: string | null; total: number | null; date: string | null; category: string; business_share: number; needs_review: boolean;
}

/** `budget`: how many things are still enough for that day. */
export interface EnergyDay { day: string; level: number | null; budget: number | null; symptoms: string[]; quiet: boolean }
export interface EnergyTag { user_id: string; kind: 'low' | 'flare'; message: string; until: string }

export type ChartStyle = 'ring' | 'pie' | 'petals' | 'rainbow' | 'bars' | 'strip' | 'piles' | 'mountains' | 'bubbles' | 'garden' | 'jars' | 'beads' | 'numbers';
/** A card someone put on a page. */
export interface Placed {
  id: string; wide?: boolean; chart?: ChartStyle;
  /** Shows only the title until it is tapped. */
  folded?: boolean;
  /** Instead of the card's usual colour. */
  tone?: Tone;
}

/** When someone got up, and how they were if they said so. Only they can see it. */
export interface Morning { day: string; up: string; felt: 'good' | 'tired' | 'poorly' | null }

export interface PersonalSettings {
  palette: string; lettering: string; work_lettering: string; style: Style;
  /** Photos from the first version of this feature, which is off for now. Kept so that deleting an account removes them. */
  backgrounds: Partial<Record<Area, string>>;
  layouts: Partial<Record<PageKey, Placed[]>>; money: boolean; business: boolean; energy: boolean;
}

/** What Flow makes of a savings target. Targets are called T1, T2 and so on, as in what was sent. */
export interface Thought {
  reply: string; question: string | null; answers: string[];
  suggestion: { why: string; changes: { target: string; page: Horizon | null; monthly: number | null }[] } | null;
  safety: string | null;
}

export type MealKind = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export interface Meal {
  id: string; day: string; meal: MealKind; title: string; ingredients: string[]; notes: string;
  /** For days with little energy. */
  easy: boolean;
  /** The ingredients were put on a shopping list. */
  shopped: boolean;
  /** What it took was taken off what is in the kitchen. */
  used?: boolean;
  /** Nobody means both of you. */
  cook_id: string | null;
}

export type FlowPage = 'home' | 'day' | 'games' | 'routine' | 'household' | 'tasks' | 'shopping' | 'meals' | 'calendar' | 'us' | 'suggestions' | 'talk' | 'bridge' | 'help' | 'check_ins' | 'goals' | 'profiles' | 'money' | 'papers'
  | 'me' | 'journal' | 'reflections' | 'insights' | 'business' | 'business_calendar' | 'tax' | 'clock' | 'reminders' | 'notes' | 'locked_notes' | 'wallet' | 'kids' | 'look' | 'settings';
/** Something Flow does or offers. `ref` is the thing it changes, or the list or business it adds to. */
export interface FlowAction {
  does: 'add' | 'change' | 'done' | 'remove'; /** A task is a to-do, and a step one of the tasks inside it. */
  kind: 'task' | 'step' | 'suggestion' | 'event' | 'shopping' | 'reminder' | 'note' | 'todo' | 'routine' | 'meal' | 'memory';
  ref: string | null; title: string | null; details: string | null; day: string | null; time: string | null; until: string | null; days: number[] | null;
  who: 'reader' | 'partner' | 'both' | null; repeats: EventRepeat | null; urgency: Urgency | null; clear: ('day' | 'time')[];
  /** For a meal: which one, what it takes, and whether it is easy to make. For a task, `items` are the tasks inside it. */
  meal: MealKind | null; items: string[]; easy: boolean | null;
  /** For a task: missed is missed. */
  let_go?: boolean | null;
  /** For a task or todo: late costs something. */
  serious?: boolean | null;
  /** The reader asked for exactly this. */
  sure: boolean;
}
/** What someone takes into a hard talk. `about` is all the other one reads, when they are asked for a time. */
export interface Draft { point: string; words: string; back: string; about: string; need: 'heard' | 'understand' | 'solve' | 'close' }
export interface Prepared { reply: string; question: string | null; answers: string[]; draft: Draft | null; safety: string | null }
/** What Flow says when someone talks to it. */
export interface FlowAnswer { reply: string; next: string[]; actions: FlowAction[]; open: FlowPage | null; safety: string | null }
/** Something Flow found in a photo of a letter, a bill or the like. `day` is also the last day to do or pay it. */
export interface SnapItem {
  kind: 'event' | 'task' | 'bill' | 'income' | 'shopping' | 'todo' | 'earned' | 'spent'; title: string; details: string | null; day: string | null; time: string | null; until: string | null;
  repeats: Repeats | null; amount: number | null; category: string | null; /** The name of the business it is for, if it is. */ business: string | null;
  /** For income: whose it is. */ who: 'reader' | 'partner' | null; /** For what a business earned: whether the money is there. */ paid: boolean | null; /** For what a business bought. */ share: number | null; unsure: boolean; /** Which photo it is on, from 1. */ photo: number | null;
  /** Of a bill: paid by itself. */
  auto?: boolean | null;
}
export interface SnapReading { what: string; items: SnapItem[]; note: string | null; /** Where it belongs instead. */ open: 'wallet' | null }
/** Something Flow keeps in mind for one person. */
export interface FlowMemory { id: string; body: string; created_at: string }

export type FridgePlace = 'freezer' | 'shelf' | 'drawer' | 'door' | 'cupboard';
/** Something in the kitchen. `level` is how much is left, in percent. At 0 it is missing. */
export interface FridgeItem { id: string; name: string; picture: string; place: FridgePlace; level: number; changed_at: string;
  /** How many there are when it is full, or how many times it lasts. */
  pack: number | null;
  /** Always wanted here: it goes on the shopping list by itself. */
  staple: boolean }
