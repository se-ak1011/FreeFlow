import type { Glyph } from '../glyphs';
import { w, type Words } from '../words.ts';
import { bikeTypes, type BikeType } from './bike-art.ts';

export const partWords = {
  seat: w('the seat', 'el asiento'), tank: w('the tank', 'el depósito'), bars: w('the handlebars', 'el manillar'), engine: w('the engine', 'el motor'), wheel: w('the wheel', 'la rueda'), exhaust: w('the exhaust', 'el escape'),
  lamp: w('the headlight', 'el faro'), screen: w('the windscreen', 'el parabrisas'), box: w('the top box', 'el baúl'), panniers: w('the panniers', 'las maletas'), fairing: w('the fairing', 'el carenado'), floor: w('the footboard', 'la plataforma'),
};
export type Part = keyof typeof partWords;

/** What bikes can be compared by. Where two have the same words, they are the same in that. */
export const traits = ['where', 'tyres', 'engine', 'rider'] as const;
export type Trait = (typeof traits)[number];
export const traitGlyphs: Record<Trait, Glyph> = { where: 'road', tyres: 'circle', engine: 'engine', rider: 'person' };

export interface Bike {
  name: Words;
  /** Which of the seven colours it has. */
  colour: number;
  facts: { glyph: Glyph; words: Words }[];
  traits: Record<Trait, Words>;
  /** Where its parts are in the drawing. */
  parts: Partial<Record<Part, readonly [number, number]>>;
}

const smooth = w('Smooth tyres', 'Ruedas lisas');
const shows = w('You can see the engine', 'Se ve el motor');
const covered = w('The engine is covered', 'El motor va tapado');
const upright = w('The rider sits up', 'El motorista va erguido');
const fact = (glyph: Glyph, en: string, es: string) => ({ glyph, words: w(en, es) });

export const bikes: Record<BikeType, Bike> = {
  naked: {
    name: w('Naked', 'Naked'), colour: 1,
    facts: [fact('engine', 'It has no big cover, so you see the engine', 'No lleva carenado, por eso se ve el motor'), fact('city', 'Good in town and on the road', 'Va bien en ciudad y en carretera'), fact('person', 'The rider sits up', 'El motorista va erguido')],
    traits: { where: w('For town and road', 'Para ciudad y carretera'), tyres: smooth, engine: shows, rider: upright },
    parts: { seat: [142, 100], tank: [230, 90], bars: [252, 64], engine: [204, 160], wheel: [84, 180], exhaust: [128, 190], lamp: [294, 92] },
  },
  sport: {
    name: w('Sport', 'Deportiva'), colour: 2,
    facts: [fact('wind', 'Its smooth cover cuts through the wind', 'El carenado corta el viento'), fact('person', 'The rider leans forward', 'El motorista va inclinado hacia delante'), fact('gauge', 'Made to go fast and to take bends', 'Hecha para correr y para las curvas')],
    traits: { where: w('For road and racetrack', 'Para carretera y circuito'), tyres: smooth, engine: covered, rider: w('The rider leans forward', 'El motorista va inclinado') },
    parts: { seat: [128, 90], tank: [218, 92], bars: [250, 91], fairing: [272, 128], wheel: [84, 179], exhaust: [148, 184], screen: [296, 64], lamp: [320, 99] },
  },
  tourer: {
    name: w('Tourer', 'De turismo'), colour: 0,
    facts: [fact('map', 'For long journeys', 'Para viajes largos'), fact('friends', 'Two people can ride', 'Caben dos personas'), fact('wind', 'The windscreen stops the wind', 'El parabrisas frena el viento')],
    traits: { where: w('For long journeys', 'Para viajes largos'), tyres: smooth, engine: w('The engine is half covered', 'El motor va medio tapado'), rider: upright },
    parts: { seat: [140, 108], tank: [214, 96], bars: [250, 78], engine: [210, 168], wheel: [326, 180], exhaust: [130, 192], screen: [286, 54], box: [78, 78], panniers: [100, 150], lamp: [320, 100] },
  },
  cruiser: {
    name: w('Cruiser', 'Custom'), colour: 4,
    facts: [fact('ruler', 'Long and low', 'Larga y baja'), fact('person', 'The rider leans back', 'El motorista va recostado'), fact('engine', 'A big engine with a deep sound', 'Un motor grande de sonido grave')],
    traits: { where: w('For calm rides on the road', 'Para pasear por carretera'), tyres: smooth, engine: shows, rider: w('The rider leans back', 'El motorista va recostado') },
    parts: { seat: [146, 126], tank: [226, 103], bars: [228, 53], engine: [204, 158], wheel: [346, 180], exhaust: [112, 192], lamp: [290, 94] },
  },
  muscle: {
    name: w('Muscle', 'Muscle'), colour: 3,
    facts: [fact('engine', 'A very powerful engine', 'Un motor muy potente'), fact('circle', 'A wide back tyre', 'Una rueda trasera muy ancha'), fact('gauge', 'It picks up speed very quickly', 'Acelera muy rápido')],
    traits: { where: w('For the road', 'Para la carretera'), tyres: w('A very wide back tyre', 'Rueda trasera muy ancha'), engine: shows, rider: upright },
    parts: { seat: [140, 112], tank: [222, 86], bars: [256, 67], engine: [204, 156], wheel: [80, 177], exhaust: [138, 190], lamp: [306, 96] },
  },
  offroad: {
    name: w('Off-road', 'De campo'), colour: 5,
    facts: [fact('mountain', 'For mud, sand and hills', 'Para barro, arena y monte'), fact('circle', 'Bumpy tyres grip the ground', 'Las ruedas con tacos se agarran al suelo'), fact('up', 'High up, to get over rocks', 'Alta, para pasar por encima de las piedras')],
    traits: { where: w('For mud and hills', 'Para barro y monte'), tyres: w('Bumpy tyres', 'Ruedas con tacos'), engine: shows, rider: w('The rider often stands up', 'El motorista va mucho de pie') },
    parts: { seat: [140, 84], tank: [236, 90], bars: [250, 44], engine: [204, 146], wheel: [324, 173], exhaust: [98, 114] },
  },
  scooter: {
    name: w('Scooter', 'Escúter'), colour: 6,
    facts: [fact('city', 'Small and easy in town', 'Pequeño y cómodo en la ciudad'), fact('shoes', 'Your feet go on the flat floor', 'Los pies van en la plataforma'), fact('helmet', 'A helmet fits under the seat', 'Debajo del asiento cabe un casco')],
    traits: { where: w('For town', 'Para la ciudad'), tyres: w('Small wheels', 'Ruedas pequeñas'), engine: covered, rider: w('Feet flat on the floor', 'Los pies en la plataforma') },
    parts: { seat: [130, 94], bars: [256, 65], wheel: [312, 193], floor: [228, 188], lamp: [294, 76] },
  },
  monkey: {
    name: w('Monkey bike', 'Moto monkey'), colour: 1,
    facts: [fact('ruler', 'Tiny, with little fat wheels', 'Muy pequeña, con ruedas pequeñas y gordas'), fact('star', 'The first ones were for a park in Japan', 'Las primeras eran para un parque de Japón'), fact('people', 'Grown-ups ride them too', 'También las llevan los mayores')],
    traits: { where: w('For short rides', 'Para paseos cortos'), tyres: w('Little fat wheels', 'Ruedas pequeñas y gordas'), engine: shows, rider: upright },
    parts: { seat: [142, 114], tank: [216, 114], bars: [220, 60], engine: [198, 170], wheel: [120, 189], lamp: [268, 108] },
  },
};

export const isBike = (value: string | undefined): value is BikeType => bikeTypes.includes(value as BikeType);
/** What two bikes differ in comes first, then what they share. */
export function compare(one: BikeType, other: BikeType): { different: Trait[]; same: Trait[] } {
  const same = (t: Trait) => bikes[one].traits[t].en === bikes[other].traits[t].en;
  return { different: traits.filter((t) => !same(t)), same: traits.filter(same) };
}
/** The one that differs most, to begin with. */
export const farthest = (one: BikeType) => bikeTypes.filter((b) => b !== one).reduce((a, b) => (compare(one, b).different.length > compare(one, a).different.length ? b : a));
/** Both wheels: their middle, and how big they are. The dot of a wheel is only on one of them. */
const wheels: Record<BikeType, readonly (readonly [number, number, number])[]> = {
  naked: [[84, 180, 42], [318, 180, 42]], sport: [[84, 179, 43], [320, 180, 42]], tourer: [[82, 180, 42], [326, 180, 42]], cruiser: [[72, 182, 40], [346, 180, 42]],
  muscle: [[80, 177, 45], [330, 180, 42]], offroad: [[82, 179, 43], [324, 173, 49]], scooter: [[98, 193, 29], [312, 193, 29]], monkey: [[120, 189, 33], [286, 189, 33]],
};
/** The part closest to a finger. */
export function partAt(type: BikeType, x: number, y: number): Part {
  const all = Object.entries(bikes[type].parts) as [Part, readonly [number, number]][];
  const away = ([, [px, py]]: (typeof all)[number]) => Math.hypot(px - x, py - y);
  const closest = all.reduce((a, b) => (away(b) < away(a) ? b : a));
  // Anywhere on a wheel is the wheel, unless the finger is right on something in front of it.
  return away(closest) > 20 && wheels[type].some(([wx, wy, r]) => Math.hypot(wx - x, wy - y) <= r + 4) ? 'wheel' : closest[0];
}
