const DIAMOND = "M30 122l12 17-12 17-12-17z";
const HEART =
  "M30 156c-22-16-17-32-8-32 5 0 8 5 8 7 0-2 3-7 8-7 9 0 14 16-8 32z";

function Bottle({
  height,
  glass,
  mark,
}: {
  height: number;
  glass: string;
  mark: string;
}) {
  return (
    <svg
      viewBox="0 0 60 200"
      height={height}
      width={height * 0.3}
      aria-hidden="true"
      className="block shrink-0"
    >
      <path
        d="M22 4h16v52c0 14 18 18 18 40v98c0 4-2 6-6 6H10c-4 0-6-2-6-6V96c0-22 18-26 18-40z"
        fill={glass}
      />
      <path
        d="M10 100c0-14 14-20 16-34v128H12c-2 0-2-1-2-4z"
        fill="#fff"
        opacity={0.13}
      />
      <rect x={20} width={20} height={16} rx={2} fill="#c4963f" />
      <rect x={4} y={112} width={52} height={54} fill="#efe4cc" />
      <path d={mark} fill="#6e2f22" />
    </svg>
  );
}

function Beer({ height }: { height: number }) {
  return (
    <svg
      viewBox="0 0 80 120"
      height={height}
      width={height * 0.667}
      aria-hidden="true"
      className="block shrink-0"
    >
      <path d="M12 10h56l-7 104c0 3-2 5-5 5H24c-3 0-5-2-5-5z" fill="#d79a35" />
      <path d="M12 10h56l-2 26H14z" fill="#fbf3df" />
      <path
        d="M10 14c0-9 12-12 18-7 6-8 20-7 24 0 8-5 18-1 18 7 0 8-10 9-14 6-6 6-14 6-19 1-6 5-12 4-14 0-6 3-13 1-13-7z"
        fill="#fffaf0"
      />
      <path d="M22 44l4 66h6l-3-66z" fill="#fff" opacity={0.35} />
    </svg>
  );
}

/** What stands behind a bar, from the left; `size` is how high it is next to the tallest. */
const THINGS = [
  { glass: "#24452f", mark: DIAMOND, size: 1 },
  { glass: "#5a2a14", mark: HEART, size: 0.86 },
  { glass: null, mark: "", size: 0.5 },
  { glass: "#3a2a5a", mark: DIAMOND, size: 0.95 },
  { glass: "#24452f", mark: HEART, size: 0.82 },
] as const;

/**
 * Bottles and a beer for the room the games leave on a shelf, so a shelf that isn't full still
 * looks finished. As many as fit, starting with another one on every shelf.
 */
export function Bottles({
  width,
  height,
  first = 0,
}: {
  width: number;
  /** How high the boxes next to them are. */
  height: number;
  first?: number;
}) {
  const tall = Math.min(230, height * 0.86);
  // A bottle and the gap beside it; two groups of them at most.
  const many = Math.min(5, Math.floor(width / (tall * 0.3 + 12)));
  return Array.from({ length: Math.max(0, many) }, (_, i) => {
    const thing = THINGS[(first + i) % THINGS.length] ?? THINGS[0];
    const key = `${first}-${i}`;
    return (
      <span key={key} className="relative">
        {/* Its shadow, where it stands on the wood. */}
        <span className="absolute inset-x-0 -right-[12%] -bottom-[3px] h-2 rounded-[50%] bg-black/75 blur-[2px]" />
        <span className="relative block">
          {thing.glass ? (
            <Bottle
              height={tall * thing.size}
              glass={thing.glass}
              mark={thing.mark}
            />
          ) : (
            <Beer height={tall * thing.size} />
          )}
        </span>
      </span>
    );
  });
}
