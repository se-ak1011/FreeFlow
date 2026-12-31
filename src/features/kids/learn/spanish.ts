import type { Glyph } from '../glyphs';

/** One thing to learn to say. It has a picture, a colour, or a number of things to count. */
export interface Card { es: string; glyph?: Glyph; fill?: string; count?: number }
export interface Lesson { id: string; name: string; glyph: Glyph; colour: number; /** What is asked in "Busca". */ ask: (es: string) => string; cards: Card[] }

const card = (es: string, glyph: Glyph): Card => ({ es, glyph });
/** The section without any English. */
export const lessons: Lesson[] = [
  { id: 'saludos', name: 'Saludos', glyph: 'wave', colour: 1, ask: (es) => `Busca: ${es}`, cards: [card('Hola', 'wave'), card('Adiós', 'door'), card('Buenos días', 'sun'), card('Buenas noches', 'moon'), card('Por favor', 'hug'), card('Gracias', 'heart')] },
  { id: 'colores', name: 'Colores', glyph: 'palette', colour: 4, ask: (es) => `Busca la moto de color ${es}`, cards: [
    { es: 'rojo', fill: '#C24B3F' }, { es: 'azul', fill: '#3F6F9E' }, { es: 'amarillo', fill: '#E0B23C' }, { es: 'verde', fill: '#4C8A5E' }, { es: 'naranja', fill: '#D9803A' }, { es: 'rosa', fill: '#D98BA6' }, { es: 'blanco', fill: '#FBFAF6' }, { es: 'negro', fill: '#33363B' },
  ] },
  { id: 'numeros', name: 'Números', glyph: 'hash', colour: 2, ask: (es) => `¿Dónde hay ${es}?`, cards: ['uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'].map((es, i) => ({ es, count: i + 1 })) },
  { id: 'comida', name: 'Comida', glyph: 'food', colour: 3, ask: (es) => `¿Dónde está ${es}?`, cards: [card('la manzana', 'apple'), card('el plátano', 'banana'), card('el pan', 'bread'), card('la leche', 'milk'), card('el agua', 'water'), card('el huevo', 'egg'), card('el queso', 'cheese'), card('el tomate', 'tomato'), card('la zanahoria', 'carrot')] },
  { id: 'frases', name: 'Frases', glyph: 'chat', colour: 0, ask: (es) => `Busca: ${es}`, cards: [card('Tengo hambre', 'food'), card('Tengo sed', 'drink'), card('Tengo sueño', 'bed'), card('Quiero más', 'plus'), card('¿Me ayudas?', 'handshake'), card('¿Qué es eso?', 'question'), card('Te quiero', 'heart')] },
];
export const steps = [
  { id: 'escucha', name: 'Escucha', glyph: 'ear' }, { id: 'busca', name: 'Busca', glyph: 'find' }, { id: 'dilo', name: 'Dilo tú', glyph: 'mic' },
] as const satisfies readonly { id: string; name: string; glyph: Glyph }[];
