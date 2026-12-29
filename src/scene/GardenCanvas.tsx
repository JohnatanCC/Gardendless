import { Canvas, useFrame } from '@react-three/fiber';
import { Suspense } from 'react';
import { useGame } from '@/state/gameStore';
import { useWorld } from '@/state/worldContext';
import { CameraRig } from './CameraRig';
import { isSmallScreen } from './device';
import { LawnInput } from './LawnInput';
import { Lighting } from './Lighting';
import { PlantView } from './PlantView';
import { Scenery } from './Scenery';

/** O jardim em 3D. A ordem aqui não importa para o jogo: quem decide é `GardenWorld.step`. */
export function GardenCanvas() {
  const world = useWorld();
  const plants = useGame((state) => state.plants);
  return (
    <Canvas
      className="garden"
      flat // as cores já saem prontas dos materiais, sem filtro de câmera
      shadows="soft"
      dpr={[1, isSmallScreen() ? 1.6 : 2]}
      camera={{ fov: 32, near: 0.1, far: 140 }}
      aria-label="Jardim cartoon em 3D com as plantas"
    >
      <WorldClock />
      <Lighting />
      <Scenery />
      <primitive object={world.pool.object} />
      <primitive object={world.object} />
      {plants.map((plant, i) => (
        <Suspense key={plant.id} fallback={null}>
          <PlantView plant={plant} order={i} />
        </Suspense>
      ))}
      <LawnInput />
      <CameraRig />
    </Canvas>
  );
}

function WorldClock() {
  const world = useWorld();
  useFrame((_, dt) => world.step(dt));
  return null;
}
