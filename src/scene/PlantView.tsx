import { useThree } from '@react-three/fiber';
import { use, useEffect, useState } from 'react';
import { loadSpecies } from '@/content/plants';
import type { PlacedPlant } from '@/domain/types';
import { takePortrait } from '@/engine/render/portrait';
import { useGame } from '@/state/gameStore';
import { useWorld } from '@/state/worldContext';

interface Props {
  plant: PlacedPlant;
  /** Segundos até brotar, para as plantas do jardim aparecerem uma depois da outra. */
  delay: number;
}

/** Liga uma planta da store ao ator que vive no mundo. */
export function PlantView({ plant, delay }: Props) {
  const { id, speciesId, cell } = plant;
  const world = useWorld();
  const renderer = useThree((state) => state.gl);
  const createActor = use(loadSpecies(speciesId));
  const [actor] = useState(() => createActor(world, id));

  useEffect(() => world.addActor(actor), [world, actor]);

  useEffect(() => {
    const { portraits, setPortrait } = useGame.getState();
    if (!portraits[speciesId]) setPortrait(speciesId, takePortrait(renderer, actor));
  }, [renderer, actor, speciesId]);

  // a store diz onde a planta está; o ator cuida da animação de chegar lá
  useEffect(() => {
    if (actor.ready) actor.moveTo(cell);
    else world.scheduler.after(delay, () => !actor.ready && actor.appear(cell));
    // `delay` só vale para a primeira aparição
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world, actor, cell]);

  return <primitive object={actor.stage} />;
}
