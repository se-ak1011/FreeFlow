import type { GoalCategory, ProfileField, Rating } from '@/lib/types';

export const profileFields: { key: ProfileField; label: string; hint: string }[] = [
  { key: 'communication_style', label: 'How I communicate', hint: 'Direct or indirect? Do you think out loud, or need time first?' },
  { key: 'personality', label: 'What I’m like', hint: 'Traits that shape how you talk and listen.' },
  { key: 'emotional_needs', label: 'What I need emotionally', hint: 'What helps you feel loved, safe and respected?' },
  { key: 'conflict_responses', label: 'What I do in conflict', hint: 'Do you push, withdraw, joke, go quiet?' },
  { key: 'communication_difficulties', label: 'What I find hard to say', hint: 'Topics or feelings you struggle to put into words.' },
  { key: 'common_misunderstandings', label: 'How I’m often misunderstood', hint: '“When I say…, people hear…”' },
  { key: 'sensitivities', label: 'Where I’m sensitive', hint: 'Words, tones or subjects that land harder on you.' },
  { key: 'receiving_difficult_info', label: 'How to tell me difficult things', hint: 'Timing, setting, wording: what helps you take it in?' },
  { key: 'stress_reactions', label: 'How I react under stress', hint: 'What might your partner notice?' },
  { key: 'expressing_frustration', label: 'How I show frustration', hint: 'What does it look like, also when you don’t say it?' },
  { key: 'conflict_resolution', label: 'How I like to make up', hint: 'Talk it through at once, take a break, a hug, a plan?' },
];

export const topics: { title: string; questions: string[] }[] = [
  { title: 'Feeling heard', questions: ['When did you last feel really listened to?', 'What makes it hard for you to speak up?', 'What would you like your partner to understand better?', 'What helps you listen when you disagree?'] },
  { title: 'Sharing the load', questions: ['Which tasks at home weigh on you most?', 'What do you do that you think goes unnoticed?', 'What feels fair to you, and what doesn’t?', 'What one change would help most this month?'] },
  { title: 'Money', questions: ['What did you learn about money growing up?', 'What worries you about our finances?', 'What do you want us to spend more on, and less on?', 'What decisions about money should we always make together?'] },
  { title: 'Closeness and intimacy', questions: ['When do you feel closest to your partner?', 'What gets in the way of closeness for you?', 'What would you like more of, or less of?', 'Which boundaries matter to you?'] },
  { title: 'Repairing after a fight', questions: ['Think of a recent argument. What was it about for you, underneath?', 'What hurt you?', 'What is your own part in it?', 'What do you need in order to move on?'] },
  { title: 'Family and in-laws', questions: ['Where do you feel supported by your partner with family?', 'Where do you feel caught in the middle?', 'What boundary would you like us to keep together?'] },
  { title: 'Time together', questions: ['What time together do you value most?', 'How much time alone do you need?', 'What gets in the way of quality time?', 'What would you like to plan next?'] },
  { title: 'Our future', questions: ['What does a good life look like to you in five years?', 'Which dream haven’t you said out loud lately?', 'What scares you about the future?', 'What could we start now?'] },
];

export const goalCategories: { value: GoalCategory; label: string }[] = [
  { value: 'communication', label: 'Communication' }, { value: 'household', label: 'Household' },
  { value: 'time_together', label: 'Time together' }, { value: 'conflict', label: 'Handling conflict' }, { value: 'other', label: 'Other' },
];

export const ratings: { value: Rating; label: string }[] = [
  { value: 'struggling', label: 'Struggling' }, { value: 'mixed', label: 'Mixed' }, { value: 'on_track', label: 'On track' },
];
