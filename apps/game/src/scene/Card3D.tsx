import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Color, Euler, type Group, Quaternion, Vector2, Vector3 } from "three";
import { playCardMove } from "../audio/effects";
import { FLIGHT_MS, type Waypoint } from "../game/choreography";
import {
  CARD_THICKNESS,
  type CardPose,
  type Face,
  type Vec3,
} from "../game/layout";
import { bodyGeometry, faceGeometry } from "./cardGeometry";
import {
  backTexture,
  faceKey,
  faceTexture,
  linenTexture,
} from "./cardTextures";
import { useReducedMotion } from "./useReducedMotion";

interface Card3DProps {
  pose: CardPose;
  /** Where the card appears when it is new on the table, e.g. on the deck before it's dealt. */
  initial?: CardPose;
  /** Milliseconds the card waits before it moves to a new pose. */
  delay?: number;
  /** Stops on the way to the new pose, e.g. while the deck is shuffled. */
  path?: readonly Waypoint[];
  /** Set when the card can be clicked right now. */
  onSelect?: () => void;
  /** Greyed out: in your hand but not playable this turn. */
  dimmed?: boolean;
  /** Lifted a little: playable this turn. */
  raised?: boolean;
  /** Chosen to be put down: lifted and moved towards the table. */
  picked?: boolean;
  /** Other cards lie right on top of it: only its edge is drawn, which is a lot faster. */
  buried?: boolean;
}

/** One trip from one pose to the next. */
interface Flight {
  fromPos: Vector3;
  fromQuat: Quaternion;
  fromScale: number;
  toPos: Vector3;
  toQuat: Quaternion;
  toScale: number;
  /** performance.now() when the card sets off. */
  start: number;
  duration: number;
  /** How high the card rises halfway. */
  arc: number;
}

/**
 * How far a hand card slides up in its own plane: under the pointer, when it fits (standard
 * mode), and when it is chosen. Sliding in its plane keeps it behind the card on its right,
 * as a card pulled up out of a real hand.
 */
const HOVER_LIFT = 0.2;
const RAISE = 0.09;
const PICK_LIFT = 0.42;
/** Your animals lie right behind your money: a picked card shouldn't cover them. */
const MONEY_PICK_LIFT = 0.3;
const MIN_FLIGHT_MS = 240;
/** A card turning over rises at least this far, so it never cuts through the table. */
const FLIP_ARC = 0.75;
/** How fast the hover and pick lift follow the pointer (per second). */
const LIFT_RATE = 14;

/** Two faces that show the same card (or both nothing). */
function sameFace(a: Face | null, b: Face | null): boolean {
  return a === b || (a !== null && b !== null && faceKey(a) === faceKey(b));
}

/** How deep the linen pattern is pressed into the card, and how far its varnish spreads light. */
const LINEN = new Vector2(0.14, 0.14);
const VARNISH = 0.5;
/**
 * The lamp above the table is a deep yellow that would turn white card stock brown, where your
 * eye in a real café still sees white: this takes most of it back out. Koehandel's cards are
 * drawn in cream and keep the lamp's colour.
 */
const WHITE = new Color().setRGB(1.1, 1.25, 1.6);
const PLAIN = new Color("#ffffff");
const DIM = new Color("#bcb2a0");
const WHITE_DIM = WHITE.clone().multiply(DIM);
const STOCK = new Color("#e6dfd0");
const WHITE_STOCK = WHITE.clone().multiply(STOCK);

/** The bright edge around a chosen card on the table. */
const EDGE: Vec3 = [1.12, 1.085, 1];

const euler = new Euler();
const scratch = new Vector3();
function quaternionOf(rotation: Vec3): Quaternion {
  return new Quaternion().setFromEuler(euler.set(...rotation));
}

function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

export function Card3D({
  pose,
  initial,
  delay = 0,
  path,
  onSelect,
  dimmed,
  raised,
  picked,
  buried = false,
}: Card3DProps) {
  const group = useRef<Group>(null);
  const sides = useRef<Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const reducedMotion = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const interactive = onSelect !== undefined;

  // Where the card is on its way (without the hover lift), the trip it's on, and the lift.
  const base = useRef<{
    pos: Vector3;
    quat: Quaternion;
    scale: number;
  } | null>(null);
  /** The trips still to make, in order: the stops on the way, then the pose itself. */
  const flights = useRef<Flight[]>([]);
  // A card that appears face up as another card (a reshuffled card, still showing the face it
  // had on the discard pile) keeps that face until its first trip has turned it over.
  const [startFace, setStartFace] = useState<Face | null | undefined>(() =>
    initial?.face && !sameFace(initial.face, pose.face)
      ? initial.face
      : undefined,
  );
  const startFaceShown = useRef(startFace !== undefined);
  const lastFace = useRef(pose.face);
  const lift = useRef(new Vector3());
  const liftTarget = useRef(new Vector3());

  // A card that stops being clickable while the pointer is on it must give the cursor back.
  useEffect(() => {
    if (!interactive && hovered) {
      setHovered(false);
      document.body.style.cursor = "";
    }
  }, [interactive, hovered]);

  const hoverLift = interactive && hovered ? HOVER_LIFT : raised ? RAISE : 0;
  const pickLift = pose.kind === "money" ? MONEY_PICK_LIFT : PICK_LIFT;
  const up = picked ? pickLift + hoverLift * 0.3 : hoverLift;
  const { open = false } = pose;
  useLayoutEffect(() => {
    // In the card's own frame: up along its face, or off the table it lies on.
    if (open) liftTarget.current.set(0, up * 0.1, up * 0.55);
    else liftTarget.current.set(0, up, 0);
    invalidate();
  }, [up, open, invalidate]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: what is on top changed.
  useLayoutEffect(() => invalidate(), [buried, invalidate]);

  const [px, py, pz] = pose.position;
  const [rx, ry, rz] = pose.rotation;
  const scale = pose.scale ?? 1;
  // A new pose starts a trip. `initial` and `delay` belong to the render that brings the new
  // pose, so they are read here but don't start a trip on their own.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above.
  useLayoutEffect(() => {
    const g = group.current;
    if (!g) return;
    const toPos = new Vector3(px, py, pz);
    const toQuat = quaternionOf([rx, ry, rz]);

    if (!base.current) {
      const start = initial ?? pose;
      base.current = {
        pos: new Vector3(...start.position),
        quat: quaternionOf(start.rotation),
        scale: start.scale ?? 1,
      };
      g.position.copy(base.current.pos);
      g.quaternion.copy(base.current.quat);
      g.scale.setScalar(base.current.scale);
    } else {
      // Set off from where the card is now, lift included, so nothing jumps.
      base.current.pos.copy(g.position);
      base.current.quat.copy(g.quaternion);
      lift.current.set(0, 0, 0);
      // Money you pay is hidden once it lies with someone else, but it is still your card
      // while it leaves your hand: it keeps its face until it has turned over.
      const known = lastFace.current;
      if (pose.kind === "money" && known && !pose.face && !reducedMotion) {
        startFaceShown.current = true;
        setStartFace(known);
      }
    }
    lastFace.current = pose.face;

    const from = base.current;
    const stops = [
      ...(path ?? []).map((w) => ({
        pos: new Vector3(...w.pose.position),
        quat: quaternionOf(w.pose.rotation),
        scale: w.pose.scale ?? 1,
        at: w.at,
        ms: w.ms,
        arc: w.arc,
      })),
      {
        pos: toPos,
        quat: toQuat,
        scale,
        at: delay,
        ms: undefined,
        arc: undefined,
      },
    ];
    if (reducedMotion) {
      const moved =
        from.pos.distanceTo(toPos) > 0.6 || from.quat.angleTo(toQuat) > 1.6;
      from.pos.copy(toPos);
      from.quat.copy(toQuat);
      from.scale = scale;
      flights.current = [];
      if (moved) playCardMove(0, 0);
      if (startFaceShown.current) {
        startFaceShown.current = false;
        setStartFace(undefined);
      }
      invalidate();
      return;
    }

    const now = performance.now();
    const queue: Flight[] = [];
    let fromPos = from.pos.clone();
    let fromQuat = from.quat.clone();
    let fromScale = from.scale;
    let free = now;
    for (const stop of stops) {
      const distance = fromPos.distanceTo(stop.pos);
      const angle = fromQuat.angleTo(stop.quat);
      const resized = Math.abs(fromScale - stop.scale) > 1e-4;
      if (distance < 1e-4 && angle < 1e-4 && !resized) continue;
      // Only real trips make a sound: not the hand shuffling up a little after a play.
      const flip = angle > 1.6;
      const heard = distance > 0.6 || flip;
      const travelArc =
        distance > 0.6 ? Math.min(0.5, 0.1 + distance * 0.07) : 0;
      const duration =
        stop.ms ??
        Math.min(FLIGHT_MS, MIN_FLIGHT_MS + distance * 75 + angle * 45);
      // A trip never starts before the one before it has ended.
      const start = Math.max(now + stop.at, free);
      queue.push({
        fromPos,
        fromQuat,
        fromScale,
        toPos: stop.pos,
        toQuat: stop.quat,
        toScale: stop.scale,
        start,
        duration,
        arc: stop.arc ?? Math.max(travelArc, flip ? FLIP_ARC : 0),
      });
      if (heard) playCardMove(start - now, duration);
      fromPos = stop.pos;
      fromQuat = stop.quat;
      fromScale = stop.scale;
      free = start + duration;
    }
    flights.current = queue;
    invalidate();
  }, [px, py, pz, rx, ry, rz, scale]);

  useFrame((state, delta) => {
    const g = group.current;
    const b = base.current;
    if (!g || !b) return;
    let moving = false;

    const queue = flights.current;
    const now = performance.now();
    // Finished trips: the card is where they ended; the next one may start.
    while (queue.length > 0) {
      const done = queue[0] as Flight;
      if (now < done.start + done.duration) break;
      b.pos.copy(done.toPos);
      b.quat.copy(done.toQuat);
      b.scale = done.toScale;
      queue.shift();
      if (startFaceShown.current) {
        startFaceShown.current = false;
        setStartFace(undefined);
      }
    }
    const f = queue[0];
    if (f) {
      moving = true;
      if (now >= f.start) {
        const e = easeInOut((now - f.start) / f.duration);
        b.pos.lerpVectors(f.fromPos, f.toPos, e);
        b.pos.y += f.arc * Math.sin(Math.PI * e);
        b.quat.slerpQuaternions(f.fromQuat, f.toQuat, e);
        b.scale = f.fromScale + (f.toScale - f.fromScale) * e;
      }
    }

    // On its way it shows both sides, also when it ends up under other cards.
    if (sides.current) sides.current.visible = !buried || queue.length > 0;

    const l = lift.current;
    const target = liftTarget.current;
    if (l.distanceToSquared(target) > 1e-8) {
      if (reducedMotion) l.copy(target);
      else l.lerp(target, 1 - Math.exp(-Math.min(delta, 0.05) * LIFT_RATE));
      moving = true;
    }

    g.position.copy(b.pos).add(scratch.copy(l).applyQuaternion(b.quat));
    g.quaternion.copy(b.quat);
    g.scale.setScalar(b.scale);
    if (moving) state.invalidate();
  });

  const handlers = interactive
    ? {
        onClick: (e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          onSelect();
        },
        onPointerOver: (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = "pointer";
        },
        onPointerOut: () => {
          setHovered(false);
          document.body.style.cursor = "";
        },
      }
    : {};

  const face = startFace !== undefined ? startFace : pose.face;
  const back = backTexture(pose.kind);
  const front = face ? faceTexture(face) : back;
  const playing = pose.kind === undefined || pose.kind === "playing";
  const light = playing ? WHITE : PLAIN;
  const dark = playing ? WHITE_DIM : DIM;

  return (
    <group ref={group} {...handlers}>
      {open && picked && (
        <mesh geometry={faceGeometry} position-z={-CARD_THICKNESS} scale={EDGE}>
          <meshBasicMaterial color="#ffe9b0" toneMapped={false} />
        </mesh>
      )}
      <mesh geometry={bodyGeometry} castShadow receiveShadow>
        <meshStandardMaterial
          color={playing ? WHITE_STOCK : STOCK}
          roughness={0.85}
        />
      </mesh>
      <group ref={sides}>
        <mesh
          geometry={faceGeometry}
          position={[0, 0, CARD_THICKNESS / 2 + 0.0005]}
        >
          <meshStandardMaterial
            map={front}
            normalMap={linenTexture()}
            normalScale={LINEN}
            color={dimmed ? dark : light}
            roughness={VARNISH}
          />
        </mesh>
        <mesh
          geometry={faceGeometry}
          position={[0, 0, -CARD_THICKNESS / 2 - 0.0005]}
          rotation={[0, Math.PI, 0]}
        >
          <meshStandardMaterial
            map={back}
            color={light}
            normalMap={linenTexture()}
            normalScale={LINEN}
            roughness={VARNISH}
          />
        </mesh>
      </group>
    </group>
  );
}
