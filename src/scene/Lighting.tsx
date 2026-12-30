import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { useScenario } from '@/state/gameStore';

const SHADOW_SIZE = 2048;
/** Redesenhar as sombras é das partes mais caras do quadro, e a diferença não se nota. */
const FRAMES_PER_SHADOW = 2;

/** Sol com sombra e luz do céu, nas cores do cenário. */
export function Lighting() {
  const { sun, ambient } = useScenario().light;
  const frame = useRef(0);
  useFrame(({ gl }) => {
    gl.shadowMap.autoUpdate = false;
    if (frame.current++ % FRAMES_PER_SHADOW === 0) gl.shadowMap.needsUpdate = true;
  });
  return (
    <>
      <hemisphereLight args={[ambient.sky, ambient.ground, ambient.intensity]} />
      <directionalLight
        castShadow
        position={sun.position}
        color={sun.color}
        intensity={sun.intensity}
        shadow-mapSize={[SHADOW_SIZE, SHADOW_SIZE]}
        shadow-normalBias={0.03}
        shadow-bias={-0.0004}
      >
        <orthographicCamera attach="shadow-camera" args={[-8.5, 8.5, 7, -7, 0.5, 32]} />
      </directionalLight>
    </>
  );
}
