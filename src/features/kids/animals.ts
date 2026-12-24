/** A face for each child. */
export const animals = [
  { value: 'longneck', label: 'Long neck', face: '🦕' }, { value: 'trex', label: 'T. rex', face: '🦖' },
  { value: 'fox', label: 'Fox', face: '🦊' }, { value: 'bear', label: 'Bear', face: '🐻' }, { value: 'rabbit', label: 'Rabbit', face: '🐰' }, { value: 'owl', label: 'Owl', face: '🦉' },
  { value: 'cat', label: 'Cat', face: '🐱' }, { value: 'dog', label: 'Dog', face: '🐶' }, { value: 'lion', label: 'Lion', face: '🦁' }, { value: 'unicorn', label: 'Unicorn', face: '🦄' },
];
export const faceOf = (animal: string) => (animals.find((a) => a.value === animal) ?? animals[2]).face;
