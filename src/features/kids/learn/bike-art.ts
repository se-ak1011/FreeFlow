/** Motorbikes from the side, drawn for this app on a field of 400 by 240 with the ground at 222. */
export const bikeTypes = ['naked', 'sport', 'tourer', 'cruiser', 'muscle', 'offroad', 'scooter', 'monkey'] as const;
export type BikeType = (typeof bikeTypes)[number];
/** What something is made of: paint, a second paint, dark, metal, light metal, glass of a lamp, a red light. */
export type Tone = 'paint' | 'second' | 'dark' | 'metal' | 'light' | 'lamp' | 'red';

export type Stroke =
  /** Has a surface, and can be coloured in. */
  | { kind: 'shape'; d: string; tone: Tone }
  /** A bar, which can be coloured in as well. */
  | { kind: 'rod'; d: string; tone: Tone; wide: number }
  /** Only a line. `plain` is left out on a colouring page. */
  | { kind: 'line'; d: string; tone: Tone; wide: number; dash?: string; plain?: boolean }
  | { kind: 'dot'; d: string };

const shape = (d: string, tone: Tone): Stroke => ({ kind: 'shape', d, tone });
const rod = (d: string, tone: Tone, wide: number): Stroke => ({ kind: 'rod', d, tone, wide });
const line = (d: string, wide: number, tone: Tone = 'dark'): Stroke => ({ kind: 'line', d, tone, wide });
const round = (x: number, y: number, rx: number, ry = rx) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
const n = (value: number) => Math.round(value * 10) / 10;

function wheel(x: number, r: number, tyre: number, { spokes = 5, thin, knobs }: { spokes?: number; thin?: boolean; knobs?: boolean } = {}): Stroke[] {
  const y = 222 - r;
  const reach = r - tyre - 3;
  const ends = Array.from({ length: spokes }, (_, i) => (i * 2 * Math.PI) / spokes - 1.2).map((a) => `M${x} ${y}L${n(x + reach * Math.cos(a))} ${n(y + reach * Math.sin(a))}`);
  return [
    rod(round(x, y, r - tyre / 2), 'dark', tyre), ...(knobs ? [{ kind: 'line', d: round(x, y, r), tone: 'dark', wide: 7, dash: '7 6', plain: true } as const] : []),
    line(round(x, y, r - tyre - 2), 4, 'metal'), line(ends.join(''), thin ? 1.6 : 5, 'metal'), shape(round(x, y, n(r * 0.32)), 'light'), line(round(x, y, n(r * 0.32)), 2.5, 'metal'), { kind: 'dot', d: round(x, y, 5) },
  ];
}
function engine(x: number, y: number, w: number, h: number, v?: boolean): Stroke[] {
  const at = (a: number, b: number) => `${n(x + w * a)} ${n(y + h * b)}`;
  return [
    shape(`M${at(0, 0.45)}h${w}v${n(h * 0.4)}q0 ${n(h * 0.15)} ${n(-w * 0.2)} ${n(h * 0.15)}h${n(-w * 0.6)}q${n(-w * 0.2)} 0 ${n(-w * 0.2)} ${n(-h * 0.15)}z`, 'metal'),
    ...(v ? [
      shape(`M${at(0.42, 0.5)}L${n(x - 2)} ${n(y + h * 0.12)}L${at(0.22, -0.06)}L${at(0.62, 0.42)}Z`, 'light'), shape(`M${at(0.42, 0.45)}L${at(0.68, -0.04)}L${at(0.98, 0.1)}L${at(0.7, 0.52)}Z`, 'light'),
      line([0.2, 0.4, 0.6].map((q) => `M${at(0.02 + q * 0.4, 0.1 + q * 0.42)}l${n(w * 0.2)} ${n(-h * 0.17)}M${at(0.94 - q * 0.35, 0.08 + q * 0.42)}l${n(-w * 0.26)} ${n(-h * 0.12)}`).join(''), 2),
    ] : [shape(`M${at(0.3, 0.5)}L${at(0.38, 0)}h${n(w * 0.46)}L${at(0.78, 0.5)}Z`, 'light'), line([0.1, 0.2, 0.3, 0.4].map((q) => `M${at(0.36, q)}h${n(w * 0.46)}`).join(''), 2)]),
    shape(round(n(x + w * 0.42), n(y + h * 0.72), n(h * 0.17)), 'light'), line(round(n(x + w * 0.42), n(y + h * 0.72), n(h * 0.17)), 2.5),
  ];
}
const bars = (x1: number, y1: number, x2: number, y2: number) => [line(`M${x1} ${y1}L${x2} ${y2}`, 5), line(`M${x2} ${y2}l-15 3`, 9)];
const mirror = (x: number, y: number) => [line(`M${x} ${y}l8 -17`, 3), shape(round(x + 8, y - 20, 10, 6), 'dark')];
const lamp = (x: number, y: number, r: number) => [shape(round(x, y, r + 1), 'dark'), shape(`M${n(x + r * 0.35)} ${n(y - r * 0.8)}a${r} ${r} 0 0 1 0 ${n(r * 1.6)}z`, 'lamp')];

export const bikeArt: Record<BikeType, Stroke[]> = {
  naked: [
    ...wheel(84, 42, 13), ...wheel(318, 42, 12), rod('M84 180L176 162', 'metal', 9), rod('M318 180L276 82', 'metal', 8), ...engine(166, 112, 82, 78), rod('M232 124Q262 150 240 188L150 196', 'light', 8), shape('M96 178l66 8v14l-70 -4z', 'metal'),
    rod('M268 96L176 112L176 160M268 104L236 150', 'second', 6), shape('M180 108Q188 70 232 70Q266 72 274 98L240 114Z', 'paint'), shape('M74 78Q106 80 130 90Q160 98 184 98L182 112Q130 114 100 98Z', 'dark'), shape('M74 80L102 98L128 108L118 114Q90 102 70 88Z', 'paint'),
    shape('M284 142Q318 122 352 146L346 152Q318 134 288 150Z', 'paint'), ...bars(274, 84, 258, 62), ...mirror(262, 62), ...lamp(294, 92, 14),
  ],
  sport: [
    ...wheel(84, 43, 16), ...wheel(320, 42, 13), rod('M84 180L170 168', 'metal', 11), rod('M320 180L284 96', 'metal', 8), shape('M118 176l56 -8l10 20l-60 14z', 'metal'), shape('M60 62Q108 70 140 98L186 104L178 122L132 118Q96 92 58 72Z', 'paint'),
    shape('M104 78Q136 82 150 98L122 96Z', 'dark'), shape('M172 116Q178 74 228 72Q262 76 270 100L236 122Z', 'paint'), shape('M226 96Q268 58 306 74Q334 88 338 104Q318 108 300 126L270 178Q250 204 170 202L158 190Q186 170 188 130Q210 120 226 96Z', 'paint'),
    shape('M258 78Q276 50 300 54Q316 66 322 82Q290 72 258 78Z', 'light'), shape('M310 90L334 100L312 106Z', 'lamp'), shape('M206 140Q236 130 258 138L236 178Q206 184 188 180Q204 164 206 140Z', 'second'), shape('M288 146Q320 124 354 150L346 154Q318 136 292 154Z', 'paint'), line('M262 88l-20 6', 9),
  ],
  tourer: [
    ...wheel(82, 42, 14), ...wheel(326, 42, 13), rod('M326 180L292 96', 'metal', 9), rod('M82 180L170 166', 'metal', 9), ...engine(178, 126, 70, 68), shape('M94 182l72 4v13l-76 -2z', 'metal'), shape('M174 112Q184 78 226 78Q256 82 264 104L240 122Z', 'paint'),
    shape('M96 98Q112 92 132 98Q150 104 182 102L180 118L104 118Z', 'dark'), shape('M224 112Q246 72 288 76Q322 80 332 108Q318 116 308 136L282 172Q262 184 240 176Q256 150 224 112Z', 'paint'), shape('M256 80Q262 34 278 26Q304 46 316 84Q288 72 256 80Z', 'light'), shape('M308 90Q328 92 330 106L310 108Z', 'lamp'),
    shape('M56 118h82q8 0 8 8v38q0 8 -8 8H62q-10 0 -10 -10v-36q0 -8 4 -8z', 'paint'), line('M54 138h92', 4, 'second'), shape('M48 62h58q8 0 8 8v28H42V70q0 -8 6 -8z', 'paint'), line('M42 80h72', 4, 'second'), shape('M292 146Q326 122 362 148L354 154Q326 136 296 154Z', 'paint'), ...bars(268, 90, 244, 76),
  ],
  cruiser: [
    ...wheel(72, 40, 17), ...wheel(346, 42, 11, { spokes: 14, thin: true }), rod('M346 180L276 74', 'light', 9), rod('M72 182L160 178', 'metal', 9), ...engine(160, 116, 84, 84, true), rod('M226 166Q250 196 206 198L76 198', 'light', 9), rod('M196 178Q214 186 180 186L70 186', 'light', 8),
    rod('M268 96L160 128L118 132M262 104L236 190', 'dark', 6), shape('M180 118Q198 86 244 86Q270 88 272 98Q238 120 180 124Z', 'paint'), shape('M106 126Q116 110 130 120Q150 132 184 118L180 132Q150 146 112 138Z', 'dark'), shape('M24 172Q32 126 78 128Q112 132 118 160L110 162Q100 142 74 142Q42 146 32 176Z', 'paint'),
    shape('M312 154Q344 124 380 156L374 162Q346 138 318 160Z', 'paint'), line('M272 78Q262 46 232 52', 5), line('M236 51l-20 5', 9), ...lamp(290, 94, 14),
  ],
  muscle: [
    ...wheel(80, 45, 24), ...wheel(330, 42, 15), rod('M80 178L170 172', 'metal', 14), rod('M330 180L286 84', 'metal', 12), ...engine(152, 106, 104, 90, true), rod('M238 160Q258 194 214 198L176 198', 'light', 11), shape('M96 184l92 0v18l-100 0z', 'metal'), shape('M98 176l84 -6v14l-88 4z', 'light'),
    shape('M172 106Q184 64 244 66Q284 70 288 100L252 122L196 120Z', 'paint'), shape('M222 98L272 88L262 118L228 122Z', 'second'), shape('M104 104Q122 90 138 104Q156 112 180 106L176 122Q136 130 108 120Z', 'dark'), shape('M44 116Q74 92 112 100L112 122Q80 118 48 128Z', 'paint'),
    shape('M294 148Q330 122 366 150L358 156Q330 138 300 158Z', 'paint'), ...bars(284, 84, 256, 66), ...lamp(306, 96, 17),
  ],
  offroad: [
    ...wheel(82, 43, 13, { spokes: 16, thin: true, knobs: true }), ...wheel(324, 49, 12, { spokes: 16, thin: true, knobs: true }), rod('M324 173L276 60', 'second', 9), rod('M82 179L176 150', 'metal', 8), ...engine(172, 106, 60, 68), rod('M214 112Q240 130 216 148Q176 132 150 118L86 108', 'metal', 8),
    shape('M66 104l66 6l-4 16l-64 -8z', 'light'), rod('M266 78L184 98L176 152M266 86L226 160', 'dark', 6), shape('M50 72L190 78Q224 66 262 66L254 84L214 92L120 92L56 82Z', 'dark'), shape('M44 70L118 90L142 118L118 114L92 92L40 78Z', 'paint'), shape('M196 80Q230 62 270 68L262 92L236 124L212 126L206 98Z', 'paint'),
    shape('M262 104Q312 78 372 108L362 112Q318 98 268 114Z', 'paint'), shape('M272 52L296 56L302 92L278 92Z', 'second'), ...bars(270, 58, 252, 42),
  ],
  scooter: [
    ...wheel(98, 29, 12), ...wheel(312, 29, 11), rod('M312 193L280 92', 'metal', 8), shape('M58 122Q64 104 92 102L184 102Q192 140 190 176L186 196L128 200Q126 168 98 166Q74 166 66 182Q48 160 58 122Z', 'paint'), shape('M184 176L262 180Q276 180 276 190L272 198L180 200Z', 'second'),
    shape('M262 182Q284 150 268 84L288 80Q312 122 300 168Q286 190 274 196Z', 'paint'), shape('M284 178Q306 150 342 176Q346 186 338 188Q316 164 292 188Z', 'paint'), shape('M74 100Q76 86 98 86Q136 90 178 86Q192 88 188 102Z', 'dark'), shape('M260 86Q258 66 282 64Q300 68 298 84L282 90Z', 'paint'),
    ...lamp(294, 76, 9), line('M272 68l-22 -5', 8), ...mirror(268, 62), shape('M58 126l14 0l-4 14l-10 0z', 'red'),
  ],
  monkey: [
    ...wheel(120, 33, 17), ...wheel(286, 33, 16), rod('M286 189L250 98', 'light', 9), rod('M120 189L184 172', 'metal', 8), ...engine(172, 138, 54, 50), rod('M206 142Q224 160 200 162L112 148', 'light', 9), rod('M246 108L170 128L176 172M246 114L222 170', 'paint', 7),
    shape('M180 128Q186 100 220 98Q246 100 250 116L218 134Z', 'paint'), shape('M104 118Q100 98 122 100Q152 106 178 104Q188 112 182 126Q140 130 110 128Z', 'dark'), shape('M252 154Q286 132 320 158L312 164Q286 146 258 164Z', 'light'), shape('M84 160Q104 136 146 146L142 154Q110 148 92 166Z', 'light'),
    line('M250 98Q246 66 226 58', 6, 'metal'), line('M230 58l-20 4', 10), ...lamp(268, 108, 15), ...mirror(230, 58),
  ],
};
