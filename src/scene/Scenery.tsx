import { useEffect, useMemo } from 'react';
import { createRandom, seedFrom } from '@/core/random';
import { disposeObject } from '@/engine/render/cartoonMesh';
import type { SceneryBuilder } from '@/engine/scenery/types';
import { useScenario } from '@/state/gameStore';
import { useWorld, useWorldEvent } from '@/state/worldContext';
import { isSmallScreen } from './device';

/** Monta todas as peças do cenário atual. */
export function Scenery() {
  const { id, scenery } = useScenario();
  return scenery.map((build, i) => (
    <SceneryPiece key={`${id}-${i}`} build={build} seed={seedFrom(`${id}-${i}`)} />
  ));
}

function SceneryPiece({ build, seed }: { build: SceneryBuilder; seed: number }) {
  const world = useWorld();
  const piece = useMemo(
    () =>
      build({
        time: world.time,
        random: createRandom(seed),
        grid: world.map.grid,
        pool: world.pool,
        planted: world.planted,
        lowDetail: isSmallScreen(),
      }),
    [build, seed, world],
  );
  useWorldEvent('frame', piece.update);
  useEffect(() => () => disposeObject(piece.object), [piece]);
  return <primitive object={piece.object} />;
}
