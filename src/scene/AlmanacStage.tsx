import { useThree } from '@react-three/fiber';
import { Suspense, use, useEffect, useState } from 'react';
import { PLANT_PAGES } from '@/content/almanac';
import { loadSpecies, PLANTS } from '@/content/plants';
import { getZombie, ZOMBIES } from '@/content/zombies';
import { loadZombieLooks } from '@/content/zombies/look';
import { dice } from '@/core/random';
import { newZombie } from '@/domain/battle/Battle';
import { PlantShow } from '@/engine/almanac/PlantShow';
import { ZombieShow } from '@/engine/almanac/ZombieShow';
import { ZombieActor } from '@/engine/battle/ZombieActor';
import type { LookOf } from '@/engine/battle/BattleStage';
import { takePortrait, takeZombiePortrait } from '@/engine/render/portrait';
import { useAlmanac } from '@/state/almanacStore';
import { useGame } from '@/state/gameStore';
import { useWorld, useWorldEvent } from '@/state/worldContext';
import { AlmanacCamera } from './AlmanacCamera';
import { CardPortraits } from './CardPortraits';
import { isClick } from './click';
import { useSpin } from './useSpin';

/** O personagem aberto no almanaque, vivo, no cenário dele. */
export function AlmanacStage() {
  const page = useAlmanac((state) => state.page);
  return (
    <>
      <AlmanacCamera />
      {page === 'zombies' ? <ZombieStage /> : <PlantStage />}
    </>
  );
}

// ---------- plantas

const PLANT_IDS = PLANTS.map(({ id }) => id);

function PlantStage() {
  const world = useWorld();
  const plantId = useAlmanac((state) => state.plantId);
  const [show] = useState(() => new PlantShow(world));
  useWorldEvent('frame', (frame) => show.update(frame));
  useSpin(show.turntable);
  useEffect(() => {
    useAlmanac.setState({ plantShow: show });
    return () => useAlmanac.setState({ plantShow: null });
  }, [show]);
  return (
    <>
      <primitive object={show.object} />
      <Suspense key={plantId} fallback={null}>
        <ShownPlant show={show} speciesId={plantId} />
      </Suspense>
      <CardPortraits cards={PLANT_IDS} />
    </>
  );
}

function ShownPlant({ show, speciesId }: { show: PlantShow; speciesId: string }) {
  const world = useWorld();
  const renderer = useThree((state) => state.gl);
  const createActor = use(loadSpecies(speciesId));
  const [actor] = useState(() => createActor(world, `almanaque-${speciesId}`));
  useEffect(() => {
    const { portraits, setPortrait } = useGame.getState();
    if (!portraits[speciesId]) setPortrait(speciesId, takePortrait(renderer, actor));
    const remove = world.addActor(actor);
    const leave = show.present(actor);
    return () => {
      leave();
      remove();
    };
  }, [world, renderer, show, actor, speciesId]);

  const { x, z } = show.turntable.object.position;
  return (
    <Target
      x={x}
      z={z}
      height={1.5}
      onTap={() => {
        if (!show.pet()) return;
        actor.speak(dice.pick(PLANT_PAGES[speciesId].lines), 2.4);
      }}
    />
  );
}

// ---------- zumbis

/** `use` precisa receber sempre a mesma promessa para o mesmo zumbi. */
const looks = new Map<string, Promise<LookOf>>();
function lookFor(zombieId: string) {
  let look = looks.get(zombieId);
  if (!look) {
    look = loadZombieLooks([zombieId]);
    look.catch(() => looks.delete(zombieId));
    looks.set(zombieId, look);
  }
  return look;
}

function ZombieStage() {
  const world = useWorld();
  const zombieId = useAlmanac((state) => state.zombieId);
  const report = useAlmanac((state) => state.report);
  const [show] = useState(() => new ZombieShow(world));
  useWorldEvent('frame', (frame) => show.update(frame));
  useWorldEvent('training', ({ result }) => report(result));
  useSpin(show.turntable);
  useEffect(() => {
    useAlmanac.setState({ zombieShow: show });
    return () => useAlmanac.setState({ zombieShow: null });
  }, [show]);
  return (
    <>
      <primitive object={show.object} />
      <Suspense key={zombieId} fallback={null}>
        <ShownZombie show={show} zombieId={zombieId} />
      </Suspense>
      {ZOMBIES.map(({ id }) => (
        <Suspense key={id} fallback={null}>
          <ZombiePortrait zombieId={id} />
        </Suspense>
      ))}
      <Target x={0} z={0} height={2.1} onTap={() => show.shoot('pea')} />
    </>
  );
}

function ShownZombie({ show, zombieId }: { show: ZombieShow; zombieId: string }) {
  const lookOf = use(lookFor(zombieId));
  useEffect(() => show.present(getZombie(zombieId), lookOf(zombieId)), [show, lookOf, zombieId]);
  return null;
}

function ZombiePortrait({ zombieId }: { zombieId: string }) {
  const world = useWorld();
  const renderer = useThree((state) => state.gl);
  const lookOf = use(lookFor(zombieId));
  useEffect(() => {
    const { portraits, setPortrait } = useGame.getState();
    if (portraits[zombieId]) return;
    const model = newZombie(`retrato-${zombieId}`, getZombie(zombieId), { row: 0, x: 0 });
    const actor = new ZombieActor(world, model, lookOf(zombieId), { waiting: true });
    setPortrait(zombieId, takeZombiePortrait(renderer, actor, model.stats));
    actor.dispose();
  }, [world, renderer, lookOf, zombieId]);
  return null;
}

// ---------- clique

/** Alvo invisível em volta do personagem. Arrastar gira; clicar mexe com ele. */
function Target(props: { x: number; z: number; height: number; onTap(): void }) {
  const { x, z, height, onTap } = props;
  const canvas = useThree((state) => state.gl.domElement);
  useEffect(
    () => () => {
      canvas.style.cursor = '';
    },
    [canvas],
  );
  return (
    <mesh
      visible={false}
      position={[x, height / 2, z]}
      onPointerOver={() => (canvas.style.cursor = 'pointer')}
      onPointerOut={() => (canvas.style.cursor = '')}
      onClick={(event) => {
        event.stopPropagation();
        if (isClick(event)) onTap();
      }}
    >
      <cylinderGeometry args={[0.62, 0.62, height, 10]} />
    </mesh>
  );
}
