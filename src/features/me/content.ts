import type { ReflectionKind } from '@/lib/types';

export const reflectionKinds: { value: ReflectionKind; label: string; prompt: string }[] = [
  { value: 'emotion', label: 'An emotion', prompt: 'What do you feel, and where do you notice it?' },
  { value: 'experience', label: 'An experience', prompt: 'What happened, and what did it do to you?' },
  { value: 'thought', label: 'A recurring thought', prompt: 'Which thought keeps coming back?' },
  { value: 'relationship', label: 'My relationship', prompt: 'What is on your mind about the two of you?' },
  { value: 'difficulty', label: 'A difficulty', prompt: 'What is hard right now?' },
  { value: 'goal', label: 'A personal goal', prompt: 'What do you want for yourself?' },
];
export const moods = [
  { value: 1, label: 'Very low', face: '😞' }, { value: 2, label: 'Low', face: '😕' }, { value: 3, label: 'Okay', face: '😐' },
  { value: 4, label: 'Good', face: '🙂' }, { value: 5, label: 'Very good', face: '😄' },
];
export const insightStarters = [
  'What patterns do you see in how I’ve been feeling?',
  'What do I seem to need more of?',
  'Help me understand why I reacted the way I did.',
];
