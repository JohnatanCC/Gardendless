import { gramado, jardimDeDia } from './gramado';
import type { ScenarioDefinition } from './types';

/** Todos os jardins. O primeiro é onde o jogo começa. */
export const SCENARIOS: readonly ScenarioDefinition[] = [gramado, jardimDeDia];

export const getScenario = (id: string): ScenarioDefinition =>
  SCENARIOS.find((scenario) => scenario.id === id) ?? SCENARIOS[0];
