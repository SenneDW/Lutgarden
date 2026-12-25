import { PerspectiveCamera, Vector3 } from "three";
import {
  NARROW_ASPECT,
  sizeFor,
  type TableShape,
  type TableSize,
  type Vec3,
} from "../game/layout";

/** Where the camera is and what it looks at, for every game and screen. Pure, so it can be tested. */
export interface CameraSpot {
  position: Vector3;
  look: Vector3;
  /** How far the picture is pushed left and up (px), to clear what lies over the edges. */
  shiftX: number;
  shiftY: number;
}

export const FIELD_OF_VIEW = 38;

/**
 * Room kept free at the bottom of the screen for the turn message and its buttons (px): one row
 * on a wide screen; on a phone the sort switch, the message and the buttons under each other.
 */
const FOOTER_BAND = { wide: 64, narrow: 172 };
/** Room kept free at the top of a phone (px): the table may reach up beside the beer mat. */
const HEADER_BAND = { wide: 0, narrow: 30 };

/** On the home screen the deck and its fan lie next to the menu, or below it on a phone. */
export function homeSpot(width: number, height: number): CameraSpot {
  const aspect = width / height;
  if (aspect < NARROW_ASPECT) {
    // The menu fills the top of a phone; look past the deck so it sits low on the screen.
    const d = Math.max(1, 0.72 / aspect);
    const look = new Vector3(0.1, 0, -2.4);
    return {
      look,
      position: look.clone().add(new Vector3(0, 6.6 * d, 6.4 * d)),
      shiftX: 0,
      shiftY: 0,
    };
  }
  // Look left of the deck, so the deck and the queens sit to the right of the menu.
  const d = Math.max(1, 1.5 / aspect);
  const look = new Vector3(-1.2, 0, 0.35);
  return {
    look,
    position: look.clone().add(new Vector3(0.7, 5.6 * d, 5.4 * d)),
    // On a smaller screen the menu takes more of it: a little further to the right.
    shiftX: -Math.min(70, Math.max(0, (1440 - width) * 0.24)),
    shiftY: 0,
  };
}

/**
 * At the hub: the deck and the cards beside it, seen close enough to fill the room that is kept
 * for them on the bar, up to the edge of the mat. Every game's cards fit in it, so looking at
 * another one moves nothing.
 */
export function hubSpot(
  shape: TableShape,
  free: Free,
  width: number,
  height: number,
): CameraSpot {
  const { drawX, matWidth, pileZ } = shape;
  const points: Vec3[] = [-0.75, 1.1].flatMap((z): Vec3[] => [
    [drawX - 0.6, 0, pileZ + z],
    [matWidth / 2 + 0.1, 0, pileZ + z],
  ]);
  return framedSpot(points, free, width, height);
}

/** How wide the screen has to be for each table, next to the height that is free. */
const LEAST_FIT: Record<TableSize, number> = {
  narrow: 0.78,
  medium: 1.45,
  wide: 1.6,
};

/** The table of the games with playing cards. */
export function tableSpot(width: number, height: number): CameraSpot {
  const size = sizeFor(width, height);
  const narrow = size === "narrow";
  // Keep the whole table in view, from wide screens down to a phone held upright, in the space
  // between the bands: frame it as if the screen were only that high, then move the picture
  // into the gap.
  const bottom = narrow ? FOOTER_BAND.narrow : FOOTER_BAND.wide;
  const top = narrow ? HEADER_BAND.narrow : HEADER_BAND.wide;
  const free = Math.max(height / 2, height - bottom - top);
  const fit = width / free;
  const d = Math.max(1, LEAST_FIT[size] / fit) * (height / free);
  return {
    // On a phone your hand lies below the mat, so aim between the two.
    look: new Vector3(0, 0, narrow ? -0.2 : 0.45),
    position: new Vector3(0, 7.6 * d, 5.6 * d),
    shiftX: 0,
    shiftY: (bottom - top) / 2,
  };
}

/** The part of the screen the table may fill, from the left and the top of the picture (px). */
export interface Free {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * From this width on, the overview of who has what stays open on the right (Tailwind's lg).
 * Ask the browser: the canvas is narrower than the window that Tailwind measures, because the
 * page keeps room for a scrollbar.
 */
export const OVERVIEW_OPEN = "(min-width: 64rem)";
/** What that overview takes from the right side: 260 px and the 24 px next to it. */
const OVERVIEW_SIDE = 284;
/** What the notes take from the left side: 250 px and the 24 px next to them. */
const NOTES_SIDE = 274;

/**
 * What Koehandel's HUD leaves free: its buttons at the bottom, and next to the table the notes
 * on the left and, when it stays open, the overview on the right.
 */
export function koehandelFree(
  width: number,
  height: number,
  overview: boolean,
): Free {
  if (width / height < NARROW_ASPECT) {
    return {
      left: 5,
      right: width - 5,
      top: 66,
      bottom: Math.max(height * 0.6, height - 232),
    };
  }
  const bottom = Math.max(height * 0.6, height - 144);
  if (!overview) {
    // Too small for the overview: that opens with a button in the row at the top.
    return {
      left: Math.min(NOTES_SIDE, width * 0.26),
      right: width - 12,
      top: 72,
      bottom,
    };
  }
  return {
    left: NOTES_SIDE,
    right: width - OVERVIEW_SIDE,
    top: 14,
    bottom,
  };
}

/** What Wippen's HUD leaves free on a phone: below the beer mat, above the turn message. */
export function potFree(width: number, height: number): Free {
  return {
    left: 3,
    right: width - 3,
    top: 92,
    bottom: Math.max(height * 0.6, height - 150),
  };
}

/** Says where points on the table are in the picture (px), seen from this spot. */
export function onScreen(
  spot: CameraSpot,
  width: number,
  height: number,
): (point: Vec3) => { x: number; y: number } {
  const camera = new PerspectiveCamera(FIELD_OF_VIEW, width / height, 0.1, 100);
  camera.position.copy(spot.position);
  camera.lookAt(spot.look);
  camera.updateMatrixWorld();
  const p = new Vector3();
  return (point) => {
    p.set(...point).project(camera);
    return {
      x: ((p.x + 1) / 2) * width - spot.shiftX,
      y: ((1 - p.y) / 2) * height - spot.shiftY,
    };
  };
}

function boundsOf(
  points: readonly Vec3[],
  spot: CameraSpot,
  width: number,
  height: number,
): Free {
  const seen = points.map(onScreen(spot, width, height));
  const xs = seen.map((p) => p.x);
  const ys = seen.map((p) => p.y);
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
}

/**
 * As close as possible while all of these points stay in the free part of the screen, and then
 * the picture moved to the middle of it.
 */
export function framedSpot(
  points: readonly Vec3[],
  free: Free,
  width: number,
  height: number,
): CameraSpot {
  const look = new Vector3(0, 0, 0);
  const direction = new Vector3(0, 7.8, 5.1).normalize();
  const at = (distance: number): CameraSpot => ({
    look,
    position: look.clone().addScaledVector(direction, distance),
    shiftX: 0,
    shiftY: 0,
  });
  let near = 5;
  let far = 60;
  for (let i = 0; i < 24; i++) {
    const distance = (near + far) / 2;
    const b = boundsOf(points, at(distance), width, height);
    const fits =
      b.right - b.left <= free.right - free.left &&
      b.bottom - b.top <= free.bottom - free.top;
    if (fits) far = distance;
    else near = distance;
  }
  const spot = at(far);
  const b = boundsOf(points, spot, width, height);
  return {
    ...spot,
    shiftX: (b.left + b.right) / 2 - (free.left + free.right) / 2,
    shiftY: (b.top + b.bottom) / 2 - (free.top + free.bottom) / 2,
  };
}
