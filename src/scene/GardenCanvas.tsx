import { Canvas, useFrame } from '@react-three/fiber';
import { Suspense, useLayoutEffect, useRef, useState } from 'react';
import type { Group } from 'three';
import { disposeObject } from '@/engine/render/cartoonMesh';
import { useAlmanac } from '@/state/almanacStore';
import { useBattle } from '@/state/battleStore';
import { usePlants } from '@/state/gameStore';
import { useScreen } from '@/state/screenStore';
import { STRESS_PLANTS } from '@/state/stressTest';
import { useWorld } from '@/state/worldContext';
import { AdaptiveResolution } from './AdaptiveResolution';
import { AlmanacStage } from './AlmanacStage';
import { ArrivalWatch } from './ArrivalWatch';
import { BattleInput } from './BattleInput';
import { CameraRig } from './CameraRig';
import { CardPortraits } from './CardPortraits';
import { isSmallScreen } from './device';
import { LawnInput } from './LawnInput';
import { Lighting } from './Lighting';
import { MenuStage } from './MenuStage';
import { PlantView } from './PlantView';
import { Scenery } from './Scenery';
import { StressMeter } from './StressMeter';
import { WarmUp } from './WarmUp';

/** O jardim em 3D. A ordem aqui não importa para o jogo: quem decide é `GardenWorld.step`. */
export function GardenCanvas() {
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
      <WorldStage key={useWorld().object.uuid} />
      <AdaptiveResolution onChange={setSharpness} />
      <WarmUp />
      <ArrivalWatch />
      {STRESS_PLANTS > 0 && <StressMeter />}
    </Canvas>
  );
}

/** O que está em cena. Trocar de mundo monta tudo de novo, na mesma tela 3D. */
function WorldStage() {
  const world = useWorld();
  const plants = usePlants();
  const battle = useBattle((state) => state.battle);
  const page = useAlmanac((state) => state.page);
  const screen = useScreen((state) => state.screen);
  const everything = useRef<Group>(null);
  // antes de a cena se desmontar, enquanto as plantas ainda estão nela
  useLayoutEffect(() => {
    const stage = everything.current!;
    return () => {
      disposeObject(stage);
      world.release();
    };
  }, [world]);
  const inMenu = !page && !battle && screen !== 'garden';
  return (
    <group ref={everything}>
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
      {inMenu && <MenuStage screen={screen} />}
      {!page && battle && <BattleInput battle={battle} />}
      {!page && !battle && !inMenu && <LawnInput />}
      {battle && <CardPortraits cards={battle.level.cards} />}
      {!page && !inMenu && <CameraRig />}
    </group>
  );
}

function WorldClock() {
  const world = useWorld();
  useFrame((_, dt) => world.step(dt));
  return null;
}
