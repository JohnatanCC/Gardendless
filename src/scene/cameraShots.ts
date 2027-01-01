import type { Vector3 } from 'three';
import { getSpecies } from '@/content/plants';
import type { CameraShot, ScenarioDefinition } from '@/content/scenarios/types';
import { areNeighbours, cellCenter, terrainAt } from '@/domain/grid';
import type { PlacedPlant } from '@/domain/types';
import type { CameraView } from '@/state/gameStore';

interface ShotInput {
  scenario: ScenarioDefinition;
  plants: readonly PlacedPlant[];
  selected: PlacedPlant | undefined;
  poolCenter: Vector3 | null;
  tall: boolean;
  screen: { width: number; height: number };
}

/** Vizinha de outra família: as duas podem interagir, então a câmera mostra as duas. */
const findCompanion = (plants: readonly PlacedPlant[], selected: PlacedPlant) =>
  plants.find((plant) => {
    if (!areNeighbours(plant.cell, selected.cell)) return false;
    const { traits } = getSpecies(plant.speciesId);
    return !getSpecies(selected.speciesId).traits.some((trait) => traits.includes(trait));
  });

export function getShot(view: CameraView, input: ShotInput): CameraShot | null {
  const { scenario, plants, selected, poolCenter, tall, screen } = input;
  const at = (plant: PlacedPlant) => cellCenter(scenario.grid, plant.cell);
  const companion = selected && findCompanion(plants, selected);
  const middle = selected && companion && between(at(selected), at(companion));

  if (view !== 'close') {
    const focusX = middle?.x ?? (selected ? at(selected).x : 0);
    return scenario.shot(view, { tall, screen, focusX, poolCenter });
  }
  if (!selected) return null;
  const isHidden = [selected, companion].some(
    (shown) => shown && plants.some((other) => other !== selected && isAhead(other, shown)),
  );
  const clear = (shot: CameraShot) => (isHidden ? raised(shot) : shot);
  if (middle) {
    const { x, z } = middle;
    return clear(
      tall
        ? { position: [x + 0.5, 1.6, z + 7.2], target: [x, 0.95, z] }
        : { position: [x + 0.75, 1.5, z + 4.7], target: [x + 0.1, 0.7, z] },
    );
  }
  const { x, z } = at(selected);
  const { position, target } = getSpecies(selected.speciesId).closeUp({
    tall,
    inWater: terrainAt(scenario, selected.cell) === 'water',
  });
  return clear({
    position: [x + position[0], position[1], z + position[2]],
    target: [x + target[0], target[1], z + target[2]],
  });
}

/** Sobe a câmera o bastante para olhar por cima de uma planta no quadrado da frente. */
function raised({ position: [x, , z], target }: CameraShot): CameraShot {
  const away = Math.hypot(x - target[0], z - target[2]);
  return { position: [x, target[1] + away * 0.66, z], target };
}

/** `other` está na frente de `plant`, na mesma coluna. */
const isAhead = (other: PlacedPlant, plant: PlacedPlant) =>
  other.cell.col === plant.cell.col && other.cell.row > plant.cell.row;

const between = (a: { x: number; z: number }, b: { x: number; z: number }) => ({
  x: (a.x + b.x) / 2,
  z: (a.z + b.z) / 2,
});
