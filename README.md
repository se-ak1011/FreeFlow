# Free-Flow

A private app for two partners, someone on their own, or two friends or housemates, with connected spaces:

- **Home**: the day and every space in one picture, in five layouts, or someone's own cards with a honeycomb of the spaces above them. Whatever the layout, everything is one press away: a space, the clock and the day each open over Home (`src/features/spaces/panel.tsx`) with what someone needs most in sight, nothing to unfold, and small buttons to the pages for the rest (`popups.tsx`). A space with something urgent in it has a gold line. Whoever prefers it makes their own mix of cards instead, with a chart of what is piling up. The bar has Home in the middle, with Me and Family on one side and Business on the other. People with little energy can add a card that says how much is enough for today; a partner only sees a low energy or flare tag, when one is put on.
- **The day** (`src/features/day`): at the top of Home, today in three columns, and hour by hour behind it. The routine, such as meals and brushing teeth, comes first; it moves a little for appointments, within the times someone allows for it. A to-do has no time unless someone gives it one: it is for any time that day, and nothing is planned in by itself. Everyone chooses whose day they look at. Pulling the lower edge of an appointment makes it longer, and the rest makes room; appointments never move by themselves.
- **Household**: a to-do list and shopping lists, shared by both. A to-do can have smaller tasks inside (the tables are `tasks` and `task_steps`), and a day, or none. Its dot is green, orange or red as someone sets it; only what has a limit, a deadline or something that belongs before an event, turns by itself as its day comes closer (`src/features/home/limits.ts`). What was moved to a later day waits until then (`limit_from` is the first day, `due_on` the last), and a deadline is in a banner on Home until someone adds it to a day. Finishing a task is one tap; who did it, how it went and how much that matters can be added after that: green, orange or red. Whoever writes a to-do can hide a surprise in it, words or a photo (`src/features/home/surprise.tsx`). The database hands it out only when the other person does the to-do, and until then tells them nothing.
- **Calendar**: a shared week, month and year with events in the colours of your own tags, next to tasks, reminders and payments. An event can hand out what has to be done before it as tasks. An event with an address opens the trip in Google Maps.
- **A time to talk** (`src/features/us/talk.ts`): someone asks for a time for a hard conversation and says what they need from it. The other says yes or another time, never a flat no, and it is in the calendar. The one who asks can also let the other choose when. There is help before (talking it through with Flow in private, `src/features/us/prepare.tsx` and `talk-prepare`: it can all come out first, and then Flow finds the point, the words, a way back when it drifts off and what the other reads beforehand; or three short sentences of their own, kept on that phone only), during (taking turns, and a break) and after.
- **The timer** (`src/features/busy`): pressing Timer on an appointment, a to-do or something of the routine tells the partner "busy: Dentist, since 10:05" until End, and the rest of the day moves along. Then it asks whether it is done, not yet, or done with something that comes next (`next.tsx`): the washing is done, now it has to be hung up. Move puts what is next an hour later, with a way back. Something someone doesn't enjoy is remembered for them alone, and from then on comes with something small and nice to do meanwhile, from their own profile and never tiring on a low day.
- **Profiles** (`src/features/profile`): a face, a birthday, work, hobbies, loves, sizes, wishes and small joys, next to how someone communicates. Birthdays are in the calendar by themselves, and Flow uses a profile for present ideas, which it keeps out of everything the partner can see.
- **Us**: a bridge for hard talks (each writes their side, Flow helps them meet), profiles, helplines, check-ins, goals and agreements. Suggestions, such as a date night, hang on the other's Home as a sticky note (`src/features/us/stickies.tsx`) and get a yes, a no or another time; a yes with a day goes in the calendar. A sticky note can also just say something. Once answered or read it is swiped away, and nothing of it is kept.
- **The kitchen** (`src/features/fridge`): the other side of the shopping list, for people who think in pictures. The first time someone opens Shopping it is offered once; after that the choice is in Settings. The fridge, freezer and cupboard are drawn in code, and food loses its colour as it runs out. It is filled with a short questionnaire (`kitchen.ts`), without Flow. A tap takes one off, planned meals take what they need by themselves, and what runs low or is missing for the meals of the week goes on the shopping list (`settle_kitchen` and `shop_for_low` in the database). What is ticked off there is full again.
- **Money**, shared by both, in three parts. Present: current (what someone last read in the account, plus what was planned since), incoming and outgoing. Home shows current and the next bills. Future: projections, how much is enough to live on and UK rules of thumb. Generational: savings for children. Each part has savings targets that say when you can afford each thing. Flow can talk a target through: what it is for, whether it can wait and what should come first. It only ever suggests a change to the plan, which someone has to accept. Wills and the like are kept out of the way under Family papers in Settings.
- **Me**: a journal, reflections and personal insights that only their owner can open.
- **Meals** (`src/features/meals`): what you eat on each day of the week, who cooks and what is easy enough for a tired day. One button puts what the week still needs on a shopping list, each thing once. Flow can plan the week, and the day shows what is for dinner.
- **Games** (`src/features/games`): sudoku, crossword, a word search and Snake, for in between. They are made on the phone, work without internet and stay as they were left. They are behind the controller at the top of Home. No points, no streaks. The clues of the crossword are in `words.ts`; keep out what could hurt on a hard day.
- **Kids** (set up in Settings): the parents' own videos and photos, colouring and a coin game, in a space of its own that only a PIN leads out of. It is calm and silent unless a parent switches reading out loud on, and it follows the child's age: a child who can't read yet chooses from pictures. Children pick what they would like to do today, and an octopus tells them what comes next in the routine, after the video that is playing. Parents choose jobs at home that earn points; children tap what they did, save up for their wishes and ask for them, and nothing counts until a parent says yes. A child can use the space on a parent's phone, or on a tablet of their own that a parent connects with a code. Such a tablet has an account without an email of anyone, which Row Level Security limits to that child's space. The Kids tab shows parents what a child sees right now (`src/features/kids/scene.ts`): the child's device tells it over the couple's own channel, and nothing of that is kept.
- **Business** (optional, switched on in Settings): business ideas with a logo, to-dos, a calendar of their own, photos and notes on paper, a tax pot and a receipt vault. Flow can be its business consultant (`src/features/business/consult.ts`): it reads the business with its photos and money, as far as someone allows, helps write a plan part by part and looks things up on the web, with links to where it found them. What is worth keeping goes into the plan after a tap (`business_pages`). Both partners see every business, and its money counts in the household's; one that belongs to one of them can only be changed by that person. Between housemates a business is private, unless they choose to run it together.

**Locked notes** keep passwords and codes, for one person or shared. They open with a personal PIN that the database checks, with longer and longer waits after wrong tries. Choosing or changing it takes a code from an email or the account's password, and so does the PIN that leads out of the kids' space. **While testing that is off**: a PIN is typed twice and that's it, which also means that anyone holding an unlocked phone can choose a new one (see [Before the app is public](docs/DEPLOYMENT.md#before-the-app-is-public)). The app cannot read their tables, and what is in them is encrypted with a key from Supabase Vault.

The **wallet** (`src/features/wallet`) has loyalty cards, which show their code to scan without a PIN, and health numbers, exemptions, passports, licences and IDs, whose numbers and photos open with the PIN of the locked notes and are encrypted in the same way. Names and end dates are readable without it, so that a reminder can come before something runs out. There are no bank cards in it and nothing is paid from it.

The **clock** (`src/features/clock`) has timers, shown as a slice that shrinks, and alarms. They are kept on the phone, need no connection, and ring when the app is closed: on Android like its own clock app, on iPhones through AlarmKit, which needs iOS 26. For a release on Google Play, `USE_EXACT_ALARM` in `app.json` has to be declared as an alarm feature.

**Who it is for** (`src/features/account/connect.tsx`, `relationships.kind`): with a partner everything is shared but Me. Someone alone has a space of their own, without Us and everything else for two; their goals are on Me. Two housemates share one space for to-dos, shopping, fridge, meals and what they put in the calendar for both, and each has a space of their own next to it for money, goals, kids, papers, routine and private to-dos and events (`useMine` against `useCouple`, in `session.tsx`). Which space a row is in decides who can see it, in the database. A new to-do or event asks "Who sees it?".

**One of a couple** can start alone (`src/features/us/alone.tsx`). Until the partner joins, Us has ideas for two, help to find the words for a hard talk, a check-in with yourself, and notes about the partner (`partner_notes`): birthday, sizes, what they love. Nobody but the writer ever reads those, also not after the partner joined.

**House bills** (`src/features/money/split.ts`): housemates split rent, energy, internet and so on, half each or another way. The app counts who owes whom until it is ticked off as paid back, and each one's part goes out of their own money by itself.

**Reminders** (`src/features/reminders`, in Settings) are off until someone wants them: before an event (from minutes to a week, as many as they like), one message about the day, or a moment chosen for one task. The phone schedules them itself, up to a month ahead, so nothing goes through a server. It learns about a partner's changes when the app is opened. What costs something when it is late, such as tax or a bill that someone pays by hand, is announced a week, three days and a day before, and again when it is late.

**Money, Business and Tax pot** open with the same PIN (`src/features/locked/money.tsx`), together, and stay open until the app has been away for three minutes. Until then Home, the calendar and the banners show no amounts. It is a lock on the screen of the app against people looking along: what someone may read is still decided by the database. It can be switched off under Settings, How it works.

**Only for you**: a to-do or something of the routine can be kept to one person (`private_to`). The database then hides it from the partner, with its tasks, that someone is busy with it and when it was done, and it is on the ring of that person. Shared ones are on the ring of the household, whoever does them. Only who wrote it can keep it to themselves.

**Yesterday and what repeats**: what had a time yesterday and isn't ticked off is asked about on Home until 14:00 and stands on Today (`src/features/day/yesterday.ts`, `left.tsx`). The ring of the household has two parts, the morning and the rest of the day; the one it is now is wider and lit (`lanesOf` in `rings.ts`). Things come back every day, on days of the week or once a month (`month_day`), and the clock next to a to-do gives it the next free time (`useOnClock`).

**Cells on Home**: Tax pot is inside Business, which the walk and the first time someone switches Business on tell (`taxInside` in `src/features/tour/stops.ts`). Move puts something an hour later, or as soon as there is room after that (`hourLater` in `src/features/day/plan.ts`). With a business, today has a cell too on Rings and Honeycomb (`useTodayCell` in `src/features/spaces/start.tsx`), so both rows have four; without one it is a button at the top.

**Home in one picture** (`src/features/spaces/home-view.tsx`) has five layouts (`src/features/day/tops.ts`): Honeycomb, how it is until someone chooses, with three wide rings (yourself, the two of you, the household) and every space as a cell under them; Horizon, half a ring with what is next by name; Tiles, the most important the largest; Just now, one thing large and the rest small; and Rings, the same clock (`src/features/day/rings-view.tsx`) with five spaces above it and five below. Flow is at the end of the tabs, and the + for a quick note at the bottom left. Migraine mode (`calmed` in `src/theme.ts`) makes every palette greyish and still; its switch is under Me and in Make it yours. The businesses have a cell, and a fourth ring only if someone chooses it (`src/features/day/ring-choice.tsx`): they are asked when they start using Business. The two clocks show all of today until the evening: what is ticked off gets small, what is over and isn't gets a gold line, and Flow asks whether it is done yet (`not-yet.ts`). The others show the next twelve hours (`src/features/day/track.tsx`). All of them show every space with how it is doing. The calendar, the clock and the money are drawn (`faces.tsx`). A child who is in their space now is shown as online, over the live line, and that is kept nowhere. A space opens in a panel over Home (`panel.tsx`), with a line to add to it at the bottom. What is needed most has everything in sight there (`popups.tsx`): the clock with its timers and alarms, which opens by holding the middle of the clock (a press there counts up, `src/features/clock/watch.tsx`), today behind the rings and the button at the top (`today.tsx`: the schedule with the regulars, and the to-dos apart from it), the night behind the moon at the top (Do Not Disturb, the sleep schedule and alarms), the month, and the to-dos with the shopping. Panels and sheets have the shape of a honeycomb cell (`src/components/organic.tsx`).

**The line of the day**: everything is a piece as long as it takes (`pieces.ts`), in the colour of whose it is. What has no time isn't on it, but in a list beside it, and what is next is never about a business. There are no words on it: beside it stands what is next, or what is under a finger, which can also slide along. A tap on an empty time adds something there.

**Adding anything** (`src/features/add`): one line behind the +, on the line of the day and in every panel. `sort.ts` reads what it is, when and how much from the words, on the phone and without a request. A to-do has no time unless someone gives it one: the day finds a gap for it (`planDay`), the business has a share of its own, what waits longest gets a turn, and what doesn't fit goes on to tomorrow.

**Mornings** (`src/features/day/morning.ts`): the day starts when someone says so. Flow greets them the first time they open the app, and what is planned for the morning moves along by as much as they got up later; appointments stay where they are. When someone was up is only for them. A sleep schedule on the Clock page sets the alarms.

**What can't wait** (`src/features/home/serious-banner.tsx`) is one slim line on Home above the day, in every layout, so that the clock keeps its size: to-dos marked so, or recognised by words such as tax, fine or passport, and bills that don't go by themselves (`money_items.by_hand`), which stay open until someone presses Paid. A to-do can also be only for its day (`let_go`): when that day is over it is gone.

**Nudges** (`src/features/us/use-nudge.ts`): a note on Home when the other one did a check-in or opened a bridge, and when it is ready to read. It comes from the shared data when the app opens, not as a push message, and says nothing of the answers.

**Flow** has a button on every page (`src/features/flow`). It knows the page someone is on and sees only what they allow, which leaves out their private space and the kids until they say otherwise, and never the locked notes. It adds, moves, changes and ticks off tasks, events, shopping, meals, reminders, routine, business to-dos and notes: right away with an undo when someone asks for it, after a tap when it is Flow's own idea or a deletion. The Edge Function only answers; the app turns that into changes (`steps.ts`) which it makes as the person themselves, so Row Level Security applies. Talks are kept (`flow_talks`, `talks.ts`), and so is what someone asks Flow to remember (`flow_memory`); only they can see and delete either. A question is saved before it is asked and the server puts the answer in the talk, so closing the app loses nothing.

A quick note is also a shortcut outside the app: an icon of its own on Android's home screen, and under the app's icon on iPhones. The native part is a local module, `modules/shortcut`. So is the switch for Do Not Disturb on Android (`modules/quiet`), which someone allows once on a page of the phone. An iPhone has no such thing for apps, so there it only silences Free-Flow (`silent` in `src/features/reminders`): no reminders, sticky notes, dots or banners until it is off. Alarms and timers always ring.

The first time someone opens the app, a short tour shows the way (`src/features/tour`). Settings has it again.

Notes anywhere can be typed or said out loud: the recording is kept, and the phone writes out the words. A card on Home and dots on the tabs show what a partner did or added and what is waiting.

How it looks is four palettes, each dark and light, five layouts for Home and a choice of letterings, under Make it yours. Everything someone makes themselves is there too, under Personalised: the cards on each page, colours of their own, shapes, tabs, and what the calendar and the clock look like (`src/app/(app)/personal.tsx`). What is free and what will be paid is in `docs/PLANS.md`.

One codebase for iOS and Android, built with Expo, TypeScript and Expo Router. The backend is Supabase (accounts, Postgres with Row Level Security, Edge Functions). Its AI features are called Flow in the app. They run on Claude, called only from the Edge Functions.

## Set up

You need Node 22.18 or newer and a Supabase project.

### 1. Database and AI functions

The easiest way is the **Deploy backend** workflow in GitHub Actions; see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#1-supabase). From a terminal it is:

```bash
npx supabase@2 login
```
```bash
npx supabase@2 link --project-ref YOUR_PROJECT_REF
```
```bash
npx supabase@2 db push
```
```bash
npx supabase@2 functions deploy --use-api
```

Then, in the Supabase dashboard:

1. **Edge Functions → Secrets**: add `ANTHROPIC_API_KEY`.
2. **Authentication → Emails**: replace the "Confirm sign up" and "Magic link or OTP" templates with the ones in `supabase/templates`. The app asks for a code, which the default templates don't contain, so sign-up and signing in with a code don't work without this step.
3. **Authentication → Emails → SMTP Settings**: connect an email service such as Resend. Supabase's built-in sender only reaches members of your own Supabase team, so nobody else receives a code. While testing without one, switch off **Confirm email** under **Authentication → Sign In / Providers**; the app then skips the code. Switch it back on before launch.

### 2. App

```bash
npm install
```
```bash
cp .env.example .env.local
```

It already holds the project URL and publishable key. Then:

```bash
npm run start:go
```

Scan the code with Expo Go. Use `npm start` once you have a development build, or `npm run web` for a browser.

## Environment variables

| Name | Where | Secret? |
| --- | --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | `.env.local`, `eas.json` | No |
| `EXPO_PUBLIC_SUPABASE_KEY` | `.env.local`, `eas.json` (publishable key) | No |
| `APP_VARIANT` | Set by each profile in `eas.json` | No |
| `ANTHROPIC_API_KEY` | Supabase Edge Function secrets | **Yes** |
| `ANTHROPIC_MODEL` | Supabase Edge Function secrets, optional | No |
| `FLOW_LIGHT` | Supabase Edge Function secrets, optional; `off` sends all of Flow's work to the main model, instead of the simple jobs to a lighter one first | No |
| `AI_DAILY_LIMIT` | Supabase Edge Function secrets, optional; requests per person per 24 hours, default 40 | No |

Secrets for GitHub Actions are listed in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Supabase supplies its own keys to the functions.

## Structure

```
src/app/            Screens. (auth) is signed out; (app)/(tabs)/home, us and me are the three spaces
src/features/       Data access and logic per area: account, home, us, me, ai
src/components/     Shared interface parts
src/lib/            Supabase client, data loading, dates, types, error texts
supabase/migrations One file each for accounts, home, us and me
supabase/functions  bridge, personal-insight, money-think, talk-prepare, flow, business-consult, snap
supabase/tests      Tests of who can see what
```

## How privacy works

The database enforces privacy, not the app:

- Shared rows belong to a relationship and are open only to its current members.
- Everything in Me belongs to one person. No rule lets a partner in.
- Check-in answers stay hidden until both partners have submitted, and are then locked.
- What someone writes for a bridge can only ever be read by that person. The other sees what Flow makes of it, and never whether they have written.
- Both sides of a bridge are read for danger first. If there is any, the bridge stops, only the person at risk sees a note with support, and the other sees the same as when it simply isn't finished. The helpline numbers are fixed in `src/features/us/bridge.ts`: check them now and then.
- AI results can only be written by the Edge Functions, so nobody can forge one.
- A recording can be opened only by whoever can see the note it belongs to. What someone has seen of the news is theirs alone.
- After a change the app tells the couple's other phones, and a connected child's tablet, that something changed, over a private Supabase Realtime channel that only they can join. It never says what: each device loads what it may see itself (`src/lib/live.ts`).
- The kids' space shows nothing from the other spaces, and no link or back button leads out of it.
- A child's own tablet can read that child's profile, points and wishes and the photos and videos for the kids. It can't give itself points, set prices, remove files or make other accounts, and a parent can disconnect it at any time.
- After a partner leaves, a new partner can never join the old shared history.
- The bridge never reads anything from Me. Personal insights never read anything shared.

AI features send the text shown on that screen, or the receipt photo, to Anthropic when the person presses the button. The default model requires Anthropic's 30-day data retention, so mention that in your privacy policy.

Voice notes are written out by the phone's own speech service (on the phone itself on an iPhone; by Google's or the maker's service on Android), not by Anthropic.

How long it takes to an appointment is worked out on the phone (`src/features/calendar/way.ts`), from the distance: the phone's own maps look up the address, and where someone is never leaves the phone.

The money projections are estimates, not advice. The UK limits behind them (ISAs, Inheritance Tax) are in `rules` in `src/features/money/plans.ts` and in the texts next to it: check them every April.

## Checks

```bash
npm run typecheck && npm run lint && npm test && npm run check:config
```

The database tests need Docker:

```bash
npx supabase@2 start
```
```bash
npm run test:db
```

## Not in version 1

Push notifications (reminders appear in the app; the red tag is meant for them), repeating tasks, offline use, bank connections.
