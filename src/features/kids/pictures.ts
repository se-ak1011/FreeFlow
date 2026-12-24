/** Colouring pages, drawn for this app on a sheet of 300 by 300. Each `area` can be coloured in; `lines` are only drawn. */
export interface Picture { id: string; name: string; areas: string[]; lines?: string[]; dots?: [number, number, number][] }

const oval = (x: number, y: number, rx: number, ry = rx) => `M${x - rx} ${y} a${rx} ${ry} 0 1 0 ${rx * 2} 0 a${rx} ${ry} 0 1 0 ${-rx * 2} 0 Z`;
const box = (x: number, y: number, w: number, h: number, r = 0) =>
  (r ? `M${x + r} ${y} h${w - 2 * r} a${r} ${r} 0 0 1 ${r} ${r} v${h - 2 * r} a${r} ${r} 0 0 1 ${-r} ${r} h${-(w - 2 * r)} a${r} ${r} 0 0 1 ${-r} ${-r} v${-(h - 2 * r)} a${r} ${r} 0 0 1 ${r} ${-r} Z` : `M${x} ${y} h${w} v${h} h${-w} Z`);
const mirror = (make: (x: (n: number) => number) => string) => [make((n) => n), make((n) => 300 - n)];
const petals = (x: number, y: number, far: number, r: number, count: number) =>
  Array.from({ length: count }, (_, i) => oval(Math.round(x + far * Math.cos((i / count) * 2 * Math.PI - Math.PI / 2)), Math.round(y + far * Math.sin((i / count) * 2 * Math.PI - Math.PI / 2)), r));

export const pictures: Picture[] = [
  { id: 'fish', name: 'Fish', areas: [
    'M205 150 L278 92 Q262 150 278 208 Z', 'M120 88 Q150 40 190 62 Q180 82 172 98 Z', 'M130 214 Q150 250 182 240 Q174 220 164 206 Z',
    'M24 150 Q60 80 130 80 Q196 82 222 150 Q196 218 130 220 Q60 220 24 150 Z', 'M96 88 Q124 150 96 213 Q46 198 24 150 Q46 102 96 88 Z',
    'M140 128 Q176 150 140 172 Q128 150 140 128 Z', oval(258, 40, 13), oval(232, 24, 8), oval(280, 66, 7),
  ], lines: ['M46 172 Q58 180 72 176'], dots: [[64, 138, 7]] },
  { id: 'butterfly', name: 'Butterfly', areas: [
    ...mirror((x) => `M${x(143)} 130 C${x(110)} 40 ${x(20)} 40 ${x(28)} 104 C${x(34)} 152 ${x(100)} 160 ${x(143)} 146 Z`),
    ...mirror((x) => `M${x(143)} 156 C${x(90)} 160 ${x(44)} 190 ${x(66)} 234 C${x(88)} 268 ${x(136)} 230 ${x(143)} 176 Z`),
    ...mirror((x) => oval(x(76), 104, 21)), ...mirror((x) => oval(x(98), 208, 15)),
    'M150 96 Q162 100 162 160 Q162 226 150 244 Q138 226 138 160 Q138 100 150 96 Z', oval(150, 84, 17),
  ], lines: ['M144 68 Q130 40 112 38', 'M156 68 Q170 40 188 38'], dots: [[144, 82, 2.5], [156, 82, 2.5]] },
  { id: 'house', name: 'House', areas: [
    box(0, 246, 300, 54), box(206, 58, 30, 60), 'M36 138 L150 42 L264 138 Z', box(58, 138, 184, 110), box(130, 182, 42, 66, 6), box(76, 160, 38, 38), box(190, 160, 38, 38), oval(150, 104, 17), oval(48, 46, 24),
  ], lines: ['M95 160 V198', 'M76 179 H114', 'M209 160 V198', 'M190 179 H228', 'M48 10 V2', 'M82 46 H90', 'M73 71 L79 77', 'M14 46 H6', 'M23 21 L17 15', 'M73 21 L79 15'], dots: [[163, 218, 3]] },
  { id: 'rocket', name: 'Rocket', areas: [
    'M120 232 Q150 300 180 232 Z', 'M104 160 Q62 184 66 238 L112 216 Z', 'M196 160 Q238 184 234 238 L188 216 Z',
    'M110 98 H190 Q204 168 184 232 H116 Q96 168 110 98 Z', 'M150 14 Q184 48 190 98 H110 Q116 48 150 14 Z', oval(150, 142, 25), box(118, 188, 64, 18, 6),
    oval(40, 60, 24), 'M256 36 l8 17 l18 3 l-13 13 l3 18 l-16 -9 l-16 9 l3 -18 l-13 -13 l18 -3 Z',
  ], dots: [[34, 54, 4], [48, 66, 3]] },
  { id: 'cat', name: 'Cat', areas: [
    'M78 100 L70 26 L128 64 Z', 'M222 100 L230 26 L172 64 Z', oval(150, 122, 88, 74), 'M88 188 Q64 290 100 290 H200 Q236 290 212 188 Q150 214 88 188 Z',
    oval(150, 246, 32, 38), 'M140 134 H160 L150 146 Z', oval(98, 142, 14, 10), oval(202, 142, 14, 10), 'M94 178 Q150 206 206 178 L208 194 Q150 222 92 194 Z',
  ], lines: ['M150 146 Q148 162 132 158', 'M150 146 Q152 162 168 158', 'M66 130 L22 122', 'M66 142 L22 148', 'M234 130 L278 122', 'M234 142 L278 148'], dots: [[118, 112, 8], [182, 112, 8]] },
  { id: 'flower', name: 'Flower', areas: [
    box(143, 150, 14, 130), 'M146 236 Q92 176 58 214 Q88 262 146 248 Z', 'M154 226 Q208 166 242 204 Q212 252 154 240 Z', ...petals(150, 104, 56, 31, 6), oval(150, 104, 30), box(0, 270, 300, 30),
  ], lines: ['M138 112 Q150 124 162 112'], dots: [[141, 98, 3], [159, 98, 3]] },
  { id: 'car', name: 'Car', areas: [
    box(0, 236, 300, 64), 'M82 128 Q96 72 124 72 H188 Q212 72 232 128 Z', 'M98 126 Q108 86 128 86 H148 V126 Z', 'M160 86 H184 Q202 88 214 126 H160 Z',
    'M34 214 V166 Q34 128 66 128 H240 Q274 130 274 168 V214 Z', box(20, 192, 38, 22, 9), oval(264, 162, 12), oval(92, 218, 31), oval(216, 218, 31), oval(92, 218, 13), oval(216, 218, 13), oval(46, 44, 22), oval(76, 36, 25), oval(106, 46, 20),
  ], lines: ['M154 128 V196', 'M168 150 H186'] },
  { id: 'icecream', name: 'Ice cream', areas: [
    'M92 158 L150 288 L208 158 Z', oval(112, 122, 45), oval(188, 122, 45), oval(150, 74, 47), oval(150, 24, 14), box(80, 146, 140, 20, 10),
  ], lines: ['M118 166 L166 252', 'M150 166 L182 226', 'M182 166 L134 252', 'M150 166 L118 226'], dots: [[128, 66, 3], [150, 88, 3], [172, 62, 3], [98, 112, 3], [122, 132, 3], [180, 108, 3], [204, 130, 3]] },
];

export const crayons = [
  { name: 'Red', fill: '#E5484D' }, { name: 'Orange', fill: '#F2913D' }, { name: 'Yellow', fill: '#F7D046' }, { name: 'Green', fill: '#5BB974' }, { name: 'Light blue', fill: '#7CC8F0' }, { name: 'Blue', fill: '#4778E6' },
  { name: 'Purple', fill: '#9B6BE8' }, { name: 'Pink', fill: '#F3A6C8' }, { name: 'Brown', fill: '#A9744F' }, { name: 'Grey', fill: '#A9A6B4' }, { name: 'White', fill: '#FFFFFF' },
];
