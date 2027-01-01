import { useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import type { Battle } from '@/domain/battle/Battle';
import { cellAt, gridDepth, gridWidth, sameCell } from '@/domain/grid';
import { plantAt } from '@/domain/placement';
import type { Cell } from '@/domain/types';
import { useBattle } from '@/state/battleStore';
import { useWorld } from '@/state/worldContext';
import { CellMarker } from './CellMarker';

/** Na batalha, o clique planta a carta escolhida. */
export function BattleInput({ battle }: { battle: Battle }) {
  const world = useWorld();
  const { grid } = battle.map;
  const card = useBattle((state) => state.card);
  const pickCard = useBattle((state) => state.pickCard);
  const canvas = useThree((state) => state.gl.domElement);
  const [hovered, setHovered] = useState<Cell | null>(null);
  const digging = useBattle((state) => state.digging);
  const plants = useBattle((state) => state.plants);
  const marked = (card || digging) && hovered;
  const target = digging && hovered ? plantAt(plants, hovered) : undefined;

  useEffect(() => {
    canvas.style.cursor = marked ? 'pointer' : 'default';
    return () => {
      canvas.style.cursor = '';
    };
  }, [canvas, marked]);

  // a pá paira sobre a planta que vai sair
  useEffect(() => world.battle?.shovel.aim(target?.cell ?? null), [world, target]);

  // Esc ou o botão direito devolvem a carta ou a pá
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && pickCard(null);
    const onMenu = (event: MouseEvent) => {
      event.preventDefault();
      pickCard(null);
    };
    addEventListener('keydown', onKey);
    canvas.addEventListener('contextmenu', onMenu);
    return () => {
      removeEventListener('keydown', onKey);
      canvas.removeEventListener('contextmenu', onMenu);
    };
  }, [canvas, pickCard]);

  const onMove = (event: ThreeEvent<PointerEvent>) => {
    const isMouse = event.nativeEvent.pointerType === 'mouse';
    const cell = isMouse ? cellAt(grid, event.point.x, event.point.z) : null;
    setHovered((previous) => (previous && cell && sameCell(previous, cell) ? previous : cell));
  };
  const onClick = (event: ThreeEvent<MouseEvent>) => {
    const cell = cellAt(grid, event.point.x, event.point.z);
    if (!cell) return;
    if (digging) {
      // no dedo não há como mirar antes, então errar o quadrado não gasta a pá
      if (battle.dig(cell)) pickCard(null);
      else world.battle?.say('deny');
      return;
    }
    if (!card) return;
    if (battle.plant(card, cell) === 'ok') pickCard(null);
    else world.battle?.say('deny');
  };

  return (
    <>
      <mesh
        visible={false}
        rotation-x={-Math.PI / 2}
        onPointerMove={onMove}
        onPointerOut={() => setHovered(null)}
        onClick={onClick}
      >
        <planeGeometry args={[gridWidth(grid), gridDepth(grid)]} />
      </mesh>
      {marked && (
        <CellMarker cell={marked} refused={card ? battle.check(card, marked) !== 'ok' : !target} />
      )}
    </>
  );
}
