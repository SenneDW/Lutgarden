import {
  type Card,
  type CardId,
  type GameView,
  QUEEN,
  type Suit,
} from "@lutgarden/engine";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  PerspectiveCamera,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from "three";
import { playEffect, SHUFFLE_MS } from "../audio/effects";
import {
  type Choreography,
  deal,
  deckLayout,
  duration,
  gather,
  STILL,
  turn,
} from "../game/choreography";
import {
  homeFan,
  layout,
  NARROW_ASPECT,
  seatsOf,
  stackPose,
  type TableShape,
  tableShape,
} from "../game/layout";
import { useMotion } from "../game/motion";
import { selectableCards } from "../game/selection";
import { useSettings } from "../game/settings";
import { useGame, useHard } from "../game/store";
import { Card3D } from "./Card3D";
import { roundedFace, roundedSlab } from "./cardGeometry";
import { floorTexture, MAT_RADIUS, matTexture } from "./cardTextures";
import pubTableUrl from "./pub-table.jpg";
import { type ScreenSpot, useSeatSpots } from "./seatSpots";
import { useReducedMotion } from "./useReducedMotion";

const BACKGROUND = "#170c05";
const MAT_THICKNESS = 0.03;
/** The tabletop: how far it reaches past the mat at the sides and the back, and past your hand. */
const TABLE_SIDE = 1.7;
const TABLE_BACK = 1.2;
const TABLE_NEAR = 6;
const TABLE_THICKNESS = 0.1;
/** The rounded-off edge of the tabletop. */
const TABLE_BEVEL = 0.05;
const TABLE_RADIUS = 0.6;
/** How far below the tabletop the café floor is. */
const FLOOR_DROP = 1.6;
const FLOOR_WIDTH = 60;
const FLOOR_DEPTH = 44;
/** How much tabletop one copy of the oak photo covers, in table units. */
const OAK_TILE = 4;
/** How fast the camera glides between the home screen and the table (per second). */
const CAMERA_RATE = 2.6;

/**
 * Room kept free at the bottom of the screen for the turn message and its buttons (px): one row
 * on a wide screen; on a phone the sort switch, the message and the buttons under each other.
 */
const FOOTER_BAND = { wide: 64, narrow: 172 };
/** Room kept free at the top of a phone (px): the table may reach up beside the beer mat. */
const HEADER_BAND = { wide: 0, narrow: 30 };

interface CameraSpot {
  position: Vector3;
  look: Vector3;
  /** How far the picture is pushed up (px), to clear the band at the bottom. */
  shift: number;
}

function cameraSpot(width: number, height: number, home: boolean): CameraSpot {
  const aspect = width / height;
  const narrow = aspect < NARROW_ASPECT;
  if (home && narrow) {
    // The menu fills the top of a phone; look past the deck so it sits low on the screen.
    const d = Math.max(1, 0.72 / aspect);
    const look = new Vector3(0.1, 0, -2.4);
    return {
      look,
      position: look.clone().add(new Vector3(0, 6.6 * d, 6.4 * d)),
      shift: 0,
    };
  }
  if (home) {
    // Look left of the deck, so the deck and the queens sit to the right of the menu.
    const d = Math.max(1, 1.5 / aspect);
    const look = new Vector3(-1.2, 0, 0.35);
    return {
      look,
      position: look.clone().add(new Vector3(0.7, 5.6 * d, 5.4 * d)),
      shift: 0,
    };
  }
  // Keep the whole table in view, from wide screens down to a phone held upright, in the space
  // between the bands: frame it as if the screen were only that high, then move the picture
  // into the gap.
  const bottom = narrow ? FOOTER_BAND.narrow : FOOTER_BAND.wide;
  const top = narrow ? HEADER_BAND.narrow : HEADER_BAND.wide;
  const free = Math.max(height / 2, height - bottom - top);
  const fit = width / free;
  const d =
    (narrow ? Math.max(1, 0.78 / fit) : Math.max(1, 1.45 / fit)) *
    (height / free);
  return {
    // On a phone your hand lies below the mat, so aim between the two.
    look: new Vector3(0, 0, narrow ? -0.2 : 0.45),
    position: new Vector3(0, 7.6 * d, 5.6 * d),
    shift: (bottom - top) / 2,
  };
}

/** Glides the camera between the home screen and the table; on the home screen it drifts. */
function CameraRig({ home }: { home: boolean }) {
  const camera = useThree((s) => s.camera);
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const invalidate = useThree((s) => s.invalidate);
  const reducedMotion = useReducedMotion();
  const spot = useMemo(
    () => cameraSpot(width, height, home),
    [width, height, home],
  );
  const current = useRef<CameraSpot | null>(null);

  useLayoutEffect(() => {
    if (!current.current || reducedMotion) {
      current.current = {
        position: spot.position.clone(),
        look: spot.look.clone(),
        shift: spot.shift,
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
    c.shift += (spot.shift - c.shift) * k;
    const settled =
      c.position.distanceToSquared(spot.position) < 1e-6 &&
      c.look.distanceToSquared(spot.look) < 1e-6 &&
      Math.abs(c.shift - spot.shift) < 0.05;
    if (settled) {
      c.position.copy(spot.position);
      c.look.copy(spot.look);
      c.shift = spot.shift;
    }
    // A lens shift: the picture moves up without the camera tilting.
    if (camera instanceof PerspectiveCamera) {
      camera.setViewOffset(width, height, 0, c.shift, width, height);
    }

    camera.position.copy(c.position);
    const drift = home && !reducedMotion;
    if (drift) {
      const t = state.clock.elapsedTime;
      camera.position.x += Math.sin(t * 0.33) * 0.35;
      camera.position.y += Math.sin(t * 0.21) * 0.12;
    }
    camera.lookAt(c.look);
    if (!settled || drift) state.invalidate();
  });

  return null;
}

/**
 * One wide tabletop of dark, varnished oak, like the tables in a Belgian brown café, with a
 * rounded edge, big enough for the mat and every hand, so the table reads as a table: past its
 * edge the café drops away to an amber wooden floor. The top is a photo of a real worn tabletop
 * (Poly Haven, CC0), toned down to a neutral dark brown so the red card backs stand out,
 * and turned so the grain runs across the table.
 */
function Tabletop({ shape }: { shape: TableShape }) {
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
    // Square tiles of OAK_TILE; the quarter turn lays the photo's upright grain along the width.
    texture.repeat.set(width / OAK_TILE, depth / OAK_TILE);
    texture.rotation = Math.PI / 2;
    return texture;
  }, [width, depth, gl, invalidate]);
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
      oak.dispose();
      floor.dispose();
    },
    [face, slab, oak, floor],
  );

  // The slab's flat top sits just under the mat; the bevel rounds it off above and below.
  const topY = -MAT_THICKNESS;
  return (
    <>
      <group position={[0, topY, centreZ]} rotation-x={-Math.PI / 2}>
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
function Table({ shape }: { shape: TableShape }) {
  const top = useMemo(
    () => roundedFace(shape.matWidth, shape.matDepth, MAT_RADIUS),
    [shape],
  );
  const slab = useMemo(
    () =>
      roundedSlab(shape.matWidth, shape.matDepth, MAT_RADIUS, MAT_THICKNESS),
    [shape],
  );
  useEffect(
    () => () => {
      top.dispose();
      slab.dispose();
    },
    [top, slab],
  );

  return (
    <>
      <Tabletop shape={shape} />
      <group
        position={[0, -MAT_THICKNESS, shape.matZ]}
        rotation-x={-Math.PI / 2}
      >
        <mesh geometry={slab} castShadow receiveShadow>
          <meshStandardMaterial color="#2f4229" roughness={1} />
        </mesh>
        <mesh geometry={top} position-z={MAT_THICKNESS + 0.0005} receiveShadow>
          <meshStandardMaterial map={matTexture(shape)} roughness={1} />
        </mesh>
      </group>
    </>
  );
}

const QUEENS: Card[] = (
  ["hearts", "clubs", "diamonds", "spades"] as Suit[]
).map((suit) => ({ suit, rank: QUEEN }));
const QUEEN_STEP_MS = 120;
const QUEENS_HOME_MS = 520;

/**
 * The four queens, the cards that do something special in this game, fanned out next to the
 * deck on the home screen. When you start, they go onto the deck first.
 */
function HomeQueens({
  shape,
  gathering,
  deckSize,
  after,
}: {
  shape: TableShape;
  gathering: boolean;
  deckSize: number;
  /** Milliseconds before they come out of the deck, so the deck is complete first. */
  after: number;
}) {
  const fan = homeFan(shape, QUEENS);
  return QUEENS.map((face, i) => {
    const onDeck = stackPose(shape, deckSize + i, face);
    return (
      <Card3D
        key={`queen-${face.suit}`}
        pose={gathering ? onDeck : (fan[i] ?? onDeck)}
        initial={onDeck}
        delay={
          gathering ? (QUEENS.length - 1 - i) * 70 : after + i * QUEEN_STEP_MS
        }
      />
    );
  });
}

/** What the table shows: the menu's deck, cards being gathered or dealt, or a game. */
interface Stage {
  mode: "home" | "gather" | "deal" | "play";
  /** The game the cards belong to. While gathering, that's still the previous deal. */
  view: GameView;
  dealId: number;
  moves: Choreography;
  queens: boolean;
}

function Cards({ home, shape }: { home: boolean; shape: TableShape }) {
  const view = useGame((s) => s.view);
  const dealId = useGame((s) => s.dealId);
  const selected = useGame((s) => s.selected);
  const toggleCard = useGame((s) => s.toggleCard);
  const playSelection = useGame((s) => s.playSelection);
  const hard = useHard();
  const handSort = useSettings((s) => s.handSort);
  const narrow = useThree((s) => s.size.width / s.size.height < NARROW_ASPECT);
  const reducedMotion = useReducedMotion();
  const shapeRef = useRef(shape);
  shapeRef.current = shape;

  const [stage, setStage] = useState<Stage>(() => ({
    mode: home ? "home" : "play",
    view,
    dealId,
    moves: STILL,
    queens: home,
  }));

  // Follow the game: work out how the cards get from what's shown to what's true now.
  let next: Stage | null = null;
  if (home) {
    if (stage.mode !== "home") {
      next = { mode: "home", view, dealId, moves: gather(view), queens: true };
    } else if (stage.view !== view) {
      next = { ...stage, view, moves: STILL };
    }
  } else if (stage.mode === "home") {
    // Leaving the menu: the queens go onto the deck, then the deal starts.
    next = { ...stage, mode: "gather", moves: STILL };
  } else if (stage.mode !== "gather" && dealId !== stage.dealId) {
    next = {
      mode: "gather",
      view: stage.view,
      dealId: stage.dealId,
      moves: gather(stage.view),
      queens: false,
    };
  } else if (stage.mode !== "gather" && stage.view !== view) {
    next = {
      mode: "play",
      view,
      dealId,
      moves: turn(stage.view, view, shape),
      queens: false,
    };
  }
  if (next) setStage(next);

  // Once everything is on the deck, deal the current game.
  useEffect(() => {
    if (stage.mode !== "gather") return;
    const wait = stage.queens
      ? QUEENS_HOME_MS + (QUEENS.length - 1) * 70
      : duration(stage.moves);
    // The deck is shuffled as the cards come together, ending as the dealing starts.
    if (!reducedMotion) playEffect("shuffle", Math.max(0, wait - SHUFFLE_MS));
    const timer = setTimeout(
      () => {
        const game = useGame.getState();
        setStage({
          mode: "deal",
          view: game.view,
          dealId: game.dealId,
          moves: deal(game.view, shapeRef.current),
          queens: false,
        });
      },
      reducedMotion ? 0 : wait,
    );
    return () => clearTimeout(timer);
  }, [stage, reducedMotion]);

  // After the deal, the cards are yours to play.
  useEffect(() => {
    if (stage.mode !== "deal") return;
    const timer = setTimeout(
      () =>
        setStage((s) =>
          s === stage ? { ...s, mode: "play", moves: STILL } : s,
        ),
      reducedMotion ? 0 : duration(stage.moves),
    );
    return () => clearTimeout(timer);
  }, [stage, reducedMotion]);

  // A reshuffled draw pile is riffled with the sound of a real shuffle.
  useEffect(() => {
    const at = stage.moves.shuffleAt;
    if (stage.mode === "play" && at !== undefined && !reducedMotion) {
      playEffect("shuffle", Math.max(0, at - 150));
    }
  }, [stage, reducedMotion]);

  useLayoutEffect(() => {
    const busy =
      stage.moves === STILL || reducedMotion ? 0 : duration(stage.moves);
    useMotion.setState({
      dealing: stage.mode === "gather" || stage.mode === "deal",
      settledAt: Date.now() + busy,
    });
  }, [stage, reducedMotion]);

  const onDeck = stage.mode === "home" || stage.mode === "gather";
  const poses = useMemo(
    () =>
      onDeck
        ? deckLayout(stage.view, shape)
        : layout(stage.view, narrow, handSort),
    [onDeck, stage.view, shape, narrow, handSort],
  );
  const playing = stage.mode === "play";
  const selectable = useMemo(
    () => (playing ? selectableCards(view, selected, hard) : new Set<CardId>()),
    [playing, view, selected, hard],
  );
  // Standard mode lifts the cards that fit and greys out the rest; hard mode shows neither.
  const choosing =
    !hard &&
    playing &&
    (view.options.kind === "play" || view.options.kind === "jump");
  const myHand = new Set(view.players[view.me]?.hand.map((c) => c.id));
  const topOfDiscardPile = view.discardPile.at(-1)?.id;

  return (
    <>
      {[...poses].map(([id, pose]) => {
        const picked = playing && selected.includes(id);
        let onSelect: (() => void) | undefined;
        if (picked || selectable.has(id)) {
          onSelect = () => toggleCard(id);
        } else if (playing && selected.length > 0 && id === topOfDiscardPile) {
          // Clicking the discard pile puts the chosen cards on it.
          onSelect = () => playSelection();
        }
        return (
          <Card3D
            key={id}
            pose={pose}
            initial={stage.moves.initial.get(id)}
            delay={stage.moves.delays.get(id) ?? 0}
            path={stage.moves.paths.get(id)}
            onSelect={onSelect}
            picked={picked}
            raised={!hard && !picked && selectable.has(id)}
            dimmed={
              choosing && myHand.has(id) && !picked && !selectable.has(id)
            }
          />
        );
      })}
      {stage.queens && (
        <HomeQueens
          shape={shape}
          gathering={stage.mode === "gather"}
          deckSize={poses.size}
          after={stage.moves === STILL ? 350 : duration(stage.moves)}
        />
      )}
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

/** Works out where each grandmother's name tag goes on the screen, as the camera moves. */
function SeatTracker({ shape }: { shape: TableShape }) {
  const view = useGame((s) => s.view);
  const seats = seatsOf(view, shape);
  const point = useMemo(() => new Vector3(), []);

  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld();
    const spots: Record<number, ScreenSpot> = {};
    for (const [player, seat] of seats) {
      point.set(seat.tag[0], 0, seat.tag[1]).project(camera);
      spots[player] = {
        x: Math.round(((point.x + 1) / 2) * size.width),
        y: Math.round(((1 - point.y) / 2) * size.height),
      };
    }
    if (!sameSpots(useSeatSpots.getState().spots, spots)) {
      useSeatSpots.setState({ spots });
    }
  });
  useEffect(() => () => useSeatSpots.setState({ spots: {} }), []);
  return null;
}

function Scene({ home }: { home: boolean }) {
  const narrow = useThree((s) => s.size.width / s.size.height < NARROW_ASPECT);
  const shape = tableShape(narrow);
  return (
    <>
      <CameraRig home={home} />
      {!home && <SeatTracker shape={shape} />}
      <Table shape={shape} />
      <Cards home={home} shape={shape} />
    </>
  );
}

export function GameCanvas({ home }: { home: boolean }) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      frameloop="demand"
      camera={{ fov: 38, near: 0.1, far: 100 }}
      className="absolute! inset-0"
    >
      <color attach="background" args={[BACKGROUND]} />
      <fog attach="fog" args={[BACKGROUND, 16, 34]} />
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
