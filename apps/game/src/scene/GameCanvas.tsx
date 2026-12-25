import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  Fog,
  type Group,
  PerspectiveCamera,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from "three";
import { useHub } from "../game/hub";
import {
  chairsOf,
  framePoints,
  koehandelShape,
  matSpots,
} from "../game/koehandel/layout";
import { useKoehandel } from "../game/koehandel/store";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  homeShape,
  NARROW_ASPECT,
  seatsOf,
  shapeFor,
  sizeFor,
  type TablePicture,
  type TableShape,
} from "../game/layout";
import { gridFor, potFrame, potPlace } from "../game/wippen/shape";
import { useBarSpot } from "./barSpot";
import {
  type CameraSpot,
  FIELD_OF_VIEW,
  framedSpot,
  homeSpot,
  hubSpot,
  koehandelFree,
  OVERVIEW_OPEN,
  potFree,
  tableSpot,
} from "./camera";
import { roundedFace, roundedSlab } from "./cardGeometry";
import {
  floorTexture,
  MAT_RADIUS,
  type MatSpot,
  matTexture,
} from "./cardTextures";
import { DeckGroup, type DeckPlace } from "./DeckGroup";
import { KoehandelCards } from "./koehandel/KoehandelCards";
import { PlayingCards } from "./PlayingCards";
import pubTableUrl from "./pub-table.jpg";
import { type ScreenSpot, useBuildSpots, useSeatSpots } from "./seatSpots";
import { useMedia } from "./useMedia";
import { useReducedMotion } from "./useReducedMotion";
import { useTableSource } from "./useTableSource";

const BACKGROUND = "#170c05";
const FOG_NEAR = 16;
const FOG_FAR = 34;
const MAT_THICKNESS = 0.03;
/** The tabletop: how far it reaches past the mat at the sides and the back, and past your hand. */
const TABLE_SIDE = 1.7;
const TABLE_BACK = 1.2;
const TABLE_NEAR = 6;
const TABLE_THICKNESS = 0.1;
/** The rounded-off edge of the tabletop. */
const TABLE_BEVEL = 0.05;
const TABLE_RADIUS = 0.6;
/** How many times longer the tabletop is as the bar of the hub. */
const BAR_STRETCH = 18;
/** How far below the tabletop the café floor is. */
const FLOOR_DROP = 1.6;
const FLOOR_WIDTH = 60;
const FLOOR_DEPTH = 44;
/** How much tabletop one copy of the oak photo covers, in table units. */
const OAK_TILE = 4;
/** How fast the camera glides between the home screen and the table (per second). */
const CAMERA_RATE = 2.6;
/** From where the camera sees things, as a share of how far it is from what it looks at. */
const NEAR_SHARE = 0.15;

/** Glides the camera between the home screen and the table; on the home screen it drifts. */
function CameraRig({ home, spot }: { home: boolean; spot: CameraSpot }) {
  const camera = useThree((s) => s.camera);
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const invalidate = useThree((s) => s.invalidate);
  const reducedMotion = useReducedMotion();
  const current = useRef<CameraSpot | null>(null);

  useLayoutEffect(() => {
    if (!current.current || reducedMotion) {
      current.current = {
        position: spot.position.clone(),
        look: spot.look.clone(),
        shiftX: spot.shiftX,
        shiftY: spot.shiftY,
      };
    }
    invalidate();
  }, [spot, reducedMotion, invalidate]);

  useFrame((state, delta) => {
    const c = current.current;
    if (!c) return;
    const k = 1 - Math.exp(-Math.min(delta, 0.05) * CAMERA_RATE);
    c.position.lerp(spot.position, k);
    c.look.lerp(spot.look, k);
    c.shiftX += (spot.shiftX - c.shiftX) * k;
    c.shiftY += (spot.shiftY - c.shiftY) * k;
    const settled =
      c.position.distanceToSquared(spot.position) < 1e-6 &&
      c.look.distanceToSquared(spot.look) < 1e-6 &&
      Math.abs(c.shiftX - spot.shiftX) < 0.05 &&
      Math.abs(c.shiftY - spot.shiftY) < 0.05;
    if (settled) {
      c.position.copy(spot.position);
      c.look.copy(spot.look);
      c.shiftX = spot.shiftX;
      c.shiftY = spot.shiftY;
    }
    // A lens shift: the picture moves without the camera turning.
    if (camera instanceof PerspectiveCamera) {
      // Nothing comes close to the camera, so what it sees starts further away as it goes back.
      // Otherwise the mat and the tabletop, a hair above their slabs, flicker from afar.
      camera.near = c.position.distanceTo(c.look) * NEAR_SHARE;
      camera.setViewOffset(width, height, c.shiftX, c.shiftY, width, height);
    }

    camera.position.copy(c.position);
    const drift = home && !reducedMotion;
    if (drift) {
      const t = state.clock.elapsedTime;
      camera.position.x += Math.sin(t * 0.33) * 0.35;
      camera.position.y += Math.sin(t * 0.21) * 0.12;
    }
    camera.lookAt(c.look);
    // From further away, as at the hub, the café's haze starts further away too.
    const { fog } = state.scene;
    if (fog instanceof Fog) {
      const back = Math.max(0, c.position.distanceTo(c.look) + 2 - FOG_NEAR);
      fog.near = FOG_NEAR + back;
      fog.far = FOG_FAR + back;
    }
    if (!settled || drift) state.invalidate();
  });

  return null;
}

/** The mat and what the tabletop has to have room for. */
type Mat = Pick<TableShape, "matWidth" | "matDepth" | "matZ" | "myHandZ">;

/**
 * One wide tabletop of dark, varnished oak, like the tables in a Belgian brown café, with a
 * rounded edge, big enough for the mat and every hand, so the table reads as a table: past its
 * edge the café drops away to an amber wooden floor. The top is a photo of a real worn tabletop
 * (Poly Haven, CC0), toned down to a neutral dark brown so the red card backs stand out,
 * and turned so the grain runs across the table. At the hub it is `long`: a bar that goes on
 * past both sides of the screen, and that draws in to a table as the camera moves to it.
 */
function Tabletop({ shape, long }: { shape: Mat; long: boolean }) {
  const width = shape.matWidth + 2 * TABLE_SIDE;
  const back = shape.matZ - shape.matDepth / 2 - TABLE_BACK;
  const near = shape.myHandZ + TABLE_NEAR;
  const depth = near - back;
  const centreZ = (back + near) / 2;

  const face = useMemo(
    () => roundedFace(width, depth, TABLE_RADIUS),
    [width, depth],
  );
  const slab = useMemo(
    () => roundedSlab(width, depth, TABLE_RADIUS, TABLE_THICKNESS, TABLE_BEVEL),
    [width, depth],
  );
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const oak = useMemo(() => {
    const texture = new TextureLoader().load(pubTableUrl, () => invalidate());
    texture.colorSpace = SRGBColorSpace;
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    texture.rotation = Math.PI / 2;
    return texture;
  }, [gl, invalidate]);
  const top = useRef<Group>(null);
  const reducedMotion = useReducedMotion();
  const stretch = useRef(long ? BAR_STRETCH : 1);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another length starts the change.
  useLayoutEffect(() => invalidate(), [long, invalidate]);
  useFrame((state, delta) => {
    const to = long ? BAR_STRETCH : 1;
    const k = 1 - Math.exp(-Math.min(delta, 0.05) * CAMERA_RATE * 2);
    stretch.current += (to - stretch.current) * k;
    if (reducedMotion || Math.abs(to - stretch.current) < 1e-3) {
      stretch.current = to;
    } else {
      state.invalidate();
    }
    top.current?.scale.setX(stretch.current);
    // Square tiles of OAK_TILE; the quarter turn lays the photo's upright grain along the width.
    // The photo stays when the table gets another size, so it doesn't have to load again.
    oak.repeat.set((width * stretch.current) / OAK_TILE, depth / OAK_TILE);
  });
  const floor = useMemo(() => {
    const boards = floorTexture();
    // One texture holds 12 boards of about 0.4 table units wide, running towards you.
    boards.repeat.set(FLOOR_WIDTH / 4.8, FLOOR_DEPTH / 4.8);
    return boards;
  }, []);
  useEffect(
    () => () => {
      face.dispose();
      slab.dispose();
    },
    [face, slab],
  );
  useEffect(
    () => () => {
      oak.dispose();
      floor.dispose();
    },
    [oak, floor],
  );

  // The slab's flat top sits just under the mat; the bevel rounds it off above and below.
  const topY = -MAT_THICKNESS;
  return (
    <>
      <group ref={top} position={[0, topY, centreZ]} rotation-x={-Math.PI / 2}>
        <mesh
          geometry={slab}
          position-z={-TABLE_THICKNESS - TABLE_BEVEL}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#1e150d" roughness={0.35} />
        </mesh>
        <mesh geometry={face} position-z={0.0005} receiveShadow>
          <meshStandardMaterial map={oak} roughness={0.36} />
        </mesh>
      </group>
      <mesh
        rotation-x={-Math.PI / 2}
        position-y={topY - FLOOR_DROP}
        receiveShadow
      >
        <planeGeometry args={[FLOOR_WIDTH, FLOOR_DEPTH]} />
        <meshStandardMaterial map={floor} color="#76705f" roughness={0.5} />
      </mesh>
    </>
  );
}

/** A café table with a green card mat on it. */
function Table({
  shape,
  spots,
  long,
}: {
  shape: Mat;
  spots: readonly MatSpot[];
  long: boolean;
}) {
  const { matWidth, matDepth } = shape;
  const top = useMemo(
    () => roundedFace(matWidth, matDepth, MAT_RADIUS),
    [matWidth, matDepth],
  );
  const slab = useMemo(
    () => roundedSlab(matWidth, matDepth, MAT_RADIUS, MAT_THICKNESS),
    [matWidth, matDepth],
  );
  useEffect(
    () => () => {
      top.dispose();
      slab.dispose();
    },
    [top, slab],
  );

  // A mat of another width is drawn anew at once, and then grows or shrinks to its own size
  // while the camera moves.
  const mat = useRef<Group>(null);
  const shown = useRef(matWidth);
  const reducedMotion = useReducedMotion();
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    mat.current?.scale.setX(shown.current / matWidth);
    invalidate();
  }, [matWidth, invalidate]);
  useFrame((state, delta) => {
    if (shown.current === matWidth) return;
    const k = 1 - Math.exp(-Math.min(delta, 0.05) * CAMERA_RATE);
    shown.current += (matWidth - shown.current) * k;
    if (reducedMotion || Math.abs(matWidth - shown.current) < 1e-3) {
      shown.current = matWidth;
    } else {
      state.invalidate();
    }
    mat.current?.scale.setX(shown.current / matWidth);
  });

  return (
    <>
      <Tabletop shape={shape} long={long} />
      <group
        ref={mat}
        position={[0, -MAT_THICKNESS, shape.matZ]}
        rotation-x={-Math.PI / 2}
      >
        <mesh geometry={slab} castShadow receiveShadow>
          <meshStandardMaterial color="#2f4229" roughness={1} />
        </mesh>
        <mesh geometry={top} position-z={MAT_THICKNESS + 0.0005} receiveShadow>
          <meshStandardMaterial map={matTexture(shape, spots)} roughness={1} />
        </mesh>
      </group>
    </>
  );
}

function sameSpots(
  a: Record<number, ScreenSpot>,
  b: Record<number, ScreenSpot>,
): boolean {
  const keys = Object.keys(b);
  if (Object.keys(a).length !== keys.length) return false;
  return keys.every((k) => {
    const p = a[Number(k)];
    const q = b[Number(k)];
    return p && q && p.x === q.x && p.y === q.y;
  });
}

/** Where a player's name goes on the table. */
type SeatTag = [player: number, at: [x: number, z: number]];

/**
 * Works out where text goes on the screen as the camera moves, for the HUD to draw it there: each
 * grandmother's name tag, or the value of each build.
 */
function SpotTracker({
  tags,
  store,
}: {
  tags: readonly SeatTag[];
  store: typeof useSeatSpots;
}) {
  const point = useMemo(() => new Vector3(), []);

  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld();
    const spots: Record<number, ScreenSpot> = {};
    for (const [player, [x, z]] of tags) {
      point.set(x, 0, z).project(camera);
      spots[player] = {
        x: Math.round(((point.x + 1) / 2) * size.width),
        y: Math.round(((1 - point.y) / 2) * size.height),
      };
    }
    if (!sameSpots(store.getState().spots, spots)) store.setState({ spots });
  });
  useEffect(() => () => store.setState({ spots: {} }), [store]);
  return null;
}

/** On the lower part of every build in the pot, clear of your hand: its value is written there. */
function buildTags({ pot }: TablePicture, shape: TableShape): SeatTag[] {
  if (!pot || !shape.pot) return [];
  const grid = gridFor(
    shape.pot,
    pot.map((s) => s.spot),
  );
  return pot.flatMap((stack): SeatTag[] => {
    if (stack.cards.length < 2 || !shape.pot) return [];
    const { x, z } = potPlace(shape.pot, grid, stack.spot);
    return [[stack.spot, [x, z + CARD_HEIGHT * grid.scale * 0.28]]];
  });
}

/** The dashed outlines: the draw and discard piles, or in Wippen the stock and your own pile. */
function pileSpots({ drawX, discardX, pileZ, pot }: TableShape): MatSpot[] {
  if (pot) {
    return [pot.stock, ...pot.piles.slice(0, 1)].map(({ x, z, scale }) => ({
      x,
      z,
      width: CARD_WIDTH * scale * 1.14,
      depth: CARD_HEIGHT * scale * 1.1,
    }));
  }
  return [drawX, discardX].map((x) => ({
    x,
    z: pileZ,
    width: CARD_WIDTH * 1.12,
    depth: CARD_HEIGHT * 1.1,
  }));
}

/** The table as one game sets it: its mat, where the names go, and how the camera sees it. */
interface Setting {
  mat: Mat;
  spots: readonly MatSpot[];
  tags: readonly SeatTag[];
  camera: CameraSpot;
}

function useSetting(
  home: boolean,
  koehandel: boolean,
  played: TableShape,
  tags: SeatTag[],
) {
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const narrow = width / height < NARROW_ASPECT;
  const overview = useMedia(OVERVIEW_OPEN);
  const view = useKoehandel((s) => s.view);
  const others = view.players.length - 1;
  const { quick } = view;
  const onBar = useBarSpot((s) => s.spot);

  const setting = useMemo((): Omit<Setting, "tags"> => {
    if (home || !koehandel) {
      // At home every game lies on the same mat, so looking over the games changes nothing
      // but the cards.
      const shape = home ? homeShape(narrow) : played;
      let camera = tableSpot(width, height);
      if (home) {
        camera = onBar
          ? hubSpot(shape, onBar, width, height)
          : homeSpot(width, height);
      } else if (shape.pot && narrow) {
        camera = framedSpot(
          potFrame(shape),
          potFree(width, height),
          width,
          height,
        );
      }
      return { mat: shape, spots: pileSpots(shape), camera };
    }
    const shape = koehandelShape(narrow, others);
    return {
      mat: shape,
      spots: matSpots(shape, quick),
      camera: framedSpot(
        framePoints(shape),
        koehandelFree(width, height, overview),
        width,
        height,
      ),
    };
  }, [
    home,
    koehandel,
    played,
    narrow,
    others,
    quick,
    width,
    height,
    overview,
    onBar,
  ]);

  const chairs = chairsOf(view, koehandelShape(narrow, others));
  return {
    ...setting,
    tags: koehandel
      ? chairs.map(([player, chair]): SeatTag => [player, chair.tag])
      : tags,
  };
}

function Scene({ home }: { home: boolean }) {
  const size = useThree((s) => sizeFor(s.size.width, s.size.height));
  const narrow = size === "narrow";
  const koehandel = useHub((s) => s.game === "koehandel");
  const source = useTableSource();
  const { view } = source;
  const open = view.pot !== undefined;
  const others = view.players.length - 1;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the shape only depends on these.
  const shape = useMemo(() => shapeFor(view, size), [open, others, size]);
  const atBar = useBarSpot((s) => s.spot !== null) && home;
  const { mat, spots, tags, camera } = useSetting(
    home,
    koehandel,
    shape,
    seatsOf(view, shape).map(([p, seat]) => [p, seat.tag]),
  );
  /** The deck of the game you don't look at waits on the table, or leaves it. */
  const placeOf = (active: boolean): DeckPlace =>
    active ? "front" : home ? "waiting" : "away";
  return (
    <>
      <CameraRig home={home} spot={camera} />
      {/* The lamp over the far end of the bar; dark when there is only the table. */}
      <pointLight
        position={[24, 9, 3]}
        intensity={atBar ? 15 : 0}
        decay={0}
        distance={34}
        color="#ffb873"
      />
      {!home && <SpotTracker tags={tags} store={useSeatSpots} />}
      {!home && open && !koehandel && (
        <SpotTracker tags={buildTags(view, shape)} store={useBuildSpots} />
      )}
      <Table shape={mat} spots={spots} long={atBar} />
      <DeckGroup place={placeOf(!koehandel)} side={-1} narrow={narrow}>
        <PlayingCards
          home={home || koehandel}
          active={!koehandel}
          size={size}
          source={source}
        />
      </DeckGroup>
      <DeckGroup place={placeOf(koehandel)} side={1} narrow={narrow}>
        <KoehandelCards
          home={home || !koehandel}
          active={koehandel}
          narrow={narrow}
        />
      </DeckGroup>
    </>
  );
}

export function GameCanvas({ home }: { home: boolean }) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      frameloop="demand"
      camera={{ fov: FIELD_OF_VIEW, near: 0.1, far: 100 }}
      className="absolute! inset-0"
    >
      <color attach="background" args={[BACKGROUND]} />
      <fog attach="fog" args={[BACKGROUND, FOG_NEAR, FOG_FAR]} />
      <ambientLight intensity={0.5} color="#ffd6a3" />
      {/* The lamp above the table: warm light in the middle, dimmer towards the edges. */}
      <spotLight
        position={[0.8, 10, 3.5]}
        angle={0.95}
        penumbra={0.5}
        intensity={2.9}
        decay={0}
        color="#ffcf94"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-3, 6, 6]} intensity={0.3} color="#ffd9a8" />
      <Scene home={home} />
    </Canvas>
  );
}
