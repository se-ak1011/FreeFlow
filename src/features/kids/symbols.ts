import type { Glyph } from './glyphs';
import type { Words } from './words.ts';

/** Pictures that say what something is, for who can't read. `time` goes after "It's time". */
export interface Symbol { id: string; face: string; label: string; /** In Spanish. */ es: string; /** Its picture in the kids' space. */ glyph: Glyph; time?: string; /** After "Es hora". */ timeEs?: string }

/** What comes back every day. */
export const daily: Symbol[] = [
  { id: 'breakfast', face: '🥣', label: 'Breakfast', es: 'El desayuno', glyph: 'bowl', time: 'for breakfast', timeEs: 'de desayunar' }, { id: 'lunch', face: '🥪', label: 'Lunch', es: 'La comida', glyph: 'sandwich', time: 'for lunch', timeEs: 'de comer' }, { id: 'dinner', face: '🍽️', label: 'Dinner', es: 'La cena', glyph: 'meal', time: 'for dinner', timeEs: 'de cenar' },
  { id: 'snack', face: '🍎', label: 'Snack', es: 'La merienda', glyph: 'apple', time: 'for a snack', timeEs: 'de merendar' }, { id: 'teeth', face: '🪥', label: 'Brush teeth', es: 'Lavarse los dientes', glyph: 'toothbrush', time: 'to brush our teeth', timeEs: 'de lavarnos los dientes' }, { id: 'bath', face: '🛁', label: 'Bath', es: 'El baño', glyph: 'bath', time: 'for a bath', timeEs: 'del baño' },
  { id: 'bed', face: '🛏️', label: 'Bedtime', es: 'A dormir', glyph: 'bed', time: 'for bed', timeEs: 'de ir a la cama' }, { id: 'dressed', face: '👕', label: 'Get dressed', es: 'Vestirse', glyph: 'shirt', time: 'to get dressed', timeEs: 'de vestirnos' }, { id: 'hands', face: '🧼', label: 'Wash hands', es: 'Lavarse las manos', glyph: 'soap', time: 'to wash our hands', timeEs: 'de lavarnos las manos' },
  { id: 'toilet', face: '🚽', label: 'Toilet', es: 'El váter', glyph: 'toilet', time: 'for the toilet', timeEs: 'de ir al váter' }, { id: 'school', face: '🎒', label: 'School', es: 'El cole', glyph: 'backpack', time: 'for school', timeEs: 'de ir al cole' }, { id: 'tidy', face: '🧺', label: 'Tidy up', es: 'Recoger', glyph: 'basket', time: 'to tidy up', timeEs: 'de recoger' },
  { id: 'medicine', face: '💊', label: 'Medicine', es: 'La medicina', glyph: 'pill', time: 'for medicine', timeEs: 'de la medicina' }, { id: 'story', face: '📖', label: 'Story', es: 'Un cuento', glyph: 'book', time: 'for a story', timeEs: 'de un cuento' }, { id: 'quiet', face: '🌙', label: 'Quiet time', es: 'Un rato tranquilo', glyph: 'moon', time: 'for quiet time', timeEs: 'de un rato tranquilo' }, { id: 'water', face: '🥤', label: 'A drink', es: 'Beber algo', glyph: 'drink', time: 'for a drink', timeEs: 'de beber algo' },
];
/** What a child might like to do today. */
export const doing: Symbol[] = [
  { id: 'park', face: '🌳', label: 'Park', es: 'El parque', glyph: 'tree' }, { id: 'swimming', face: '🏊', label: 'Swimming', es: 'Nadar', glyph: 'swim' }, { id: 'beach', face: '🏖️', label: 'Beach', es: 'La playa', glyph: 'beach' }, { id: 'zoo', face: '🦁', label: 'Zoo', es: 'El zoo', glyph: 'lion' },
  { id: 'farm', face: '🐄', label: 'Farm', es: 'La granja', glyph: 'cow' }, { id: 'cinema', face: '🍿', label: 'Cinema', es: 'El cine', glyph: 'popcorn' }, { id: 'baking', face: '🧁', label: 'Baking', es: 'Hacer dulces', glyph: 'cupcake' }, { id: 'painting', face: '🎨', label: 'Painting', es: 'Pintar', glyph: 'palette' },
  { id: 'library', face: '📚', label: 'Library', es: 'La biblioteca', glyph: 'books' }, { id: 'family', face: '👵', label: 'See family', es: 'Ver a la familia', glyph: 'people' }, { id: 'friends', face: '🧒', label: 'See a friend', es: 'Ver a un amigo', glyph: 'friends' }, { id: 'bike', face: '🚲', label: 'Ride my bike', es: 'Montar en bici', glyph: 'bicycle' },
  { id: 'walk', face: '🥾', label: 'A walk', es: 'Un paseo', glyph: 'boots' }, { id: 'football', face: '⚽', label: 'Football', es: 'El fútbol', glyph: 'football' }, { id: 'dance', face: '💃', label: 'Dancing', es: 'Bailar', glyph: 'dance' }, { id: 'icecream', face: '🍦', label: 'Ice cream', es: 'Un helado', glyph: 'icecream' },
  { id: 'shops', face: '🛒', label: 'Shops', es: 'Ir de compras', glyph: 'cart' }, { id: 'train', face: '🚆', label: 'A train ride', es: 'Ir en tren', glyph: 'train' }, { id: 'boardgame', face: '🎲', label: 'Play a game', es: 'Jugar a algo', glyph: 'dice' }, { id: 'tv', face: '📺', label: 'Watch TV', es: 'Ver la tele', glyph: 'tv' },
  { id: 'music', face: '🎵', label: 'Music', es: 'Música', glyph: 'notes' }, { id: 'garden', face: '🌻', label: 'Garden', es: 'El jardín', glyph: 'flower' }, { id: 'cuddle', face: '🤗', label: 'A cuddle', es: 'Un abrazo', glyph: 'hug' }, { id: 'home', face: '🏠', label: 'Stay at home', es: 'Quedarse en casa', glyph: 'home' },
];
/** What a child might like to have. */
export const things: Symbol[] = [
  { id: 'teddy', face: '🧸', label: 'Teddy', es: 'Un osito', glyph: 'teddy' }, { id: 'doll', face: '🪆', label: 'Doll', es: 'Una muñeca', glyph: 'doll' }, { id: 'car', face: '🚗', label: 'Toy car', es: 'Un coche', glyph: 'car' }, { id: 'dinosaur', face: '🦕', label: 'Dinosaur', es: 'Un dinosaurio', glyph: 'dinosaur' },
  { id: 'blocks', face: '🧱', label: 'Building blocks', es: 'Bloques', glyph: 'blocks' }, { id: 'puzzle', face: '🧩', label: 'Puzzle', es: 'Un puzle', glyph: 'games' }, { id: 'book', face: '📖', label: 'Book', es: 'Un libro', glyph: 'book' }, { id: 'crayons', face: '🖍️', label: 'Crayons', es: 'Pinturas', glyph: 'crayons' },
  { id: 'ball', face: '⚽', label: 'Ball', es: 'Una pelota', glyph: 'football' }, { id: 'scooter', face: '🛴', label: 'Scooter', es: 'Un patinete', glyph: 'scooter' }, { id: 'newbike', face: '🚲', label: 'Bike', es: 'Una bici', glyph: 'bicycle' }, { id: 'kite', face: '🪁', label: 'Kite', es: 'Una cometa', glyph: 'kite' },
  { id: 'dress', face: '👗', label: 'Dress', es: 'Un vestido', glyph: 'dress' }, { id: 'shoes', face: '👟', label: 'Shoes', es: 'Zapatillas', glyph: 'shoes' }, { id: 'robot', face: '🤖', label: 'Robot', es: 'Un robot', glyph: 'robot' }, { id: 'instrument', face: '🥁', label: 'Drum', es: 'Un tambor', glyph: 'drum' },
  { id: 'game', face: '🎮', label: 'Game', es: 'Un juego', glyph: 'game' }, { id: 'sweets', face: '🍬', label: 'Sweets', es: 'Chuches', glyph: 'sweets' }, { id: 'balloon', face: '🎈', label: 'Balloon', es: 'Un globo', glyph: 'balloon' }, { id: 'surprise', face: '🎁', label: 'A surprise', es: 'Una sorpresa', glyph: 'wish' },
];
/** Helping at home. */
export const helping: Symbol[] = [
  { id: 'table', face: '🍴', label: 'Lay the table', es: 'Poner la mesa', glyph: 'table' }, { id: 'toys', face: '🧸', label: 'Tidy the toys', es: 'Recoger los juguetes', glyph: 'teddy' }, { id: 'makebed', face: '🛏️', label: 'Make the bed', es: 'Hacer la cama', glyph: 'bed' }, { id: 'dishes', face: '🧽', label: 'Help with the dishes', es: 'Ayudar con los platos', glyph: 'dishes' },
  { id: 'plants', face: '🪴', label: 'Water the plants', es: 'Regar las plantas', glyph: 'plant' }, { id: 'pet', face: '🐾', label: 'Feed the pet', es: 'Dar de comer al animal', glyph: 'paw' }, { id: 'clothes', face: '👕', label: 'Put clothes away', es: 'Guardar la ropa', glyph: 'shirt' }, { id: 'sweep', face: '🧹', label: 'Sweep the floor', es: 'Barrer', glyph: 'broom' },
  { id: 'bins', face: '🗑️', label: 'Take out the bin', es: 'Sacar la basura', glyph: 'bin' }, { id: 'carry', face: '🛍️', label: 'Carry the shopping', es: 'Llevar la compra', glyph: 'bags' }, { id: 'kind', face: '💛', label: 'Something kind', es: 'Algo amable', glyph: 'heart' }, { id: 'coat', face: '🧥', label: 'Hang up my coat', es: 'Colgar el abrigo', glyph: 'coat' },
];
const all = [...daily, ...doing, ...things, ...helping];
export const symbolOf = (id: string | null | undefined) => all.find((s) => s.id === id);
/** What something with a picture is called in both languages. What a parent typed stays as it is. */
export function wordsOf({ title, picture }: { title: string; picture?: string | null }): Words {
  const known = symbolOf(picture);
  return { en: title, es: known && known.label === title ? known.es : title };
}
/** "Time to brush our teeth", also for what someone typed. */
export function timeFor({ title, picture }: { title: string; picture?: string | null }): Words {
  const known = symbolOf(picture);
  return known?.time && known.label === title ? { en: known.time, es: known.timeEs! } : { en: `for: ${title}`, es: `de: ${title}` };
}
