import { useScenario } from '@/state/gameStore';
import { isSmallScreen } from './device';

/** Sol com sombra e luz do céu, nas cores do cenário. */
export function Lighting() {
  const { sun, ambient } = useScenario().light;
  const shadowSize = isSmallScreen() ? 2048 : 4096;
  return (
    <>
      <hemisphereLight args={[ambient.sky, ambient.ground, ambient.intensity]} />
      <directionalLight
        castShadow
        position={sun.position}
        color={sun.color}
        intensity={sun.intensity}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-normalBias={0.03}
        shadow-bias={-0.0004}
      >
        <orthographicCamera attach="shadow-camera" args={[-8.5, 8.5, 7, -7, 0.5, 32]} />
      </directionalLight>
    </>
  );
}
