import type { ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { disposeObject } from '@/engine/render/cartoonMesh';
import type { SceneryBuilder } from '@/engine/scenery/types';
import { useAlmanac } from '@/state/almanacStore';
import { useBattle } from '@/state/battleStore';
import { useScenario } from '@/state/gameStore';
import { useScreen } from '@/state/screenStore';
import { useWorld, useWorldEvent } from '@/state/worldContext';
import { isClick } from './click';
import { buildPiece, seedOf } from './buildPiece';

/** Monta todas as peças do cenário atual. */
export function Scenery() {
  const scenario = useScenario();
  return scenario.scenery.map((build, i) => (
    <SceneryPiece key={`${scenario.id}-${i}`} build={build} seed={seedOf(scenario, i)} />
  ));
}

function SceneryPiece({ build, seed }: { build: SceneryBuilder; seed: number }) {
  const world = useWorld();
  const inBook = useAlmanac((state) => state.page !== null);
  const inBattle = useBattle((state) => state.battle !== null);
  const inMenu = useScreen((state) => state.screen !== 'garden') && !inBattle;
  const playful = inBook || inMenu;
  const piece = useMemo(() => buildPiece(build, seed, world), [build, seed, world]);
  useWorldEvent('frame', piece.update);
  useEffect(() => () => disposeObject(piece.object, { textures: true }), [piece]);
  const { tap } = piece;
  const onClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (isClick(event)) tap?.(event.point, world);
  };
  // no jardim e na batalha o clique é de quem planta
  return <primitive object={piece.object} onClick={playful && tap ? onClick : undefined} />;
}
