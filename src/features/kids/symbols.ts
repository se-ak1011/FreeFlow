/** Pictures that say what something is, for who can't read. `time` goes after "It's time". */
export interface Symbol { id: string; face: string; label: string; time?: string }

/** What comes back every day. */
export const daily: Symbol[] = [
  { id: 'breakfast', face: '🥣', label: 'Breakfast', time: 'for breakfast' }, { id: 'lunch', face: '🥪', label: 'Lunch', time: 'for lunch' }, { id: 'dinner', face: '🍽️', label: 'Dinner', time: 'for dinner' },
  { id: 'snack', face: '🍎', label: 'Snack', time: 'for a snack' }, { id: 'teeth', face: '🪥', label: 'Brush teeth', time: 'to brush our teeth' }, { id: 'bath', face: '🛁', label: 'Bath', time: 'for a bath' },
  { id: 'bed', face: '🛏️', label: 'Bedtime', time: 'for bed' }, { id: 'dressed', face: '👕', label: 'Get dressed', time: 'to get dressed' }, { id: 'hands', face: '🧼', label: 'Wash hands', time: 'to wash our hands' },
  { id: 'toilet', face: '🚽', label: 'Toilet', time: 'for the toilet' }, { id: 'school', face: '🎒', label: 'School', time: 'for school' }, { id: 'tidy', face: '🧺', label: 'Tidy up', time: 'to tidy up' },
  { id: 'medicine', face: '💊', label: 'Medicine', time: 'for medicine' }, { id: 'story', face: '📖', label: 'Story', time: 'for a story' }, { id: 'quiet', face: '🌙', label: 'Quiet time', time: 'for quiet time' }, { id: 'water', face: '🥤', label: 'A drink', time: 'for a drink' },
];
/** What a child might like to do today. */
export const doing: Symbol[] = [
  { id: 'park', face: '🌳', label: 'Park' }, { id: 'swimming', face: '🏊', label: 'Swimming' }, { id: 'beach', face: '🏖️', label: 'Beach' }, { id: 'zoo', face: '🦁', label: 'Zoo' },
  { id: 'farm', face: '🐄', label: 'Farm' }, { id: 'cinema', face: '🍿', label: 'Cinema' }, { id: 'baking', face: '🧁', label: 'Baking' }, { id: 'painting', face: '🎨', label: 'Painting' },
  { id: 'library', face: '📚', label: 'Library' }, { id: 'family', face: '👵', label: 'See family' }, { id: 'friends', face: '🧒', label: 'See a friend' }, { id: 'bike', face: '🚲', label: 'Ride my bike' },
  { id: 'walk', face: '🥾', label: 'A walk' }, { id: 'football', face: '⚽', label: 'Football' }, { id: 'dance', face: '💃', label: 'Dancing' }, { id: 'icecream', face: '🍦', label: 'Ice cream' },
  { id: 'shops', face: '🛒', label: 'Shops' }, { id: 'train', face: '🚆', label: 'A train ride' }, { id: 'boardgame', face: '🎲', label: 'Play a game' }, { id: 'tv', face: '📺', label: 'Watch TV' },
  { id: 'music', face: '🎵', label: 'Music' }, { id: 'garden', face: '🌻', label: 'Garden' }, { id: 'cuddle', face: '🤗', label: 'A cuddle' }, { id: 'home', face: '🏠', label: 'Stay at home' },
];
/** What a child might like to have. */
export const things: Symbol[] = [
  { id: 'teddy', face: '🧸', label: 'Teddy' }, { id: 'doll', face: '🪆', label: 'Doll' }, { id: 'car', face: '🚗', label: 'Toy car' }, { id: 'dinosaur', face: '🦕', label: 'Dinosaur' },
  { id: 'blocks', face: '🧱', label: 'Building blocks' }, { id: 'puzzle', face: '🧩', label: 'Puzzle' }, { id: 'book', face: '📖', label: 'Book' }, { id: 'crayons', face: '🖍️', label: 'Crayons' },
  { id: 'ball', face: '⚽', label: 'Ball' }, { id: 'scooter', face: '🛴', label: 'Scooter' }, { id: 'newbike', face: '🚲', label: 'Bike' }, { id: 'kite', face: '🪁', label: 'Kite' },
  { id: 'dress', face: '👗', label: 'Dress' }, { id: 'shoes', face: '👟', label: 'Shoes' }, { id: 'robot', face: '🤖', label: 'Robot' }, { id: 'instrument', face: '🥁', label: 'Drum' },
  { id: 'game', face: '🎮', label: 'Game' }, { id: 'sweets', face: '🍬', label: 'Sweets' }, { id: 'balloon', face: '🎈', label: 'Balloon' }, { id: 'surprise', face: '🎁', label: 'A surprise' },
];
/** Helping at home. */
export const helping: Symbol[] = [
  { id: 'table', face: '🍴', label: 'Lay the table' }, { id: 'toys', face: '🧸', label: 'Tidy the toys' }, { id: 'makebed', face: '🛏️', label: 'Make the bed' }, { id: 'dishes', face: '🧽', label: 'Help with the dishes' },
  { id: 'plants', face: '🪴', label: 'Water the plants' }, { id: 'pet', face: '🐾', label: 'Feed the pet' }, { id: 'clothes', face: '👕', label: 'Put clothes away' }, { id: 'sweep', face: '🧹', label: 'Sweep the floor' },
  { id: 'bins', face: '🗑️', label: 'Take out the bin' }, { id: 'carry', face: '🛍️', label: 'Carry the shopping' }, { id: 'kind', face: '💛', label: 'Something kind' }, { id: 'coat', face: '🧥', label: 'Hang up my coat' },
];
const all = [...daily, ...doing, ...things, ...helping];
export const symbolOf = (id: string | null | undefined) => all.find((s) => s.id === id);
/** "It's time to brush our teeth", also for what someone typed. */
export const timeFor = ({ title, picture }: { title: string; picture?: string | null }) => {
  const known = symbolOf(picture);
  return known?.time && known.label === title ? known.time : `for: ${title}`;
};
