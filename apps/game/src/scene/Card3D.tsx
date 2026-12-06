import type { Card } from "@lutgarden/engine";
import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Euler, type Group, Quaternion, Vector3 } from "three";
import { playCardMove } from "../audio/effects";
import { FLIGHT_MS, type Waypoint } from "../game/choreography";
import { CARD_THICKNESS, type CardPose, type Vec3 } from "../game/layout";
import { bodyGeometry, faceGeometry } from "./cardGeometry";
import { backTexture, faceTexture } from "./cardTextures";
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
}

/** One trip from one pose to the next. */
interface Flight {
  fromPos: Vector3;
  fromQuat: Quaternion;
  toPos: Vector3;
  toQuat: Quaternion;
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
const MIN_FLIGHT_MS = 240;
/** A card turning over rises at least this far, so it never cuts through the table. */
const FLIP_ARC = 0.75;
/** How fast the hover and pick lift follow the pointer (per second). */
const LIFT_RATE = 14;

/** Two faces that show the same card (or both nothing). */
function sameFace(a: Card | null, b: Card | null): boolean {
  return (
    a === b ||
    (a !== null && b !== null && a.suit === b.suit && a.rank === b.rank)
  );
}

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
}: Card3DProps) {
  const group = useRef<Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const reducedMotion = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const interactive = onSelect !== undefined;

  // Where the card is on its way (without the hover lift), the trip it's on, and the lift.
  const base = useRef<{ pos: Vector3; quat: Quaternion } | null>(null);
  /** The trips still to make, in order: the stops on the way, then the pose itself. */
  const flights = useRef<Flight[]>([]);
  // A card that appears face up as another card (a reshuffled card, still showing the face it
  // had on the discard pile) keeps that face until its first trip has turned it over.
  const [startFace, setStartFace] = useState<Card | null | undefined>(() =>
    initial?.face && !sameFace(initial.face, pose.face)
      ? initial.face
      : undefined,
  );
  const startFaceShown = useRef(startFace !== undefined);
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
  const up = picked ? PICK_LIFT + hoverLift * 0.3 : hoverLift;
  useLayoutEffect(() => {
    // In the card's own frame: up along its face.
    liftTarget.current.set(0, up, 0);
    invalidate();
  }, [up, invalidate]);

  const [px, py, pz] = pose.position;
  const [rx, ry, rz] = pose.rotation;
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
      };
      g.position.copy(base.current.pos);
      g.quaternion.copy(base.current.quat);
    } else {
      // Set off from where the card is now, lift included, so nothing jumps.
      base.current.pos.copy(g.position);
      base.current.quat.copy(g.quaternion);
      lift.current.set(0, 0, 0);
    }

    const from = base.current;
    const stops = [
      ...(path ?? []).map((w) => ({
        pos: new Vector3(...w.pose.position),
        quat: quaternionOf(w.pose.rotation),
        at: w.at,
        ms: w.ms,
        arc: w.arc,
      })),
      { pos: toPos, quat: toQuat, at: delay, ms: undefined, arc: undefined },
    ];
    if (reducedMotion) {
      const moved =
        from.pos.distanceTo(toPos) > 0.6 || from.quat.angleTo(toQuat) > 1.6;
      from.pos.copy(toPos);
      from.quat.copy(toQuat);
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
    let free = now;
    for (const stop of stops) {
      const distance = fromPos.distanceTo(stop.pos);
      const angle = fromQuat.angleTo(stop.quat);
      if (distance < 1e-4 && angle < 1e-4) continue;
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
        toPos: stop.pos,
        toQuat: stop.quat,
        start,
        duration,
        arc: stop.arc ?? Math.max(travelArc, flip ? FLIP_ARC : 0),
      });
      if (heard) playCardMove(start - now, duration);
      fromPos = stop.pos;
      fromQuat = stop.quat;
      free = start + duration;
    }
    flights.current = queue;
    invalidate();
  }, [px, py, pz, rx, ry, rz]);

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
      }
    }

    const l = lift.current;
    const target = liftTarget.current;
    if (l.distanceToSquared(target) > 1e-8) {
      if (reducedMotion) l.copy(target);
      else l.lerp(target, 1 - Math.exp(-Math.min(delta, 0.05) * LIFT_RATE));
      moving = true;
    }

    g.position.copy(b.pos).add(scratch.copy(l).applyQuaternion(b.quat));
    g.quaternion.copy(b.quat);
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
  const front = face ? faceTexture(face) : backTexture();
  const tint = dimmed ? "#bcb2a0" : "#ffffff";

  return (
    <group ref={group} {...handlers}>
      <mesh geometry={bodyGeometry} castShadow receiveShadow>
        <meshStandardMaterial color="#efe6d2" roughness={0.75} />
      </mesh>
      <mesh
        geometry={faceGeometry}
        position={[0, 0, CARD_THICKNESS / 2 + 0.0005]}
      >
        <meshStandardMaterial map={front} color={tint} roughness={0.6} />
      </mesh>
      <mesh
        geometry={faceGeometry}
        position={[0, 0, -CARD_THICKNESS / 2 - 0.0005]}
        rotation={[0, Math.PI, 0]}
      >
        <meshStandardMaterial map={backTexture()} roughness={0.6} />
      </mesh>
    </group>
  );
}
