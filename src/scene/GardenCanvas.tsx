import { Canvas, useFrame } from '@react-three/fiber';
import { Suspense, useState } from 'react';
import { useAlmanac } from '@/state/almanacStore';
import { useBattle } from '@/state/battleStore';
import { usePlants } from '@/state/gameStore';
import { STRESS_PLANTS } from '@/state/stressTest';
import { useWorld } from '@/state/worldContext';
import { AdaptiveResolution } from './AdaptiveResolution';
import { AlmanacStage } from './AlmanacStage';
import { BattleInput } from './BattleInput';
import { CameraRig } from './CameraRig';
import { CardPortraits } from './CardPortraits';
import { isSmallScreen } from './device';
import { LawnInput } from './LawnInput';
import { Lighting } from './Lighting';
import { PlantView } from './PlantView';
import { Scenery } from './Scenery';
import { StressMeter } from './StressMeter';

/** O jardim em 3D. A ordem aqui não importa para o jogo: quem decide é `GardenWorld.step`. */
export function GardenCanvas() {
  const world = useWorld();
  const plants = usePlants();
  const battle = useBattle((state) => state.battle);
  const page = useAlmanac((state) => state.page);
  const [sharpness, setSharpness] = useState(1);
  const sharpest = Math.min(Math.max(devicePixelRatio, 1), isSmallScreen() ? 1.6 : 2);
  return (
    <Canvas
      className="garden"
      flat // as cores já saem prontas dos materiais, sem filtro de câmera
      gl={{ localClippingEnabled: true }} // o cacto enterrado é cortado na linha da terra
      dpr={sharpest * sharpness}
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
          <PlantView plant={plant} delay={battle ? 0 : 0.4 + i * 0.45} />
        </Suspense>
      ))}
      {page && <AlmanacStage />}
      {!page && (battle ? <BattleInput battle={battle} /> : <LawnInput />)}
      {battle && <CardPortraits cards={battle.level.cards} />}
      {!page && <CameraRig />}
      <AdaptiveResolution onChange={setSharpness} />
      {STRESS_PLANTS > 0 && <StressMeter />}
    </Canvas>
  );
}

function WorldClock() {
  const world = useWorld();
  useFrame((_, dt) => world.step(dt));
  return null;
}
