import { useId } from "react";

/** A box on the shelf: where its front begins, and how wide that is. */
export interface OnShelf {
  x: number;
  width: number;
}

interface WallShelfProps {
  /** How large one unit is (px). Everything below is in units, with a shelf 36 units thick. */
  scale: number;
  /** How far down the boxes on it end (px). */
  top: number;
  /** Where the front of the shelf begins and ends. */
  left: number;
  right: number;
  /** How far its ends lean to the right on their way to the wall. */
  lean: { left: number; right: number };
  /** How far the wood goes on behind the front of the boxes, up to the wall. */
  back: number;
  boxes: readonly OnShelf[];
  /** Where the brackets come out of the wall, and how far they stick out below the wood. */
  brackets: readonly number[];
  drop?: number;
  /** Where the lamp shines on it: 0 is the left end, 1 the right one. */
  lamp: number;
  /** Another number is another tree. */
  seed?: number;
}

/** How far the wood comes out in front of the boxes. */
const LEDGE = 12;
const UNDER = 48;

/**
 * A thick wooden shelf on brackets, behind the boxes that stand on it; y = 0 is where their
 * fronts touch the wood. You look at it as at the boxes: a little from above and from the right, so
 * every edge that goes to the wall leans to the right on its way up.
 */
export function WallShelf({
  scale,
  top,
  left,
  right,
  lean,
  back,
  boxes,
  brackets,
  drop = 36,
  lamp,
  seed = 0,
}: WallShelfProps) {
  const id = useId();
  const url = (name: string) => `url(#${id}${name})`;
  const wallLeft = left + lean.left;
  const wallRight = right + lean.right;
  const topFace = `M${left} ${LEDGE}L${wallLeft} ${-back}H${wallRight}L${right} ${LEDGE}Z`;
  const front = `M${left} ${LEDGE}H${right}V46Q${right} ${UNDER} ${right - 2} ${UNDER}H${left + 2}Q${left} ${UNDER} ${left} 46Z`;
  // Further away it is a little thinner.
  const end = `M${right} ${LEDGE}L${wallRight} ${-back}V${33 - back}L${right} ${UNDER}Z`;
  const low = UNDER + drop;
  return (
    <svg
      aria-hidden="true"
      width={1}
      height={1}
      className="pointer-events-none absolute left-0 overflow-visible"
      style={{ top }}
    >
      <defs>
        <linearGradient id={`${id}top`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8d5a30" />
          <stop offset="1" stopColor="#c98d52" />
        </linearGradient>
        <linearGradient id={`${id}front`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a2683a" />
          <stop offset="0.55" stopColor="#87532c" />
          <stop offset="1" stopColor="#5d361b" />
        </linearGradient>
        <linearGradient id={`${id}end`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6d4123" />
          <stop offset="1" stopColor="#3f2412" />
        </linearGradient>
        <linearGradient id={`${id}bracket`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.3" stopColor="#1d0e05" />
          <stop offset="1" stopColor="#54321a" />
        </linearGradient>
        {/* Warm under the lamp, darker the further away from it. */}
        <linearGradient id={`${id}lamp`} x1="0" y1="0" x2="1" y2="0">
          <stop
            offset="0"
            stopColor="#1c0d04"
            stopOpacity={Math.min(0.42, lamp * 0.8)}
          />
          <stop offset={lamp * 0.55} stopColor="#1c0d04" stopOpacity="0" />
          <stop offset={lamp} stopColor="#ffd296" stopOpacity="0.14" />
          <stop offset="1" stopColor="#1c0d04" stopOpacity={(1 - lamp) * 0.8} />
        </linearGradient>
        {/* Noise pulled out along the plank makes the grain, inside the shape it is put on. */}
        {[
          { name: "grainTop", frequency: "0.007 0.42", tree: 4 },
          { name: "grainFront", frequency: "0.006 0.2", tree: 11 },
        ].map(({ name, frequency, tree }) => (
          <filter
            key={name}
            id={`${id}${name}`}
            filterUnits="userSpaceOnUse"
            x={left}
            y={-back}
            width={wallRight - left}
            height={UNDER + back}
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency={frequency}
              numOctaves={4}
              seed={tree + seed}
            />
            <feColorMatrix values="0 0 0 0 0.2  0 0 0 0 0.09  0 0 0 0 0.03  3.4 0 0 0 -1.45" />
            <feComposite operator="in" in2="SourceGraphic" />
          </filter>
        ))}
        {[2, 5, 11].map((soft) => (
          <filter
            key={soft}
            id={`${id}soft${soft}`}
            filterUnits="userSpaceOnUse"
            x={left - 50}
            y={-60}
            width={wallRight - left + 100}
            height={230}
          >
            <feGaussianBlur stdDeviation={soft} />
          </filter>
        ))}
        <clipPath id={`${id}onTop`}>
          <path d={topFace} />
        </clipPath>
        <clipPath id={`${id}onEnd`}>
          <path d={end} />
        </clipPath>
      </defs>

      <g transform={`scale(${scale})`}>
        {/* Its shadow on the wall: wide and faint, and dark right under the wood. */}
        <path
          d={`M${left + 14} 20H${wallRight + 12}L${wallRight + 2} ${low}H${left + 34}Z`}
          fill="#000"
          opacity={0.5}
          filter={url("soft11")}
        />
        <path
          d={`M${left + 20} 20H${wallRight + 2}V42L${right + 8} 58H${left + 26}Z`}
          fill="#000"
          opacity={0.6}
          filter={url("soft5")}
        />

        {brackets.map((x) => (
          <g key={x} transform={`translate(${x} 0)`}>
            <path
              d={`M14 40H50V${low - 4}Q50 ${low} 47 ${low - 2}Q38 ${UNDER + drop * 0.62} 14 ${UNDER + drop * 0.5}Z`}
              fill="#241207"
              stroke="#1a0c04"
              strokeWidth={0.8}
            />
            <path
              d={`M0 40H14V${UNDER + drop * 0.5}H2Q0 ${UNDER + drop * 0.5} 0 ${UNDER + drop * 0.5 - 2}Z`}
              fill={url("bracket")}
            />
            <path
              d={`M14 ${UNDER + drop * 0.5}Q38 ${UNDER + drop * 0.62} 47 ${low - 2}`}
              fill="none"
              stroke="#b27a48"
              opacity={0.4}
            />
          </g>
        ))}

        <path d={topFace} fill={url("top")} />
        <path d={topFace} filter={url("grainTop")} opacity={0.6} />
        <path d={topFace} fill={url("lamp")} />
        {/* What stands on it keeps the light away: most where they touch, less further off. */}
        <g clipPath={url("onTop")}>
          <g fill="#120702" opacity={0.36} filter={url("soft5")}>
            {boxes.map(({ x, width }) => (
              <path
                key={x}
                d={`M${x - 6} 6H${x + width + 2}L${x + width * 1.15} -4V-14H${x - 6}Z`}
              />
            ))}
          </g>
          <g fill="#0c0401" opacity={0.85} filter={url("soft2")}>
            {boxes.map(({ x, width }) => (
              <path
                key={x}
                d={`M${x - 1} 2.5H${x + width + 1}L${x + width * 1.1} -4V-14H${x - 1}Z`}
              />
            ))}
          </g>
          <g fill="#0c0401" opacity={0.8}>
            {boxes.map(({ x, width }) => (
              <path
                key={x}
                d={`M${x} 0.9H${x + width + 0.5}L${x + width * 1.093} -5.2V-12H${x}Z`}
              />
            ))}
          </g>
          {/* The corner with the wall. */}
          <path
            d={`M${wallLeft - 5} ${-back}H${wallRight + 4}`}
            stroke="#120702"
            strokeWidth={5}
            opacity={0.6}
            filter={url("soft2")}
          />
        </g>

        <path d={end} fill={url("end")} />
        {/* Sawn through: you see the rings of the tree. */}
        <g
          clipPath={url("onEnd")}
          fill="none"
          stroke="#1f0e05"
          strokeWidth={0.9}
          opacity={0.55}
        >
          {[10, 17, 23, 30, 36, 43, 51, 58].map((r) => (
            <ellipse key={r} cx={right + 19} cy={58} rx={r * 1.1} ry={r} />
          ))}
        </g>

        <path d={front} fill={url("front")} />
        <path d={front} filter={url("grainFront")} opacity={0.7} />
        <path d={front} fill={url("lamp")} />

        {/* The edges are planed off: the upper ones catch the light, the lower one doesn't. */}
        <path
          d={`M${left} ${LEDGE}H${right}L${right - 1} 15H${left + 1}Z`}
          fill="#eab67b"
          opacity={0.75}
        />
        <path
          d={`M${left + 0.6} ${LEDGE}H${right - 0.4}`}
          stroke="#ffe0b0"
          strokeWidth={0.8}
        />
        <path
          d={`M${left} 45H${right}V46Q${right} ${UNDER} ${right - 2} ${UNDER}H${left + 2}Q${left} ${UNDER} ${left} 46Z`}
          opacity={0.35}
        />
        <path
          d={`M${right} ${LEDGE + 0.4}L${wallRight} ${0.4 - back}`}
          stroke="#d9a066"
          strokeWidth={1.4}
          opacity={0.8}
        />
        <path
          d={`M${right - 0.4} 14V47`}
          stroke="#d9a066"
          strokeWidth={1.2}
          opacity={0.55}
        />
      </g>
    </svg>
  );
}
