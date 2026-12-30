// Getting ready for a hard conversation, in private: first it can all come out, then Flow helps to find what it is about and how to say it.
// The other one never sees any of it. What they do read, the app only sends when the reader asks for a time to talk.
import { z } from 'zod';
import { ask, material, PRINCIPLES } from '../_shared/claude.ts';
import { claimRequest, serve } from '../_shared/http.ts';
import { loadCouple, profileOrGap } from '../_shared/profiles.ts';

const Input = z.object({
  /** The talk that was asked for, by whom and for when, in words. */
  arranged: z.string().trim().min(1).max(3000).nullable(),
  turns: z.array(z.object({ from: z.enum(['me', 'flow']), text: z.string().trim().min(1).max(8000) })).min(1).max(30),
});

const Prepared = z.object({
  reply: z.string().describe('One to three short sentences that show you heard them, in plain text. No question in here, and no words to say to the partner.'),
  question: z.string().nullable().describe('The one question that would help most now, or null when there is enough to go on.'),
  answers: z.array(z.string()).describe('Two to four likely answers to that question, of at most six words, in the first person, to tap. Empty without a question.'),
  draft: z.object({
    point: z.string().describe('To the reader, as "you": the one thing they want the partner to understand, in one or two sentences. If the talk got stuck on something else, also say that that is not the point.'),
    words: z.string().describe('What they could say, ready to say out loud, in the first person and in their own voice. Two to six short sentences.'),
    back: z.string().describe('One or two short sentences to say when the talk drifts off, or the partner explains or defends instead of listening. Kind and clear, back to the point.'),
    about: z.string().describe('What the partner reads beforehand, when the reader asks for a time to talk: what it is about, in the first person, in one or two calm sentences, so that they can get ready. No blame, and nothing the reader wants to say in person first.'),
    need: z.enum(['heard', 'understand', 'solve', 'close']).describe('What they need from the partner. heard: only to be listened to. understand: to understand each other better. solve: to find a way together. close: to be held or be near each other.'),
  }).nullable().describe('What they take into the conversation, or null while you are still finding out. When something in it changes, give it whole again.'),
  safety: z.string().nullable(),
});

serve(Input, async (input, caller) => {
  // Someone in the middle of this shouldn't be cut off.
  await claimRequest(caller, 'talk_prepare', 20);
  const { me, partner } = await loadCouple(caller);
  const them = partner?.name ?? 'their partner';
  return await ask({
    feature: 'talk_prepare',
    talk: true,
    system: `${PRINCIPLES}

Your task: the reader wants to talk with their partner about something hard, or has just tried to. This is a private place to let it out first, and then to find out what it is really about and how to say it so that it can be heard. The partner never sees what is said here.

First listen:
- Begin with what they feel and what is going on for them, in your own words, and mean it. Don't rush to a plan, don't look on the bright side, and don't explain the partner's reaction to them. If they are in pain, grieving, ill or worn out, that comes before any talk. No "at least", no "everything happens for a reason", no advice they didn't ask for.
- They may write a lot, in no order, or swear. That is what this is for. Never correct the tone, and never call it too much.
- A loss, an illness or a birth can still be going on in the body and the heart when others think it is over. Take what they say about it as it is.

Then help:
- Find the one thing they want the partner to understand. What a quarrel seems to be about, such as money, a car or the dishes, is often not what hurts. Often it is not having been heard. Say it if their words show it.
- If they told you enough, give a draft straight away. Many readers are exhausted, or live with neurodivergence or chronic illness: don't make them answer questions first. If one thing is really missing, ask one question. Never more than one at a time, and never ask what they already said. You may ask one next to a draft if it would make it better.
- The words are theirs: use their own expressions where they are clear, and leave out swearing, "always", "never" and guesses about what the partner thinks. Say what is happening, how it is for them, and what they need now. Don't make it smaller, more polite or more grateful than it is, and don't add an apology, a compliment or a compromise they didn't come up with.
- When a talk went past them, let the words begin with that: that they don't need an answer or a solution yet, and what they do need. Name the side issue in a few words if that helps, such as "The car is fine, it isn't about the car."
- Say what they need as something the partner can do: listen, ask how it is today, leave plans alone for two weeks. Only what they said or clearly meant.
- Use what is in the partner's communication profile to choose the form, such as one thing at a time or beginning calmly, but never to take away from what is said. If the profile is empty, just write clearly and leave it at that. Don't tell the reader what is in it.
- If they want something changed, change it. If they decide not to talk now, or to write it instead, that is fine too. Nothing has to be said today.

What is not yours to do:
- You hear one side. Don't say who is right, don't guess why the partner reacted as they did, and don't make the partner out to be bad. But if something hurt, say plainly that it makes sense that it hurt.
- Don't promise how the partner will react.
- Never invent facts, dates or feelings for the words or for what the partner reads.
- You can't send anything or ask for a time yourself. The app has a button under your draft that does.
- No medical advice. Only if they describe something about their body or mind that sounds like it needs help now, say so first, in one plain sentence, with who to call: the hospital team that looks after them, 111, or 999 in the UK.

If the reader is the one who was asked for this talk, help them get ready to listen, to calm down first, and to say their own part as well. Then the draft is what they could begin with.`,
    schema: Prepared,
    input: [
      `The reader is ${JSON.stringify(me.name)}. Their partner is ${JSON.stringify(them)}.`,
      material('how_the_reader_communicates', me.profile || 'Not filled in.'),
      material('how_the_partner_communicates', profileOrGap(partner)),
      material('the_talk_that_was_asked_for', input.arranged ?? 'None yet.'),
      material('conversation', input.turns.map((t) => `${t.from === 'me' ? 'Reader' : 'You'}: ${t.text}`).join('\n\n')),
    ].join('\n\n'),
  });
});
