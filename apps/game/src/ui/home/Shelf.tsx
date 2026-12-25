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

/** The wooden edge of the shelf under one place; next to each other they make one plank. */
export function Plank({ top }: { top: number }) {
  return (
    <span
      aria-hidden="true"
      className="absolute inset-x-0 h-4 bg-[#8a5a33] bg-[linear-gradient(rgb(255_220_170/0.35),transparent_22%_70%,rgb(0_0_0/0.35)),repeating-linear-gradient(90deg,rgb(60_30_10/0.18)_0_3px,transparent_3px_11px)] shadow-[0_9px_12px_rgb(0_0_0/0.55)]"
      style={{ top }}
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
      <Plank top={plan.box.height} />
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
      places.push(leftover("left", left, s));
      for (const game of games.slice(at, at + count)) {
        places.push(
          <li key={game.id} className="relative flex justify-center">
            <Plank top={plan.box.height} />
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
        <ul
          ref={listRef}
          aria-label="Alle spellen"
          className="grid"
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
      )}
    </div>
  );
}
