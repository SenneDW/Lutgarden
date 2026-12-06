import { animated, useSpring } from "@react-spring/three";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { CARD_THICKNESS, type CardPose } from "../game/layout";
import { bodyGeometry, faceGeometry } from "./cardGeometry";
import { backTexture, faceTexture } from "./cardTextures";
import { useReducedMotion } from "./useReducedMotion";

interface Card3DProps {
  pose: CardPose;
  /** Set when the card can be clicked right now. */
  onSelect?: () => void;
  /** Greyed out: in your hand but not playable this turn. */
  dimmed?: boolean;
  /** Lifted a little: playable this turn. */
  raised?: boolean;
  /** Chosen to be put down: lifted and moved towards the table. */
  picked?: boolean;
}

const SPRING = { tension: 210, friction: 24 };
const HOVER_LIFT = 0.22;
const RAISE = 0.07;
const PICK_LIFT = 0.32;
const PICK_FORWARD = 0.55;

export function Card3D({
  pose,
  onSelect,
  dimmed,
  raised,
  picked,
}: Card3DProps) {
  const [hovered, setHovered] = useState(false);
  const reducedMotion = useReducedMotion();
  const interactive = onSelect !== undefined;

  // A card that stops being clickable while the pointer is on it must give the cursor back.
  useEffect(() => {
    if (!interactive && hovered) {
      setHovered(false);
      document.body.style.cursor = "";
    }
  }, [interactive, hovered]);

  const hoverLift = interactive && hovered ? HOVER_LIFT : raised ? RAISE : 0;
  const lift = picked ? PICK_LIFT + hoverLift * 0.3 : hoverLift;
  const forward = picked ? PICK_FORWARD : lift * 0.5;
  const [x, y, z] = pose.position;
  const [rx, ry, rz] = pose.rotation;
  const spring = useSpring({
    x,
    y: y + lift,
    z: z - forward,
    rx,
    ry,
    rz,
    config: SPRING,
    immediate: reducedMotion,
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

  const front = pose.face ? faceTexture(pose.face) : backTexture();
  const tint = dimmed ? "#b3ada3" : "#ffffff";

  return (
    <animated.group
      position-x={spring.x}
      position-y={spring.y}
      position-z={spring.z}
      rotation-x={spring.rx}
      rotation-y={spring.ry}
      rotation-z={spring.rz}
      {...handlers}
    >
      <mesh geometry={bodyGeometry} castShadow receiveShadow>
        <meshStandardMaterial color="#e9e2d3" roughness={0.7} />
      </mesh>
      <mesh
        geometry={faceGeometry}
        position={[0, 0, CARD_THICKNESS / 2 + 0.0005]}
      >
        <meshStandardMaterial map={front} color={tint} roughness={0.55} />
      </mesh>
      <mesh
        geometry={faceGeometry}
        position={[0, 0, -CARD_THICKNESS / 2 - 0.0005]}
        rotation={[0, Math.PI, 0]}
      >
        <meshStandardMaterial map={backTexture()} roughness={0.55} />
      </mesh>
    </animated.group>
  );
}
