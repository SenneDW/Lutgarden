import {
  type Card,
  type CardId,
  type GameView,
  QUEEN,
  type Suit,
} from "@lutgarden/engine";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Vector3 } from "three";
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
  stackPose,
  type TableShape,
  tableShape,
} from "../game/layout";
import { useMotion } from "../game/motion";
import { selectableCards } from "../game/selection";
import { ME, useGame } from "../game/store";
import { Card3D } from "./Card3D";
import { roundedFace, roundedSlab } from "./cardGeometry";
import { MAT_RADIUS, matTexture, woodTexture } from "./cardTextures";
import { useReducedMotion } from "./useReducedMotion";

const BACKGROUND = "#21140b";
const MAT_THICKNESS = 0.03;
/** How fast the camera glides between the home screen and the table (per second). */
const CAMERA_RATE = 2.6;

function cameraSpot(aspect: number, home: boolean) {
  const narrow = aspect < NARROW_ASPECT;
  if (home && narrow) {
    // The menu fills the top of a phone; look past the deck so it sits low on the screen.
    const d = Math.max(1, 0.72 / aspect);
    const look = new Vector3(0.1, 0, -2.4);
    return {
      look,
      position: look.clone().add(new Vector3(0, 6.6 * d, 6.4 * d)),
    };
  }
  if (home) {
    // Look left of the deck, so the deck and the queens sit to the right of the menu.
    const d = Math.max(1, 1.5 / aspect);
    const look = new Vector3(-1.2, 0, 0.35);
    return {
      look,
      position: look.clone().add(new Vector3(0.7, 5.6 * d, 5.4 * d)),
    };
  }
  // Keep the whole table in view, from wide screens down to a phone held upright.
  const d = narrow ? Math.max(1, 0.7 / aspect) : Math.max(1, 1.45 / aspect);
  return {
    // On a tall screen, aim a little further back so the table sits lower and fills it.
    look: new Vector3(0, 0, narrow ? -0.6 : 0.45),
    position: new Vector3(0, 7.6 * d, 5.6 * d),
  };
}

/** Glides the camera between the home screen and the table; on the home screen it drifts. */
function CameraRig({ home }: { home: boolean }) {
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / s.size.height);
  const invalidate = useThree((s) => s.invalidate);
  const reducedMotion = useReducedMotion();
  const spot = useMemo(() => cameraSpot(aspect, home), [aspect, home]);
  const current = useRef<{ position: Vector3; look: Vector3 } | null>(null);

  useLayoutEffect(() => {
    if (!current.current || reducedMotion) {
      current.current = {
        position: spot.position.clone(),
        look: spot.look.clone(),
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
    const settled =
      c.position.distanceToSquared(spot.position) < 1e-6 &&
      c.look.distanceToSquared(spot.look) < 1e-6;
    if (settled) {
      c.position.copy(spot.position);
      c.look.copy(spot.look);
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

/** A wooden café table with a green card mat on it. */
function Table({ shape }: { shape: TableShape }) {
  const wood = useMemo(() => woodTexture(), []);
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
      <mesh rotation-x={-Math.PI / 2} position-y={-MAT_THICKNESS} receiveShadow>
        <planeGeometry args={[34, 24]} />
        <meshStandardMaterial map={wood} roughness={0.85} />
      </mesh>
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
    () => (onDeck ? deckLayout(stage.view, shape) : layout(stage.view, narrow)),
    [onDeck, stage.view, shape, narrow],
  );
  const playing = stage.mode === "play";
  const selectable = useMemo(
    () => (playing ? selectableCards(view, selected) : new Set<CardId>()),
    [playing, view, selected],
  );
  const choosing =
    playing && (view.options.kind === "play" || view.options.kind === "jump");
  const myHand = new Set(view.players[ME]?.hand.map((c) => c.id));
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
            onSelect={onSelect}
            picked={picked}
            raised={!picked && selectable.has(id)}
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

function Scene({ home }: { home: boolean }) {
  const narrow = useThree((s) => s.size.width / s.size.height < NARROW_ASPECT);
  const shape = tableShape(narrow);
  return (
    <>
      <CameraRig home={home} />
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
      <fog attach="fog" args={[BACKGROUND, 13, 28]} />
      <ambientLight intensity={0.6} color="#ffe8cc" />
      {/* The lamp above the table: warm light in the middle, dimmer towards the edges. */}
      <spotLight
        position={[0.8, 10, 3.5]}
        angle={0.8}
        penumbra={0.65}
        intensity={2.6}
        decay={0}
        color="#ffe4c2"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-3, 6, 6]} intensity={0.3} color="#ffd9a8" />
      <Scene home={home} />
    </Canvas>
  );
}
