import { useMemo } from 'react';
import { getSpecies } from '@/content/plants';
import { getScenario } from '@/content/scenarios';
import { terrainAt } from '@/domain/grid';
import { checkPlacement, findFreeCell, plantAt } from '@/domain/placement';
import type { Cell, PlantAction, Terrain } from '@/domain/types';
import { useGame } from './gameStore';
import { useWorld } from './worldContext';

/**
 * Tudo o que a pessoa pode fazer no jardim. Mouse, botões e teclado chamam estas funções,
 * então a mesma ação sempre segue a mesma regra.
 */
export function useGardenActions() {
  const world = useWorld();
  return useMemo(() => {
    /** A planta escolhida, com tudo o que as ações precisam. */
    const current = () => {
      const { plants, selectedId, scenarioId } = useGame.getState();
      const plant = plants.find(({ id }) => id === selectedId);
      const actor = world.actor(selectedId);
      if (!plant || !actor?.ready) return null;
      return {
        plant,
        plants,
        actor,
        species: getSpecies(plant.speciesId),
        map: getScenario(scenarioId),
      };
    };

    const select = (plantId: string) => useGame.getState().select(plantId);

    const act = (action: PlantAction) => current()?.actor.perform(action);

    /** Leva a planta escolhida para o quadrado. Se houver outra lá, escolhe a outra. */
    const moveTo = (cell: Cell) => {
      const now = current();
      if (!now) return;
      const { plant, plants, actor, species, map } = now;
      const result = checkPlacement(map, plants, species, cell, plant.id);
      if (result === 'ok') useGame.getState().movePlant(plant.id, cell);
      else if (result === 'wrong-terrain') actor.refuse();
      else if (result === 'occupied') select(plantAt(plants, cell)!.id);
    };

    /** Da terra para a água e da água de volta para a terra. */
    const switchTerrain = () => {
      const now = current();
      if (!now) return;
      const { plant, plants, actor, species, map } = now;
      const goal: Terrain = terrainAt(map, plant.cell) === 'water' ? 'land' : 'water';
      if (!species.habitat.lives.includes(goal)) return actor.refuse();
      const cell = findFreeCell(map, plants, goal, goal === 'land' ? plant.landCell : plant.cell);
      if (cell) moveTo(cell);
      else actor.speak(goal === 'water' ? 'A piscina está cheia!' : 'Não tem lugar livre!', 1.9);
    };

    /** Clique em uma planta: escolhe, ou faz carinho se já estava escolhida. */
    const touch = (plantId: string) => {
      if (useGame.getState().selectedId === plantId) act('happy');
      else select(plantId);
    };

    return { select, act, moveTo, switchTerrain, touch };
  }, [world]);
}
