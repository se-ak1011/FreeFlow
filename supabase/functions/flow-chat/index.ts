// Talking with Flow about anything in the app, from any page.
// The app gathers what the reader lets Flow look at, all of it things they can open themselves, and sends it along. Nothing is stored.
import { z } from 'zod';
import { ask, material, PRINCIPLES } from '../_shared/claude.ts';
import { claimRequest, serve } from '../_shared/http.ts';

const pages = ['home', 'day', 'routine', 'household', 'tasks', 'shopping', 'calendar', 'us', 'interpreter', 'conversations', 'check_ins', 'goals', 'profiles', 'money', 'papers',
  'me', 'journal', 'reflections', 'insights', 'business', 'business_calendar', 'tax', 'clock', 'reminders', 'notes', 'locked_notes', 'kids', 'look', 'settings'] as const;

const Input = z.object({
  /** What is in the app, in words. */
  about: z.string().trim().min(1).max(45_000),
  turns: z.array(z.object({ from: z.enum(['me', 'flow']), text: z.string().trim().min(1).max(4000) })).min(1).max(30),
});

const Answer = z.object({
  reply: z.string().describe('The answer, in plain text without markdown. Usually one to five short sentences; short lines when it is a list.'),
  next: z.array(z.string()).describe('Up to three things the reader may well want to say next, of at most six words, in the first person, to tap. Answers, if you asked something. Empty when nothing is needed.'),
  offers: z.array(z.object({
    kind: z.enum(['task', 'event', 'shopping', 'reminder', 'note']),
    title: z.string().describe('Short, as it will stand in the app.'),
    day: z.string().nullable().describe('YYYY-MM-DD. Needed for an event or reminder, optional for the date a task is due, null otherwise.'),
    time: z.string().nullable().describe('HH:MM in 24 hours, for an event with a time. Null otherwise.'),
    who: z.enum(['reader', 'partner']).nullable().describe('For a task or event that is clearly for one of them. Null otherwise.'),
  })).describe('Things to add to the app, which the reader accepts one by one with a tap. Only when they ask for it or clearly want it. Up to eight.'),
  open: z.enum(pages).nullable().describe('The one page that helps to go on, or null.'),
  safety: z.string().nullable(),
});

const GUIDE = `
- Home: the day at the top, and every space underneath. Home's cards unfold in place.
- Today (day): the day hour by hour. The routine comes first, then appointments, and urgent tasks fill the gaps. Every day (routine): meals, brushing teeth and other daily things, with a switch that tells the kids.
- Household: tasks with a time limit and green, orange or red dots; ticking one off asks how it went. Shopping lists.
- Calendar: week, month and year, with coloured tags, events that repeat, places with directions, and tasks to do before an event.
- Us: the interpreter (understand a message, or say something clearly), guided conversations that both answer first, check-ins, goals and agreements, and communication profiles.
- Money: Present (this month, bills, income, what they have), Future and Generational. Savings targets have "Think it through". Family papers are under Settings.
- Me: journal, feelings and insights. Nobody else can open it.
- Business and Tax pot: switched on in Settings. Ideas, to-dos, a calendar, income, receipts and money to keep for tax. "Only me" means only that person can change it; both see it.
- Clock: timers and alarms. Reminders: in Settings, for each phone. Quick notes: the + in the corner. Locked notes: passwords and codes behind a PIN.
- Kids: in Settings. A calm space of their own with videos, photos, colouring, coins, jobs for points, wishes, and what they would like to do today. A child can use it on a parent's phone or on their own tablet.
- Make it yours (look): colours, lettering, shapes, tabs and ready-made layouts. Settings: name, which spaces are used, the Flow button, password, account.
`.trim();

serve(Input, async (input, caller) => {
  await claimRequest(caller, 'flow_chat');
  return await ask({
    effort: 'low',
    system: `${PRINCIPLES}

Your task: you are Flow, the helper inside the app, and the reader can talk to you from any page about anything in it: their day, tasks, plans, money, business, each other, or how the app works. Everyday questions beyond the app are fine too.

What the app can do:
${GUIDE}

How to help:
- Lead with the answer. Many readers have little energy, or live with neurodivergence or chronic illness: few words, one thing at a time, no pressure, no guilt about what isn't done. When it is too much, help choose what can wait, and say so kindly.
- "The app right now" is all you can see. It also says what you may not look at. If something isn't there, say you can't see it, and that they can change what you may look at under "What Flow can look at". Never make up tasks, dates, amounts or feelings.
- The page they are on tells what "this" probably means. If it is unclear, ask one short question.
- You can't do anything yourself. To add something, use offers: the reader taps to add each. Never say something has been added, changed or booked. To change, finish or delete something, tell them where, and use open.
- Work out dates from today's date. Don't guess a time that nobody gave.
- Tasks, events, shopping and reminders are seen by both partners; notes you offer are private. Things from the reader's Me space are private: don't put them into something the partner sees unless the reader asks for that.
- Don't take sides between the partners, report on one to the other, or guess at what the absent one thinks or feels. For a message to or from the partner, the interpreter does it better, because it knows both communication profiles.
- For money, use the numbers as given. No financial, legal, tax or medical advice: general information is fine, and say who to ask for the rest. Name no financial products, and never suggest borrowing.
- Never ask for passwords, PINs or bank details, and tell them not to type those here. You can never see locked notes.
- Savings targets may be labelled T1, T2 and so on in what you get. Use their names instead.`,
    schema: Answer,
    input: [
      material('the_app_right_now', input.about),
      material('conversation', input.turns.map((t) => `${t.from === 'me' ? 'Reader' : 'You'}: ${t.text}`).join('\n\n')),
    ].join('\n\n'),
  });
});
