import {
  type FocusEvent,
  type ReactNode,
  type Ref,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Bottles } from "./Bottles";
import { GameBox } from "./GameBox";
import {
  divide,
  type ShelfGame,
  type ShelfPlan,
  shelfPlan,
  UNDER_BOX,
} from "./shelves";
import { WallShelf } from "./WallShelf";

/** The room for the shelves (px): the width of the list, and what is free below its top. */
function useRoom(list: RefObject<HTMLElement | null>) {
  const [room, setRoom] = useState<{ width: number; height: number }>();
  useLayoutEffect(() => {
    const el = list.current;
    // The wall: what the shelves are placed in, and scroll in.
    const around = el?.offsetParent;
    if (!el || !around) return;
    const measure = () => {
      const width = el.clientWidth;
      const height = around.clientHeight - el.offsetTop - 6;
      setRoom((r) =>
        r?.width === width && r.height === height ? r : { width, height },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    observer.observe(around);
    return () => observer.disconnect();
  }, [list]);
  return room;
}

/** The wood of one shelf, from one side of the wall to the other. */
function Plank({
  plan,
  width,
  row,
  from,
  count,
}: {
  plan: ShelfPlan;
  /** The width of the list; the shelf sticks out a little on both sides. */
  width: number;
  /** Which shelf it is, from the top. */
  row: number;
  /** The first place with a box, and how many boxes there are from there. */
  from: number;
  count: number;
}) {
  const { box, slot, side, columns } = plan;
  // Room for a paper ticket on the front, and for the next shelf below it.
  const large = box.width >= 208;
  const scale = large ? 0.85 : 0.7;
  const units = (px: number) => px / scale;
  const back = units(box.height * 0.016 + 1);
  // Next to the list there is less room on a phone.
  const out = width < 560 ? 12 : 22;
  const lean = 1.6 * (12 + back);
  // Small boxes stand close to the shelf above them: there only the ends show a bracket.
  const places = large
    ? Array.from({ length: columns + 1 }, (_, i) => i)
    : [0, columns];
  return (
    <WallShelf
      scale={scale}
      top={row * (box.height + UNDER_BOX) + box.height}
      left={units(-out)}
      right={units(width + out) - lean}
      lean={{ left: lean * 0.7, right: lean }}
      back={back}
      boxes={Array.from({ length: count }, (_, i) => ({
        x: units(side + slot * (from + i) + (slot - box.width) / 2),
        width: units(box.width),
      }))}
      brackets={places.map((i) => {
        // Between two boxes, and in from the ends.
        const inset = i === 0 ? 24 : i === columns ? -60 : -12;
        return units(
          (i === 0 ? 0 : side + slot * i) + (i === columns ? side : 0) + inset,
        );
      })}
      drop={large ? 30 : 16}
      lamp={0.5}
      seed={row * 7}
    />
  );
}

/** Room on the shelf without a game: this many places, and what is beside them. */
function Leftover({
  plan,
  places,
  first,
}: {
  plan: ShelfPlan;
  places: number;
  first: number;
}) {
  const end = plan.side > 0;
  const width = places * plan.slot + (end ? plan.side : 0);
  return (
    <li
      role="presentation"
      className="relative"
      style={{ gridColumn: `span ${places + (end ? 1 : 0)}` }}
    >
      <span
        aria-hidden="true"
        className="relative flex items-end justify-center gap-3"
        style={{ height: plan.box.height }}
      >
        <Bottles width={width} height={plan.box.height} first={first} />
      </span>
    </li>
  );
}

/**
 * The games of the café on the shelves behind the bar. The boxes get as large as the room
 * allows; what a shelf has left is for the bottles. While you choose by players or length the
 * shelves stay as they were for the whole collection, so nothing jumps.
 */
export function Shelf<G extends ShelfGame>({
  games,
  total,
  listRef,
  onLook,
  onOpen,
}: {
  games: readonly G[];
  /** How many games there are without a choice. */
  total: number;
  listRef?: Ref<HTMLUListElement>;
  /** Points at a game, or at none any more. */
  onLook: (game: G | null) => void;
  onOpen: (game: G) => void;
}) {
  const place = useRef<HTMLDivElement>(null);
  const room = useRoom(place);
  const plan = room && shelfPlan(total, room.width, room.height);

  const used = plan ? plan.shelves.length * (plan.box.height + UNDER_BOX) : 0;

  const planks: ReactNode[] = [];
  const places: ReactNode[] = [];
  if (plan) {
    const shelves = divide(games.length, plan.columns);
    // Shelves that all fit stay up when there is less to put on them.
    if (used <= room.height) {
      while (shelves.length < plan.shelves.length) shelves.push(0);
    }
    let at = 0;
    shelves.forEach((count, s) => {
      const spare = plan.columns - count;
      // One shelf has its room on the right, the next on the left.
      const [left, right] = s % 2 === 0 ? [0, spare] : [spare, 0];
      // A shelf has no name but its place: the first, the second, and so on.
      const shelf = `shelf-${s}`;
      const leftover = (which: string, spots: number, first: number) =>
        (spots > 0 || plan.side > 0) && (
          <Leftover
            key={`${shelf}-${which}`}
            plan={plan}
            places={spots}
            first={first}
          />
        );
      planks.push(
        <Plank
          key={shelf}
          plan={plan}
          width={room.width}
          row={s}
          from={left}
          count={count}
        />,
      );
      places.push(leftover("left", left, s));
      for (const game of games.slice(at, at + count)) {
        places.push(
          <li key={game.id} className="relative flex justify-center">
            <GameBox
              game={game}
              box={plan.box}
              onLook={() => onLook(game)}
              onOpen={() => onOpen(game)}
            />
          </li>,
        );
      }
      places.push(leftover("right", right, s + 2));
      at += count;
    });
  }

  const columns =
    plan &&
    (plan.side > 0
      ? `1fr repeat(${plan.columns}, ${plan.slot}px) 1fr`
      : `repeat(${plan.columns}, minmax(0, 1fr))`);
  return (
    <div
      ref={place}
      style={{
        // A single shelf hangs in the middle of the wall, not all the way up.
        paddingTop: plan && Math.min(60, Math.max(0, room.height - used) / 2),
      }}
    >
      {plan && (
        <div className="relative">
          {planks}
          <ul
            ref={listRef}
            aria-label="Alle spellen"
            className="relative grid"
            style={{
              gridTemplateColumns: columns,
              gridAutoRows: plan.box.height + UNDER_BOX,
            }}
            onPointerLeave={() => onLook(null)}
            onBlur={(event: FocusEvent<HTMLElement>) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                onLook(null);
              }
            }}
          >
            {places}
          </ul>
        </div>
      )}
    </div>
  );
}
