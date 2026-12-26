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

export const goalCategories: { value: GoalCategory; label: string }[] = [
  { value: 'communication', label: 'Communication' }, { value: 'household', label: 'Household' },
  { value: 'time_together', label: 'Time together' }, { value: 'conflict', label: 'Handling conflict' }, { value: 'other', label: 'Other' },
];

export const ratings: { value: Rating; label: string }[] = [
  { value: 'struggling', label: 'Struggling' }, { value: 'mixed', label: 'Mixed' }, { value: 'on_track', label: 'On track' },
];
