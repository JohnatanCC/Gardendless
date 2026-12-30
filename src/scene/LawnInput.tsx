import { useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import { getSpecies } from '@/content/plants';
import { cellAt, cellCenter, gridDepth, gridWidth, sameCell, terrainAt } from '@/domain/grid';
import { checkPlacement } from '@/domain/placement';
import type { Cell, PlacedPlant } from '@/domain/types';
import { useGame, useScenario, useSelectedPlant } from '@/state/gameStore';
import { useGardenActions } from '@/state/useGardenActions';
import { CellMarker } from './CellMarker';

/** Até quantos pixels o ponteiro pode andar e ainda contar como clique, e não como arrastar. */
const CLICK_SLACK = 6;
const isClick = (event: ThreeEvent<MouseEvent>) => event.delta <= CLICK_SLACK;

/** Cliques e mouse sobre o gramado e as plantas. As malhas são invisíveis: só servem de alvo. */
export function LawnInput() {
  const scenario = useScenario();
  const plants = useGame((state) => state.plants);
  const selected = useSelectedPlant();
  const actions = useGardenActions();
  const canvas = useThree((state) => state.gl.domElement);
  const [hovered, setHovered] = useState<Cell | null>(null);
  const [overPlant, setOverPlant] = useState<string | null>(null);

  const result =
    hovered && selected && !overPlant
      ? checkPlacement(scenario, plants, getSpecies(selected.speciesId), hovered)
      : 'outside';
  const marked = result === 'ok' || result === 'wrong-terrain' ? hovered : null;

  useEffect(() => {
    canvas.style.cursor = marked || overPlant ? 'pointer' : '';
  }, [canvas, marked, overPlant]);

  const onMove = (event: ThreeEvent<PointerEvent>) => {
    const isHover = event.nativeEvent.pointerType === 'mouse' && !event.nativeEvent.buttons;
    const cell = isHover ? cellAt(scenario.grid, event.point.x, event.point.z) : null;
    setHovered((previous) => (previous && cell && sameCell(previous, cell) ? previous : cell));
  };

  return (
    <>
      <mesh
        visible={false}
        rotation-x={-Math.PI / 2}
        onPointerMove={onMove}
        onPointerOut={() => setHovered(null)}
        onClick={(event) => {
          const cell = cellAt(scenario.grid, event.point.x, event.point.z);
          if (cell && isClick(event)) actions.moveTo(cell);
        }}
      >
        <planeGeometry args={[gridWidth(scenario.grid), gridDepth(scenario.grid)]} />
      </mesh>
      {plants.map((plant) => (
        <PlantTarget
          key={plant.id}
          plant={plant}
          onHover={(isOver) =>
            setOverPlant((previous) =>
              isOver ? plant.id : previous === plant.id ? null : previous,
            )
          }
          onTouch={() => actions.touch(plant.id)}
        />
      ))}
      {marked && <CellMarker cell={marked} refused={result === 'wrong-terrain'} />}
    </>
  );
}

interface PlantTargetProps {
  plant: PlacedPlant;
  onHover: (isOver: boolean) => void;
  onTouch: () => void;
}

function PlantTarget({ plant, onHover, onTouch }: PlantTargetProps) {
  const scenario = useScenario();
  const { x, z } = cellCenter(scenario.grid, plant.cell);
  const height = terrainAt(scenario, plant.cell) === 'water' ? 0.35 : 0.52;
  return (
    <mesh
      visible={false}
      position={[x, height, z]}
      // sem isto, o clique atravessaria a planta e acertaria o gramado atrás dela
      onPointerMove={(event) => event.stopPropagation()}
      onPointerOver={(event) => {
        event.stopPropagation();
        onHover(event.nativeEvent.pointerType === 'mouse');
      }}
      onPointerOut={() => onHover(false)}
      onClick={(event) => {
        event.stopPropagation();
        if (isClick(event)) onTouch();
      }}
    >
      <sphereGeometry args={[0.5, 16, 12]} />
    </mesh>
  );
}
