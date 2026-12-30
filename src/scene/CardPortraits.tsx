import { useThree } from '@react-three/fiber';
import { Suspense, use, useEffect } from 'react';
import { loadSpecies } from '@/content/plants';
import { takePortrait } from '@/engine/render/portrait';
import { useGame } from '@/state/gameStore';
import { useWorld } from '@/state/worldContext';

/** Baixa as plantas da fase antes da hora e tira o retrato das que ainda não têm. */
export function CardPortraits({ cards }: { cards: readonly string[] }) {
  return cards.map((speciesId) => (
    <Suspense key={speciesId} fallback={null}>
      <CardPortrait speciesId={speciesId} />
    </Suspense>
  ));
}

function CardPortrait({ speciesId }: { speciesId: string }) {
  const world = useWorld();
  const renderer = useThree((state) => state.gl);
  const createActor = use(loadSpecies(speciesId));
  useEffect(() => {
    const { portraits, setPortrait } = useGame.getState();
    if (portraits[speciesId]) return;
    setPortrait(speciesId, takePortrait(renderer, createActor(world, `retrato-${speciesId}`)));
  }, [world, renderer, createActor, speciesId]);
  return null;
}
