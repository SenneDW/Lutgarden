import { Canvas, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import { layout, NARROW_ASPECT } from "../game/layout";
import { selectableCards } from "../game/selection";
import { ME, useGame } from "../game/store";
import { Card3D } from "./Card3D";
import { feltTexture } from "./cardTextures";

/** Keeps the whole table in view, from wide screens down to a phone held upright. */
function CameraRig() {
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / s.size.height);

  useLayoutEffect(() => {
    const narrow = aspect < NARROW_ASPECT;
    const distance = narrow
      ? Math.max(1, 0.7 / aspect)
      : Math.max(1, 1.45 / aspect);
    camera.position.set(0, 7.6 * distance, 5.6 * distance);
    // On a tall screen, aim a little further back so the table sits lower and fills the screen.
    camera.lookAt(0, 0, narrow ? -0.6 : 0.45);
    camera.updateProjectionMatrix();
  }, [camera, aspect]);

  return null;
}

function Table() {
  const felt = useMemo(() => feltTexture(), []);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[18, 13]} />
      <meshStandardMaterial map={felt} roughness={0.95} />
    </mesh>
  );
}

function Cards() {
  const view = useGame((s) => s.view);
  const selected = useGame((s) => s.selected);
  const toggleCard = useGame((s) => s.toggleCard);
  const playSelection = useGame((s) => s.playSelection);
  const narrow = useThree((s) => s.size.width / s.size.height < NARROW_ASPECT);
  const poses = useMemo(() => layout(view, narrow), [view, narrow]);
  const selectable = useMemo(
    () => selectableCards(view, selected),
    [view, selected],
  );

  const choosing = view.options.kind === "play" || view.options.kind === "jump";
  const myHand = new Set(view.players[ME]?.hand.map((c) => c.id));
  const topOfDiscardPile = view.discardPile.at(-1)?.id;

  return (
    <>
      {[...poses].map(([id, pose]) => {
        const picked = selected.includes(id);
        let onSelect: (() => void) | undefined;
        if (picked || selectable.has(id)) {
          onSelect = () => toggleCard(id);
        } else if (selected.length > 0 && id === topOfDiscardPile) {
          // Clicking the discard pile puts the chosen cards on it.
          onSelect = () => playSelection();
        }
        return (
          <Card3D
            key={id}
            pose={pose}
            onSelect={onSelect}
            picked={picked}
            raised={!picked && selectable.has(id)}
            dimmed={
              choosing && myHand.has(id) && !picked && !selectable.has(id)
            }
          />
        );
      })}
    </>
  );
}

export function GameCanvas() {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      frameloop="demand"
      camera={{ fov: 38, near: 0.1, far: 100 }}
      className="absolute! inset-0"
    >
      <color attach="background" args={["#13241d"]} />
      <CameraRig />
      <ambientLight intensity={0.75} />
      <directionalLight
        position={[2.5, 9, 4]}
        intensity={1.8}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-bias={-0.0004}
      />
      <Table />
      <Cards />
    </Canvas>
  );
}
