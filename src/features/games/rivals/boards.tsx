import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { Button, T, useAccent, useLook } from '@/components/ui';
import { tick } from '@/lib/haptics';
import { chess, inCheck } from './chess';
import { boxes, lineAt } from './dots';
import { draughts } from './draughts';
import { across, high, lands } from './four';
import type { RivalName, States } from './plays';
import { reversi, turned } from './reversi';
import type { Side } from './rules';
import { fleet, ships, sunk, wide } from './sea';

export interface BoardProps<S> { state: S; /** Whose board it is: at the bottom, and in gold. */ me: Side; /** Whoever holds this phone is on turn. */ can: boolean; over: boolean; onMove: (move: number) => void; size: number; /** What the two are called. */ names: [string, string] }

/** The colours of the two: gold for whose phone it is. */
export function useSides() {
  const { accents, colors, mode } = useLook();
  const ink = mode === 'dark' ? accents.home.page : colors.surface;
  return [{ fill: accents.home.fill, line: ink }, { fill: accents.us.strong, line: ink }] as const;
}
type Paint = ReturnType<typeof useSides>[number];

/** Something round of one of the two. The other one has a ring in it, for who doesn't tell colours by themselves. */
export const Piece = ({ x, y, r, of, mine, dim }: { x: number; y: number; r: number; of: Paint; mine: boolean; dim?: boolean }) => (
  <G opacity={dim ? 0.35 : 1}><Circle cx={x} cy={y} r={r} fill={of.fill} />{mine ? null : <Circle cx={x} cy={y} r={r * 0.62} fill="none" stroke={of.line} strokeWidth={Math.max(1.2, r * 0.13)} />}</G>
);

/** Places that can be tapped, over a drawing. */
function Squares({ columns, rows, size, places, children, testID }: { columns: number; rows: number; size: number; places: { at: number; label: string; can: boolean; onPress: () => void }[]; children: ReactNode; testID: string }) {
  const cell = size / columns;
  return (
    <View testID={testID} style={{ width: size, height: cell * rows, alignSelf: 'center' }}>
      <Svg pointerEvents="none" width={size} height={cell * rows}>{children}</Svg>
      {places.map(({ at, label, can, onPress }) => (
        <Pressable key={at} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !can }} disabled={!can} onPress={() => { tick(); onPress(); }}
          style={{ position: 'absolute', left: (at % columns) * cell, top: Math.floor(at / columns) * cell, width: cell, height: cell }} />
      ))}
    </View>
  );
}

/** The squares of chess and draughts, quiet enough for what stands on them. */
function Checks({ size, marked }: { size: number; marked: number[] }) {
  const accent = useAccent();
  const { colors } = useLook();
  const cell = size / 8;
  return <>
    <Rect width={size} height={size} rx={4} fill={colors.surface} />
    {Array.from({ length: 64 }, (_, i) => ((i >> 3) + i) % 2 || marked.includes(i) ? <Rect key={i} x={(i % 8) * cell} y={(i >> 3) * cell} width={cell} height={cell} fill={marked.includes(i) ? accent.fill : colors.ink} fillOpacity={marked.includes(i) ? 0.28 : 0.13} /> : null)}
    <Rect x={0.75} y={0.75} width={size - 1.5} height={size - 1.5} rx={4} fill="none" stroke={accent.rim} strokeWidth={1.5} />
  </>;
}
const place = (at: number) => `${'abcdefgh'[at % 8]}${8 - (at >> 3)}`;

/** Tap one, then where it goes: the same for chess and draughts. */
function useMoving(all: number[], can: boolean, onMove: (move: number) => void, key: string) {
  const [picked, setPicked] = useState<{ at: number; key: string } | null>(null);
  const starts = can ? [...new Set(all.map((m) => m >> 6))] : [];
  // Only one can go on: it is picked already.
  const at = !can ? null : picked?.key === key && starts.includes(picked.at) ? picked.at : starts.length === 1 ? starts[0] : null;
  const to = at === null ? [] : all.filter((m) => m >> 6 === at).map((m) => m & 63);
  return { at, to, starts, tap: (i: number) => { if (at !== null && to.includes(i)) onMove(at * 64 + i); else setPicked(i === at ? null : { at: i, key }); } };
}

const kinds = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
const base = 'M10.5 32.5h19a2 2 0 0 1 2 2v1.5h-23v-1.5a2 2 0 0 1 2-2z';
const men: Record<number, ReactNode> = {
  1: <><Path d="M20 7.5a5.6 5.6 0 0 1 3.9 9.6h2.3v2.4h-3.4c.3 5 1.7 8.6 4.2 11.5H13c2.5-2.9 3.9-6.5 4.2-11.5h-3.4v-2.4h2.3A5.6 5.6 0 0 1 20 7.5z" /></>,
  2: <Path d="M12.5 31c0-7 5.3-8.6 5.8-12.6-1.7 1.5-3.7 2.6-6.3 2.9-1.6.2-3.2-1.7-2.7-3.3l5.4-8.3.6-4.5 3.7 2.6c7.7.6 11.3 7 9.5 23.2z" />,
  3: <><Circle cx={20} cy={5.3} r={2.3} /><Path d="M20 8c4.7 4.2 6.8 7.7 6.8 11 0 2.3-1.3 4-3.3 5l1.9 7H14.6l1.9-7c-2-1-3.3-2.7-3.3-5 0-3.3 2.1-6.8 6.8-11z" /></>,
  4: <Path d="M11 6.5h4.2v3.3h2.7V6.5h4.2v3.3h2.7V6.5H29v7.3l-3 2.7v10.7l2 3.8H12l2-3.8V16.5l-3-2.7z" />,
  5: <><Path d="M8.5 12l5.3 6.2L16 8.3l4 8.9 4-8.9 2.2 9.9 5.3-6.2-3.6 19H12.1z" /><Circle cx={8} cy={10.2} r={2} /><Circle cx={15.7} cy={6.5} r={2} /><Circle cx={24.3} cy={6.5} r={2} /><Circle cx={32} cy={10.2} r={2} /></>,
  6: <Path d="M18.6 3.5h2.8v2.7h2.7V9h-2.7v3.6c5.6-3 11.6.7 10.5 6.6-.6 3.5-3.9 6-5.3 11.8H13.4C12 25.2 8.7 22.7 8.1 19.2c-1.1-5.9 4.9-9.6 10.5-6.6V9h-2.7V6.2h2.7z" />,
};

function ChessBoard({ state, me, can, onMove, size, names }: BoardProps<States['chess']>) {
  const sides = useSides();
  const accent = useAccent();
  const { colors } = useLook();
  const cell = size / 8;
  /** Turned round for whoever is on the other side. */
  const seen = (i: number) => (me ? 63 - i : i);
  const { at, to, starts, tap } = useMoving(can ? chess.moves(state) : [], can, onMove, state.board.join());
  const check = inCheck(state) ? state.board.indexOf(state.turn ? -6 : 6) : -1;
  const marked = [...(at === null ? (state.last < 0 ? [] : [state.last >> 6, state.last & 63]) : [at])].map(seen);
  return (
    <Squares testID="board" columns={8} rows={8} size={size} places={state.board.map((p, i) => ({
      at: seen(i), can: starts.includes(i) || to.includes(i), onPress: () => tap(i),
      label: `${place(i)}${p ? `, ${kinds[Math.abs(p)]}, ${names[p > 0 ? 0 : 1]}` : ''}${to.includes(i) ? ', move here' : ''}`,
    }))}>
      <Checks size={size} marked={marked} />
      {state.board.map((p, i) => {
        const [x, y] = [(seen(i) % 8) * cell, (seen(i) >> 3) * cell];
        const of = sides[(p > 0 ? 0 : 1) === me ? 0 : 1];
        return (
          <G key={i}>
            {i === check ? <Circle cx={x + cell / 2} cy={y + cell / 2} r={cell * 0.46} fill="none" stroke={colors.ink} strokeWidth={2} strokeDasharray="4 3" /> : null}
            {p ? <G transform={`translate(${x + cell * 0.05} ${y + cell * 0.04}) scale(${(cell * 0.9) / 40})`} fill={of.fill} stroke={of.line} strokeWidth={1.3} strokeLinejoin="round">{men[Math.abs(p)]}<Path d={base} /></G> : null}
            {to.includes(i) ? <Circle cx={x + cell / 2} cy={y + cell / 2} r={p ? cell * 0.46 : cell * 0.15} fill={p ? 'none' : accent.strong} stroke={accent.strong} strokeWidth={p ? 2.5 : 0} /> : null}
          </G>
        );
      })}
    </Squares>
  );
}

function DraughtsBoard({ state, me, can, onMove, size, names }: BoardProps<States['draughts']>) {
  const sides = useSides();
  const accent = useAccent();
  const cell = size / 8;
  const seen = (i: number) => (me ? 63 - i : i);
  const { at, to, starts, tap } = useMoving(can ? draughts.moves(state) : [], can, onMove, state.board.join() + state.must);
  const marked = (at === null ? (state.last < 0 ? [] : [state.last >> 6, state.last & 63]) : [at]).map(seen);
  return (
    <Squares testID="board" columns={8} rows={8} size={size} places={state.board.flatMap((p, i) => (((i >> 3) + i) % 2 ? [{
      at: seen(i), can: starts.includes(i) || to.includes(i), onPress: () => tap(i),
      label: `${place(i)}${p ? `, ${Math.abs(p) === 2 ? 'king' : 'piece'}, ${names[p > 0 ? 0 : 1]}` : ''}${to.includes(i) ? ', move here' : ''}`,
    }] : []))}>
      <Checks size={size} marked={marked} />
      {state.board.map((p, i) => {
        const [x, y] = [((seen(i) % 8) + 0.5) * cell, ((seen(i) >> 3) + 0.5) * cell];
        const mine = (p > 0 ? 0 : 1) === me;
        const of = sides[mine ? 0 : 1];
        return (
          <G key={i}>
            {p ? <Piece x={x} y={y} r={cell * 0.38} of={of} mine={mine || Math.abs(p) === 2} /> : null}
            {Math.abs(p) === 2 ? <Path d="M-7 5l-1.5-9 4.5 3.5L0-7l4 6.5L8.5-4 7 5z" transform={`translate(${x} ${y + 1}) scale(${cell / 38})`} fill={of.line} /> : null}
            {/* Who can move, where taking is a must or one has to go on. */}
            {at === null && starts.includes(i) && starts.length < 4 ? <Circle cx={x} cy={y} r={cell * 0.45} fill="none" stroke={accent.strong} strokeWidth={1.5} /> : null}
            {to.includes(i) ? <Circle cx={x} cy={y} r={cell * 0.15} fill={accent.strong} /> : null}
          </G>
        );
      })}
    </Squares>
  );
}

function FourBoard({ state, me, can, onMove, size, names }: BoardProps<States['four']>) {
  const sides = useSides();
  const accent = useAccent();
  const { colors } = useLook();
  const cell = size / across;
  return (
    <View testID="board" style={{ width: size, height: cell * high, alignSelf: 'center' }}>
      <Svg pointerEvents="none" width={size} height={cell * high}>
        <Rect x={0.75} y={0.75} width={size - 1.5} height={cell * high - 1.5} rx={18} fill={colors.surface} stroke={accent.rim} strokeWidth={1.5} />
        {state.board.map((p, i) => {
          const [x, y] = [((i % across) + 0.5) * cell, (Math.floor(i / across) + 0.5) * cell];
          return p < 0 ? <Circle key={i} cx={x} cy={y} r={cell * 0.39} fill={accent.page} stroke={colors.line} strokeWidth={1} />
            : <Piece key={i} x={x} y={y} r={cell * 0.4} of={sides[p === me ? 0 : 1]} mine={p === me} dim={Boolean(state.row && !state.row.includes(i))} />;
        })}
      </Svg>
      {Array.from({ length: across }, (_, c) => {
        const free = lands(state.board, c) >= 0;
        const pieces = [5, 4, 3, 2, 1, 0].flatMap((y) => { const p = state.board[y * across + c]; return p < 0 ? [] : [names[p]]; });
        return <Pressable key={c} accessibilityRole="button" accessibilityLabel={`Column ${c + 1}${pieces.length ? `, from the bottom: ${pieces.join(', ')}` : ', empty'}`} accessibilityState={{ disabled: !can || !free }} disabled={!can || !free} onPress={() => { tick(); onMove(c); }}
          style={({ pressed }) => ({ position: 'absolute', left: c * cell, top: 0, width: cell, height: cell * high, borderRadius: 18, backgroundColor: pressed ? `${accent.fill}22` : undefined })} />;
      })}
    </View>
  );
}

function ReversiBoard({ state, me, can, onMove, size, names }: BoardProps<States['reversi']>) {
  const sides = useSides();
  const accent = useAccent();
  const { colors } = useLook();
  const cell = size / 8;
  const open = can ? reversi.moves(state) : [];
  return (
    <Squares testID="board" columns={8} rows={8} size={size} places={state.board.map((p, i) => ({ at: i, can: open.includes(i), onPress: () => onMove(i), label: `${place(i)}${p < 0 ? '' : `, ${names[p]}`}${open.includes(i) ? `, turns over ${turned(state.board, i, state.turn).length}` : ''}` }))}>
      <Rect x={0.75} y={0.75} width={size - 1.5} height={size - 1.5} rx={14} fill={colors.surface} stroke={accent.rim} strokeWidth={1.5} />
      {[1, 2, 3, 4, 5, 6, 7].map((n) => <G key={n} stroke={colors.line} strokeWidth={1}><Line x1={n * cell} y1={4} x2={n * cell} y2={size - 4} /><Line x1={4} y1={n * cell} x2={size - 4} y2={n * cell} /></G>)}
      {state.board.map((p, i) => {
        const [x, y] = [((i % 8) + 0.5) * cell, ((i >> 3) + 0.5) * cell];
        return p >= 0 ? <G key={i}><Piece x={x} y={y} r={cell * 0.39} of={sides[p === me ? 0 : 1]} mine={p === me} />{i === state.last ? <Circle cx={x} cy={y} r={cell * 0.46} fill="none" stroke={colors.ink} strokeOpacity={0.6} strokeWidth={1.5} /> : null}</G>
          : open.includes(i) ? <Circle key={i} cx={x} cy={y} r={cell * 0.11} fill={accent.strong} fillOpacity={0.8} /> : null;
      })}
    </Squares>
  );
}

function DotsBoard({ state, me, can, onMove, size, names }: BoardProps<States['dots']>) {
  const sides = useSides();
  const { colors } = useLook();
  const rim = 15, step = (size - 2 * rim) / boxes;
  const [touch, short] = [Math.min(44, step * 0.62), step * 0.72];
  return (
    <View testID="board" style={{ width: size, height: size, alignSelf: 'center' }}>
      <Svg pointerEvents="none" width={size} height={size}>
        {state.boxes.map((b, i) => (b < 0 ? null : (
          <G key={i}><Rect x={rim + (i % boxes) * step + 4} y={rim + Math.floor(i / boxes) * step + 4} width={step - 8} height={step - 8} rx={8} fill={sides[b === me ? 0 : 1].fill} fillOpacity={0.28} />
            <Piece x={rim + ((i % boxes) + 0.5) * step} y={rim + (Math.floor(i / boxes) + 0.5) * step} r={step * 0.17} of={sides[b === me ? 0 : 1]} mine={b === me} /></G>
        )))}
        {state.lines.map((l, i) => {
          const { x, y, lies } = lineAt(i);
          const [a, b] = [rim + x * step, rim + y * step];
          return <Line key={i} x1={a} y1={b} x2={lies ? a + step : a} y2={lies ? b : b + step} stroke={l < 0 ? colors.line : i === state.last ? colors.ink : sides[l === me ? 0 : 1].fill} strokeWidth={l < 0 ? 1.5 : 4.5} strokeDasharray={l < 0 ? '3 5' : undefined} strokeLinecap="round" />;
        })}
        {Array.from({ length: (boxes + 1) ** 2 }, (_, i) => <Circle key={i} cx={rim + (i % (boxes + 1)) * step} cy={rim + Math.floor(i / (boxes + 1)) * step} r={4.5} fill={colors.ink} />)}
      </Svg>
      {state.lines.map((l, i) => {
        const { x, y, lies } = lineAt(i);
        const [mx, my] = [rim + (x + (lies ? 0.5 : 0)) * step, rim + (y + (lies ? 0 : 0.5)) * step];
        const [w, h] = lies ? [short, touch] : [touch, short];
        return <Pressable key={i} accessibilityRole="button" accessibilityLabel={`Line ${lies ? 'across' : 'down'}, row ${y + 1}, ${x + 1}${l < 0 ? '' : `, ${names[l]}`}`} accessibilityState={{ disabled: !can || l >= 0 }} disabled={!can || l >= 0} onPress={() => { tick(); onMove(i); }}
          style={{ position: 'absolute', left: mx - w / 2, top: my - h / 2, width: w, height: h }} />;
      })}
    </View>
  );
}

const newSeed = () => Math.floor(Math.random() * 2 ** 30);
/** One of the two seas. `found` is what the other side has found on it. */
function Water({ size, hidden, found, last, of, down }: { size: number; /** Ships that can be seen. */ hidden: number[] | null; found: number[]; last: number; of: Paint; down: boolean[] }) {
  const accent = useAccent();
  const { colors } = useLook();
  const cell = size / wide;
  return <>
    <Rect x={0.75} y={0.75} width={size - 1.5} height={size - 1.5} rx={12} fill={colors.surface} stroke={accent.rim} strokeWidth={1.5} />
    {[1, 2, 3, 4, 5, 6, 7].map((n) => <G key={n} stroke={colors.line} strokeWidth={0.8}><Line x1={n * cell} y1={3} x2={n * cell} y2={size - 3} /><Line x1={3} y1={n * cell} x2={size - 3} y2={n * cell} /></G>)}
    {hidden ? ships.map((_, n) => {
      const at = hidden.flatMap((s, i) => (s === n + 1 ? [i] : []));
      const [a, b] = [at[0], at[at.length - 1]];
      return <Rect key={n} x={(a % wide) * cell + cell * 0.12} y={Math.floor(a / wide) * cell + cell * 0.12} width={((b - a) % wide + 1) * cell - cell * 0.24} height={(Math.floor(b / wide) - Math.floor(a / wide) + 1) * cell - cell * 0.24} rx={cell * 0.36} fill={of.fill} fillOpacity={down[n] ? 0.4 : 0.9} />;
    }) : null}
    {found.map((x, i) => {
      if (!x) return null;
      const [cx, cy] = [((i % wide) + 0.5) * cell, (Math.floor(i / wide) + 0.5) * cell];
      const r = cell * 0.2;
      return <G key={i}>
        {x === 1 ? <Circle cx={cx} cy={cy} r={cell * 0.09} fill={colors.muted} /> : <>{hidden ? null : <Rect x={cx - cell * 0.4} y={cy - cell * 0.4} width={cell * 0.8} height={cell * 0.8} rx={cell * 0.2} fill={of.fill} fillOpacity={0.5} />}<Path d={`M${cx - r} ${cy - r}L${cx + r} ${cy + r}M${cx + r} ${cy - r}L${cx - r} ${cy + r}`} stroke={colors.ink} strokeWidth={Math.max(1.8, cell * 0.08)} strokeLinecap="round" /></>}
        {i === last ? <Rect x={cx - cell / 2 + 1.5} y={cy - cell / 2 + 1.5} width={cell - 3} height={cell - 3} rx={cell * 0.2} fill="none" stroke={colors.ink} strokeWidth={1.8} /> : null}
      </G>;
    })}
  </>;
}
function SeaBoard({ state, me, can, over, onMove, size, names }: BoardProps<States['sea']>) {
  const sides = useSides();
  const { colors } = useLook();
  const [seed, setSeed] = useState(newSeed);
  const them: Side = me ? 0 : 1;
  const [mine, theirs] = [state.fleets[me], state.fleets[them]];
  const none = Array<number>(wide * wide).fill(0);
  if (!mine) {
    const mini = Math.min(size, 330);
    return (
      <View style={{ gap: 12, alignItems: 'center' }}>
        <T style={{ textAlign: 'center' }}>Your five ships. Shuffle until you like where they lie.</T>
        <Svg accessibilityLabel="Your ships" width={mini} height={mini}><Water size={mini} hidden={fleet(seed)} found={none} last={-1} of={sides[0]} down={ships.map(() => false)} /></Svg>
        <View style={{ flexDirection: 'row', gap: 10 }}><Button small kind="soft" icon="shuffle" label="Shuffle" onPress={() => setSeed(newSeed())} /><Button small icon="check" label="They stay there" disabled={!can} onPress={() => onMove(seed)} /></View>
      </View>
    );
  }
  const [big, small] = [Math.min(size, 380), Math.min(size * 0.48, 180)];
  const [down, gone] = [sunk(state, me), sunk(state, them)];
  const shot = (i: number) => ['', ', water', ', a hit'][state.shots[me][i]];
  const justThem = state.last >= 0 && state.shots[them][state.last] > 0 && (state.turn === me || state.shots[them][state.last] === 2) ? state.last : -1;
  return (
    <View style={{ gap: 12 }}>
      <Squares testID="board" columns={wide} rows={wide} size={big} places={none.map((_, i) => ({ at: i, can: can && Boolean(theirs) && !state.shots[me][i], onPress: () => onMove(i), label: `${place(i)}${shot(i)}` }))}>
        <Water size={big} hidden={over ? theirs : null} found={state.shots[me]} last={-1} of={sides[1]} down={down} />
      </Squares>
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center', alignSelf: 'center', width: big }}>
        <Svg accessibilityLabel={`Your sea: ${gone.filter(Boolean).length} of your ships are sunk`} width={small} height={small}><Water size={small} hidden={mine} found={state.shots[them]} last={justThem} of={sides[0]} down={gone} /></Svg>
        <View style={{ flex: 1, gap: 8 }} accessible accessibilityLabel={`You sank ${down.filter(Boolean).length} of ${ships.length} ships`}>
          <T kind="small" numberOfLines={1}>{names[them]}</T>
          {ships.map((long, n) => <View key={n} style={{ flexDirection: 'row', gap: 3 }}>{Array.from({ length: long }, (_, i) => <View key={i} style={{ width: 15, height: 10, borderRadius: 4, borderWidth: 1.2, borderColor: down[n] ? sides[1].fill : colors.muted, backgroundColor: down[n] ? sides[1].fill : undefined }} />)}</View>)}
        </View>
      </View>
    </View>
  );
}

export const boards: { [K in RivalName]: (props: BoardProps<States[K]>) => ReactNode } = { chess: ChessBoard, draughts: DraughtsBoard, four: FourBoard, reversi: ReversiBoard, sea: SeaBoard, dots: DotsBoard };

/** One sign for each, in the lines of the other games. */
export const rivalSigns = (color: string): Record<RivalName | 'bat', ReactNode> => ({
  chess: <Path d="M9 21.5c0-5 3.7-6 4-8.8-1.2 1-2.6 1.7-4.4 1.9-1.2.1-2.2-1.2-1.9-2.3l3.8-5.7.4-3 2.6 1.8c5.3.4 7.8 4.8 6.6 16.1zM7 25h15" />,
  draughts: <><Circle cx={11} cy={17} r={8} /><Circle cx={11} cy={17} r={4.3} /><Path d="M13.5 5.5a8 8 0 1 1 7.3 14" /></>,
  four: <><Path d="M3 4v20h22V4" /><Circle cx={8.5} cy={18.8} r={2.4} fill={color} /><Circle cx={14} cy={18.8} r={2.4} /><Circle cx={19.5} cy={18.8} r={2.4} /><Circle cx={14} cy={12.5} r={2.4} fill={color} /><Circle cx={19.5} cy={6.3} r={2.4} fill={color} /></>,
  reversi: <><Circle cx={14} cy={14} r={10.5} /><Path d="M14 3.5a10.5 10.5 0 0 1 0 21z" fill={color} /></>,
  sea: <><Path d="M4 17.5h20l-3 5.5H7zM8 17.5V12h9l3 5.5M12 12V6h3.5" /><Path d="M2.5 26.2h23" strokeOpacity={0.6} /></>,
  dots: <><Path d="M5 5h9M5 5v9M5 14h9M14 5v9" /><Rect x={7.8} y={7.8} width={3.4} height={3.4} fill={color} strokeWidth={0} />{[[23, 5], [23, 14], [5, 23], [14, 23], [23, 23]].map(([x, y]) => <Ellipse key={`${x}${y}`} cx={x} cy={y} rx={1.5} ry={1.5} fill={color} strokeWidth={0} />)}</>,
  bat: <><Path d="M4 4.5h11M13 23.5h11" strokeWidth={3} /><Circle cx={17} cy={12} r={2.3} fill={color} /><Path d="M14 15.5l-3.5 4" strokeDasharray="1.5 3" /></>,
});
