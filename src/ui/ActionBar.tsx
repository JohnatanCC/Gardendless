import { getSpecies } from '@/content/plants';
import { terrainAt } from '@/domain/grid';
import type { CommonAction } from '@/domain/types';
import { useGame, useScenario, useSelectedPlant } from '@/state/gameStore';
import { useGardenActions } from '@/state/useGardenActions';
import type { ThemeName } from './art/theme';
import { WoodButton } from './WoodButton';

type ButtonAction = Exclude<CommonAction, 'idle'>;

const ACTIONS: { action: ButtonAction; label?: string; theme: ThemeName }[] = [
  { action: 'attack', theme: 'orange' }, // o texto vem da planta: "Arremessar", "Atirar"...
  { action: 'happy', label: 'Feliz', theme: 'green' },
  { action: 'hurt', label: 'Levar dano', theme: 'red' },
  { action: 'plant', label: 'Plantar', theme: 'wood' },
];

/** O que a planta escolhida pode fazer. */
export function ActionBar() {
  const scenario = useScenario();
  const plant = useSelectedPlant();
  const { act, switchTerrain } = useGardenActions();
  const current = useGame((state) => (plant ? state.actions[plant.id] : undefined));
  if (!plant) return null;
  const { attackLabel } = getSpecies(plant.speciesId);
  const inWater = terrainAt(scenario, plant.cell) === 'water';
  return (
    <div className="bar bar--bottom" role="group" aria-label="Ações da planta">
      {ACTIONS.map(({ action, label, theme }) => (
        <WoodButton
          key={action}
          name={action}
          theme={theme}
          icon={action}
          aria-pressed={current === action}
          onClick={() => act(action)}
        >
          {label ?? attackLabel}
        </WoodButton>
      ))}
      {scenario.water.length > 0 && (
        <WoodButton
          name="terreno"
          theme={inWater ? 'wood' : 'blue'}
          icon={inWater ? 'land' : 'water'}
          onClick={switchTerrain}
        >
          {inWater ? 'Pôr na terra' : 'Pôr na água'}
        </WoodButton>
      )}
    </div>
  );
}
