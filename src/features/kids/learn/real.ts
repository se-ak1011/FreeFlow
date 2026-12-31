import type { Glyph } from '../glyphs';
import { w, type Words } from '../words.ts';

/** Things to do away from the screen, with real things. */
export const realThings: { id: string; glyph: Glyph; colour: number; words: Words; more: Words }[] = [
  { id: 'tomatoes', glyph: 'tomato', colour: 1, words: w('Wash the tomatoes', 'Lava los tomates'), more: w('In cold water, one by one', 'Con agua fría, uno a uno') },
  { id: 'plant', glyph: 'plant', colour: 0, words: w('Water the plant', 'Riega la planta'), more: w('Feel the soil first. Is it dry?', 'Toca primero la tierra. ¿Está seca?') },
  { id: 'shirt', glyph: 'shirt', colour: 4, words: w('Put your shirt on', 'Ponte la camiseta'), more: w('First your head, then your arms', 'Primero la cabeza y luego los brazos') },
  { id: 'table', glyph: 'table', colour: 3, words: w('Set the table', 'Pon la mesa'), more: w('One spoon for each person', 'Una cuchara para cada persona') },
  { id: 'leaves', glyph: 'leaf', colour: 5, words: w('Find three leaves', 'Busca tres hojas'), more: w('Which one is the biggest?', '¿Cuál es la más grande?') },
  { id: 'tourer', glyph: 'helmet', colour: 2, words: w('Look for a tourer', 'Busca una moto de turismo'), more: w('It has boxes for the luggage', 'Lleva maletas para el equipaje') },
  { id: 'moon', glyph: 'moon', colour: 6, words: w('Look at the moon', 'Mira la luna'), more: w('What shape is it tonight?', '¿Qué forma tiene esta noche?') },
];
